import { test } from "node:test";
import assert from "node:assert/strict";
import { createArticleGrid, createSandboxDocument } from "./model";
import { bindStory, ensurePageSession, layoutStructure, removeStory, usedStoryMap, pruneAssignments, switchEditorialPage } from "./pageState";
import { recordLayout, emptyHistory, stepHistory } from "./history";
import type { LibraryStory } from "./newsLibrary";
const source: LibraryStory = { id: "variant-1", canonicalStoryId: "bundle-1", language: "english", category: "Sports", headline: "A team wins", subheadline: "League concludes", body: "A team won the final.", shortBody: "They won.", longBody: "A team won the final.", summary: [], caption: "", imageUrl: "", imageCaption: "", sourceTitle: "Agency", sourceUrl: "", publishedAt: null };
const fixture = () => { const d = createSandboxDocument(); d.elements = createArticleGrid(d, 2, 2); return d; };
test("all variants share edition-scoped usage, replacement and removal release IDs", () => {
  const initial = fixture(), a = initial.elements[0].id, b = initial.elements[1].id;
  const placed = bindStory(initial, "owner", a, source, "english", "shortBody");
  assert.throws(() => bindStory(placed, "owner", b, { ...source, id: "variant-2" }, "english", "longBody"), /already used/);
  const replaced = bindStory(placed, "owner", a, { ...source, id: "other", canonicalStoryId: "other" }, "english");
  assert.equal(usedStoryMap(replaced).has("bundle-1"), false);
  assert.equal(usedStoryMap(removeStory(placed, a)).size, 0);
  const anotherEdition = fixture();
  assert.equal(usedStoryMap(bindStory(anotherEdition, "owner", anotherEdition.elements[0].id, source, "english")).size, 1);
});
test("usage spans pages and switching retains original page data", () => {
  let d = fixture(); const frame = d.elements[0].id;
  d = bindStory(d, "owner", frame, source, "english");
  const second = fixture(); d.editorial!.otherPages.push({ id: "page-4", number: 4, layout: second, assignments: {} });
  const switched = switchEditorialPage(d, "page-4");
  assert.equal(usedStoryMap(switched).get("bundle-1")?.pageNumber, 1);
  assert.throws(() => bindStory(switched, "owner", second.elements[0].id, source, "english"), /Page 1/);
  assert.deepEqual(switchEditorialPage(switched, d.editorial!.pageId).elements, d.elements);
});
test("history atomically restores bindings and their duplicate markers", () => {
  const before = fixture(), after = bindStory(before, "owner", before.elements[0].id, source, "english");
  const history = recordLayout(emptyHistory(), before, after), undone = stepHistory(after, history);
  assert.equal(usedStoryMap(undone.document).size, 0);
  assert.equal(usedStoryMap(stepHistory(undone.document, undone.history, true).document).size, 1);
});
test("publisher scope, structure-only saves and deleted frames", () => {
  const d = fixture(), after = bindStory(d, "owner", d.elements[0].id, source, "english");
  assert.throws(() => ensurePageSession(after, "another"), /another publisher/);
  assert.equal(layoutStructure(after).editorial, undefined);
  assert.equal(usedStoryMap(pruneAssignments({ ...after, elements: [] })).size, 0);
});
