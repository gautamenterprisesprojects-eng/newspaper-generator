import { test } from "node:test";
import assert from "node:assert/strict";
import { availableVariants, canonicalStoryId, filterLibrary, libraryCategories, agencyLibraryCategories, loadAgencyLibrary, type LibraryStory } from "./newsLibrary";
const story: LibraryStory = { id: "stable-1", language: "english", category: "Education", headline: "Schools reopen", subheadline: "Classes resume", body: "Full story.", shortBody: "Short story.", mediumBody: "A medium story with facts.", longBody: "A longer story with several more facts.", summary: [], caption: "", imageUrl: "", imageCaption: "", sourceTitle: "Agency", sourceUrl: "", publishedAt: null };
test("language filters use available content without translating or assigning Hindi to English", () => {
  assert.equal(filterLibrary([story], "english", "", "").length, 1);
  assert.equal(filterLibrary([story], "hindi", "", "").length, 0);
});
test("All Categories, dynamic categories and subheadline search", () => {
  assert.ok(libraryCategories([story]).includes("Education"));
  assert.equal(filterLibrary([story], "english", "", "resume").length, 1);
  assert.equal(filterLibrary([story], "english", "Sports", "").length, 0);
});
test("variants expose only real nonempty distinct content and actual word counts", () => {
  const variants = availableVariants({ ...story, longBody: story.mediumBody, body: story.shortBody! }, "english");
  assert.deepEqual(variants.map(v => v.id), ["shortBody", "mediumBody"]);
  assert.equal(variants[0].words, 2);
});
test("canonical IDs are stable across variants and unrelated headlines", () => {
  assert.equal(canonicalStoryId({ ...story, canonicalStoryId: "bundle-1", id: "variant-2" }), "bundle-1");
  assert.equal(canonicalStoryId({ ...story, headline: "Edited" }), "stable-1");
});

test("live intake catalogue maps to accepted agency queries without sending intake-only categories", () => {
  const catalogue = ["Madhyapradesh", "National/State", "International", "Business", "Science", "Health", "Technology", "Sports", "Entertainment", "Dharma"];
  assert.deepEqual(agencyLibraryCategories(catalogue), ["Madhya Pradesh", "National", "International", "Business", "Health", "Sports", "Entertainment", "Dharma"]);
  assert.equal(filterLibrary([{ ...story, category: "National/State" }], "english", "National", "").length, 1);
  assert.equal(filterLibrary([{ ...story, category: "Madhyapradesh" }], "english", "Madhya Pradesh", "").length, 1);
});

test("All Categories keeps real results when one category fails and reports its failure", async () => {
  const previous = globalThis.fetch, requested: string[] = [], progress: number[] = [];
  globalThis.fetch = async input => {
    const category = new URL(String(input), "https://generator.test").searchParams.get("category")!;
    requested.push(category);
    return category === "Health" ? Response.json({ error: "Temporary upstream failure" }, { status: 503 }) : Response.json({ data: [{ ...story, id: category, category }] });
  };
  try {
    const result = await loadAgencyLibrary(agencyLibraryCategories(["National/State", "Madhyapradesh", "Health", "Science", "Technology", "Sports"]), "english", new AbortController().signal, true, partial => progress.push(partial.length));
    assert.deepEqual(requested, ["National", "Madhya Pradesh", "Health", "Sports"]);
    assert.deepEqual(result.stories.map(s => s.id), ["National", "Madhya Pradesh", "Sports"]);
    assert.deepEqual(result.unavailableCategories, ["Health"]);
    assert.deepEqual(progress, [2, 3]);
  } finally { globalThis.fetch = previous; }
});

test("an entirely unavailable agency feed stays an error rather than a fabricated empty success", async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ data: [], meta: { baseUrl: "english-upstream-timeout", warning: "Live delivery timeout" } });
  try { await assert.rejects(loadAgencyLibrary(["National"], "english", new AbortController().signal, true), /Live delivery timeout/); }
  finally { globalThis.fetch = previous; }
});
