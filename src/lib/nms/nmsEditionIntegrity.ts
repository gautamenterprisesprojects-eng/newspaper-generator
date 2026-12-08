import type { NmsBundleArticle, NmsBundlePayload } from "./nmsBundleTypes";
import { textValue } from "./nmsBundleTypes";

const normalize = (value: unknown) => textValue(value).normalize("NFKC").toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

export const nmsArticleKeys = (article: NmsBundleArticle): string[] => [
  article.newsId == null ? "" : `id:${String(article.newsId)}`,
  normalize(article.headline) ? `headline:${normalize(article.headline)}` : "",
  normalize(article.body).length >= 80 ? `body:${normalize(article.body)}` : "",
].filter(Boolean);

export const assertNmsEditionIntegrity = (payload: NmsBundlePayload) => {
  const pages = payload.editionPlan?.pages;
  if (!pages?.length) throw new Error("NMS export requires an edition plan.");
  const seen = new Set<string>();
  let fillerStarted = false;
  for (const page of pages) {
    if (page.articles.length !== page.boxCount || page.nmsArticleCount + page.fillArticleCount !== page.boxCount) {
      throw new Error(`NMS page ${page.pageNumber} has inconsistent article counts.`);
    }
    if (fillerStarted && page.nmsArticleCount > 0) {
      throw new Error("NMS reporter articles must all precede filler articles.");
    }
    for (const article of page.articles) {
      const keys = nmsArticleKeys(article);
      if (!keys.length || keys.some((key) => seen.has(key))) {
        throw new Error(`NMS page ${page.pageNumber} contains a repeated or unidentified article.`);
      }
      keys.forEach((key) => seen.add(key));
    }
    fillerStarted ||= page.fillArticleCount > 0;
  }
  for (const article of payload.articles ?? []) {
    if (!nmsArticleKeys(article).some((key) => seen.has(key))) {
      throw new Error("NMS edition is missing an article from the source bundle.");
    }
  }
};
