import { strict as assert } from "node:assert";
import { useEditorStore } from "./editorStore";
import { hasMeaningfulLocalizedContent, type ArticleLanguage, type LocalizedNewswireContent, type NewswireStory } from "../lib/newswire";
import { buildTeaserPageByArticleId, planSkyboxTeasers } from "../lib/skyboxTeaserPlan";
import type { IssueArticleRecord } from "../lib/portalIssueArticleUsage";

// Import/assignment regression only; browser checks cover real font metrics.
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: {
    createElement: () => ({ getContext: () => ({
      font: "",
      measureText(text: string) {
        const size = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 12);
        return { width: text.length * size * 0.5 };
      },
    }) }),
  },
});

const makeStory = (id: string, category: string, language: ArticleLanguage): NewswireStory => {
  const headline = `${category} report ${id}`;
  const body = "The district administration announced a new programme today. Officials explained the schedule and invited residents to take part. ".repeat(8);
  const localized: LocalizedNewswireContent = {
    language, headline, body, shortBody: body, mediumBody: body, longBody: body,
    kicker: "", subheadings: [], subheadline: "", caption: "", imageCaption: "",
    imageUrl: `https://example.com/${id}.jpg`, sourceUrl: `https://example.com/news/${id}`, category,
  };
  return {
    id, category, headline, body, subheadline: "", summary: [], caption: "",
    imageUrl: localized.imageUrl, imageCaption: "", sourceTitle: "", sourceUrl: localized.sourceUrl,
    publishedAt: null, localized: { [language]: localized },
  };
};

const initial = useEditorStore.getState();
const categories = ["Sports", "Business", "Health", "Entertainment"];
const targets = categories.map((category, index) => ({ category, pageNumber: index + 2 }));

for (const language of ["english", "hindi"] as const) {
  const candidates = categories.map((category, index) => makeStory(`teaser-${index}`, category, language));
  const ledger: IssueArticleRecord[] = candidates.map((article, index) => ({
    pageNumber: index + 2, pageLabel: `Page ${index + 2}`, articleId: article.id,
    category: article.category, headline: article.headline,
    normalizedHeadline: article.headline.toLowerCase(), sourceUrl: article.sourceUrl,
    normalizedSourceUrl: article.sourceUrl,
  }));
  for (const missingLiveStory of [false, true]) {
    useEditorStore.setState(initial, true);
    const entries = planSkyboxTeasers({
      targets, ledger,
      candidatesByCategory: Object.fromEntries(candidates.map((article, index) => [
        article.category,
        missingLiveStory && index === 0 ? [] : [article],
      ])),
      canReserveArticle: () => false,
    });
    assert.equal(entries.length, missingLiveStory ? 3 : 4);
    const teasers = entries.map((entry) => entry.article);
    const regular = Array.from({ length: 11 - teasers.length }, (_, index) => makeStory(`regular-${index}`, "National", language));
    const articles = [...teasers, ...regular];
    assert(articles.every((article) => hasMeaningfulLocalizedContent(article, language, 1000)));
    useEditorStore.getState().importNewswireStories("Mixed", articles, {
      templateId: "CliffFrontSkybox10A", pageKind: "front", languageMode: language,
      skyboxTeaserPageByArticleId: buildTeaserPageByArticleId(entries),
      subheadingStyle: { backgroundColor: "#111111", textColor: "#ffffff", borderColor: "#111111", backgroundOpacity: 1 },
    });
    const stories = useEditorStore.getState().stories;
    assert.equal(stories.length, 11, `${language}: all 11 boxes import`);
    for (const [index, entry] of entries.entries()) {
      const teaser = stories.find((story) => story.templateStoryNumber === index + 1)?.articleData.skyboxTeaser;
      assert.equal(teaser?.headline, entry.article.headline, "planned teaser cannot be swapped for a regular story");
      assert.equal(teaser?.pageNumber, entry.pageNumber, "page badge follows the reserved article");
      assert.equal(teaser?.category, entry.category);
    }
    console.log(`${language}: 11 boxes imported with ${entries.length} live planned teasers`);
  }
}
useEditorStore.setState(initial, true);
