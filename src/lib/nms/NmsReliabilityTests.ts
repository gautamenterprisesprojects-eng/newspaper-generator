import assert from "node:assert/strict";
import { planNmsSequentialPages, buildNmsSequentialEdition } from "./nmsSequentialEdition";
import { fetchNmsPageFill } from "./nmsNewsFill";
import { assertNmsEditionIntegrity } from "./nmsEditionIntegrity";

async function run() {
  const stories = Array.from({ length: 16 }, (_, index) => ({
    newsId: `reporter-${index}`, headline: `Reporter headline ${index}`, body: `Reporter body ${index}`,
  }));
  for (const count of [1, 8, 9, 15, 16, 21]) {
    const input = Array.from({ length: count }, (_, index) => ({
      newsId: `reporter-${index}`, headline: `Reporter headline ${index}`, body: `Reporter body ${index}`,
    }));
    const plan = planNmsSequentialPages(input);
    assert.deepEqual(plan.flatMap((page) => page.nmsArticles), input);
    assert.equal(plan[0].boxCount, 8);
    assert(plan.slice(0, -1).every((page) => page.fillNeeded === 0));
    if (count === 15 || count === 16) assert.equal(plan.length, 2);
  }
  assert.equal(planNmsSequentialPages([...stories, { ...stories[0], newsId: "duplicate" }])
    .flatMap((page) => page.nmsArticles).length, 16);

  const originalFetch = globalThis.fetch;
  const oldKey = process.env.NEWSWIRE_API_KEY;
  process.env.NEWSWIRE_API_KEY = "test-only";
  const categories = new Set<string>();
  globalThis.fetch = async (url) => {
    const category = new URL(String(url)).searchParams.get("category")!;
    categories.add(category);
    return Response.json({ data: [
      { id: `${category}-reporter-copy`, title: stories[0].headline, long_500: "Reporter duplicate" },
      { id: `${category}-same`, title: "Shared wire story!", long_500: "Shared wire body" },
      { id: `${category}-invalid`, title: "Empty wire record" },
      ...Array.from({ length: 8 }, (_, i) => ({ id: `${category}-${i}`, title: `${category} news ${i}`, long_500: `${category} body ${i}` })),
    ] });
  };
  try {
    const fill = await fetchNmsPageFill(7, new Set(), new Set([stories[0].headline.toLowerCase()]));
    assert.equal(fill.length, 7);
    assert.equal(new Set(fill.map((item) => item.headline)).size, 7);
    assert.deepEqual([...categories].sort(), ["International", "National", "Sports"]);
    assert(!fill.some((item) => item.headline === stories[0].headline || !item.body));
    const edition = await buildNmsSequentialEdition(stories.slice(0, 9));
    assert.equal(edition.nmsArticleCount, 9);
    assert.equal(edition.pages[0].fillArticleCount, 0);
    assert.equal(edition.pages[1].articles[0].newsId, "reporter-8");
    assertNmsEditionIntegrity({ articles: stories.slice(0, 9), editionPlan: edition });
    const repeated = structuredClone(edition);
    repeated.pages[1].articles[1] = repeated.pages[0].articles[0];
    assert.throws(() => assertNmsEditionIntegrity({ editionPlan: repeated }), /repeated/);
    assert.throws(() => assertNmsEditionIntegrity({ articles: stories, editionPlan: edition }), /missing/);
    globalThis.fetch = async () => Response.json({ data: [] });
    await assert.rejects(buildNmsSequentialEdition(stories.slice(0, 1)), /only 0 were available/);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.NEWSWIRE_API_KEY;
    else process.env.NEWSWIRE_API_KEY = oldKey;
  }
  console.log("NMS reliability tests passed: coverage, 15/16-story pagination, filler categories, duplicates, empty feed, missing stories");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
