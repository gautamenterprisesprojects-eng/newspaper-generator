import { test } from "node:test";
import assert from "node:assert/strict";
import { bindStory } from "./pageState";
import { createSandboxDocument, createArticleGrid } from "./model";
import { createPageDraft, parsePageDraft } from "./pageDraft";
import type { LibraryStory } from "./newsLibrary";
test("page draft restores content, geometry, manual edits, identity and canonical used state without a fetch", async () => {
  let d = createSandboxDocument(); d.elements = createArticleGrid(d, 1, 1);
  const story: LibraryStory = { id: "wire-1", language: "english", category: "National", headline: "City approves school plans", body: "Residents reviewed the plans. Officials agreed to publish progress reports.", subheadline: "", imageUrl: "", caption: "", imageCaption: "", summary: [], sourceTitle: "Agency", sourceUrl: "", publishedAt: null };
  d = bindStory(d, "owner", d.elements[0].id, story, "english"); d.editorial!.assignments[d.elements[0].id].edits = { headline: "Edited headline", author: "Reporter" };
  const original = globalThis.fetch; globalThis.fetch = async () => { throw new Error("Draft unexpectedly fetched a news story"); };
  try { const file = await createPageDraft(d, "owner"), value = JSON.parse(await file.blob.text()); assert.deepEqual(parsePageDraft(value, "owner"), JSON.parse(JSON.stringify(d))); assert.throws(() => parsePageDraft(value, "other"), /ownership/); assert.throws(() => parsePageDraft({ ...value, kind: "LAYOUT_DRAFT" }, "owner"), /page draft/); }
  finally { globalThis.fetch = original; }
});
