import type { NmsBundleArticle } from "./nmsBundleTypes";
import { textValue } from "./nmsBundleTypes";
import { nmsArticleKeys } from "./nmsEditionIntegrity";

const DEFAULT_API_BASE_URL = "https://api.gautamenterprises.org";
const NMS_PAGE_FILL_CATEGORIES = ["National", "International", "Sports"] as const;

const getApiBaseUrls = () =>
  (process.env.NEWSWIRE_API_BASE_URLS || process.env.NEWSWIRE_API_BASE_URL || DEFAULT_API_BASE_URL)
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const getApiKey = () => process.env.NEWSWIRE_API_KEY || process.env.NEWS_AUTOMATION_API_KEY || process.env.GAUTAM_NEWS_API_KEY || "";

const normalizeFallbackRecord = (record: Record<string, unknown>, category: string, index: number): NmsBundleArticle => {
  const uiHindi = typeof record.ui_hindi === "object" && record.ui_hindi ? record.ui_hindi as Record<string, unknown> : {};
  const article = typeof record.article === "object" && record.article ? record.article as Record<string, unknown> : {};
  const media = typeof record.media === "object" && record.media ? record.media as Record<string, unknown> : {};
  const headline = textValue(uiHindi.title) || textValue(record.title) || textValue(article.headline);
  const body = textValue(uiHindi.long_500) || textValue(uiHindi.medium_300) || textValue(uiHindi.short_250) || textValue(record.long_500) || textValue(record.medium_300) || textValue(article.long_description) || textValue(article.short_description);
  // Same preference order as the wizard's newswire route: the publisher's own
  // CDN URL first. `ui_hindi.image_url` is the upstream /media/news-image/<id>
  // form, which 404s and used to leave every fill photo as a grey box.
  const imageUrl = textValue(record.image_url) || textValue(record.image_link) || textValue(media.image_link) || textValue(uiHindi.image_url);
  const place = textValue(uiHindi.place) || textValue(uiHindi.city) || textValue(record.place) || textValue(record.city);

  return {
    newsId: `pagemint-fill-${record.id ?? record.news_id ?? index}`,
    language: "hindi",
    headline,
    body,
    category,
    place,
    images: imageUrl ? [{ id: `pagemint-fill-image-${record.id ?? index}`, order: 1, isCover: true, url: imageUrl }] : [],
    coverImage: imageUrl ? { id: `pagemint-fill-image-${record.id ?? index}`, order: 1, isCover: true, url: imageUrl } : null,
  };
};

const fetchFallbackCategory = async (category: string, limit: number): Promise<NmsBundleArticle[]> => {
  const apiKey = getApiKey();
  if (!apiKey || limit <= 0) return [];

  for (const baseUrl of getApiBaseUrls()) {
    try {
      const url = new URL("/api/v1/delivery/news", baseUrl);
      url.searchParams.set("category", category);
      url.searchParams.set("language", "hindi");
      url.searchParams.set("limit", String(Math.max(limit, 8)));
      const response = await fetch(url, { headers: { "x-api-key": apiKey }, cache: "no-store", signal: AbortSignal.timeout(20000) });
      const payload = await response.json().catch(() => null) as { success?: boolean; data?: Record<string, unknown>[] } | null;
      if (!response.ok || !Array.isArray(payload?.data)) continue;
      const articles = payload.data.map((record, index) => normalizeFallbackRecord(record, category, index))
        .filter((item) => textValue(item.headline) && textValue(item.body));
      if (articles.length) return articles;
    } catch {
      // Try the next configured backend.
    }
  }

  return [];
};

/**
 * Same story, republished under a different `id`/`news_id` in the National
 * pool vs the Madhya Pradesh pool (a real quirk of the wire source, not
 * hypothetical -- confirmed by seeing an identical headline/body land twice
 * on the same NMS front page), defeats the id-based Set below since the two
 * records don't share an id. Comparing by normalized headline instead is
 * what actually recognizes "this is the same story" across pools.
 */
export const normalizeHeadline = (headline: string) =>
  headline.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/**
 * Leftover boxes on an NMS PageMint page — after the bundle's own articles
 * have been placed are filled from National, International and Sports only.
 */
export const fetchNmsPageFill = async (
  needed: number,
  usedIds: ReadonlySet<string>,
  usedHeadlines?: ReadonlySet<string>,
  usedContent: ReadonlySet<string> = new Set(),
): Promise<NmsBundleArticle[]> => {
  if (needed <= 0) return [];

  const overfetch = Math.max(needed * 4, 32);
  const pools = await Promise.all(
    NMS_PAGE_FILL_CATEGORIES.map((category) => fetchFallbackCategory(category, overfetch)),
  );
  const collected: NmsBundleArticle[] = [];
  const seen = new Set(usedIds);
  const seenHeadlines = new Set<string>(usedHeadlines || []);
  const seenContent = new Set(usedContent);
  const indexes = pools.map(() => 0);

  while (collected.length < needed) {
    let added = false;
    for (let poolIndex = 0; poolIndex < pools.length; poolIndex += 1) {
      if (collected.length >= needed) break;
      const pool = pools[poolIndex];
      while (indexes[poolIndex] < pool.length) {
        const article = pool[indexes[poolIndex]];
        indexes[poolIndex] += 1;
        const id = String(article.newsId ?? article.headline ?? "");
        const headlineKey = normalizeHeadline(textValue(article.headline));
        const keys = nmsArticleKeys(article);
        if (!id || seen.has(id) || (headlineKey && seenHeadlines.has(headlineKey)) || keys.some((key) => seenContent.has(key))) continue;
        keys.forEach((key) => seenContent.add(key));
        seen.add(id);
        if (headlineKey) seenHeadlines.add(headlineKey);
        collected.push(article);
        added = true;
        break;
      }
    }
    if (!added) break;
  }

  return collected.slice(0, needed);
};

// Keep older NMS callers compatible; category policy is owned here.
export const fetchNationalAndMadhyaPradeshFill = fetchNmsPageFill;
