import assert from "node:assert/strict";
import { test } from "node:test";
import { loadPlannerMyNews, plannerCategory, plannerNewsSource, plannerPageNewsPlan, usesPlannerMyNews } from "./plannerMyNews";

Object.defineProperty(globalThis, "window", { value: { location: { search: "?authToken=test-session", hash: "" }, sessionStorage: { getItem: () => null } }, configurable: true });
const plan = { newsSource: "MY_NEWS", myNewsIntakeLinkId: "test-link", categories: ["Sports"] };
const canonical = { id: "custom:owned", sourceType: "publisher", category: "Sports", language: "english", headline: "Processed headline", subheadline: "Processed subheadline", body: "Processed article body.", summary: ["Summary"], caption: "Photo caption", imageUrl: "data:image/jpeg;base64,cG9ydGFibGU=", localized: { english: { headline: "Processed headline", subheadline: "Processed subheadline", body: "Processed article body.", imageUrl: "data:image/jpeg;base64,cG9ydGFibGU=" } } };

test("legacy NMS remains outside the optional My News branch", () => {
  assert.equal(usesPlannerMyNews(plannerNewsSource({ category: "NMS", categories: ["NMS"] })), false);
  assert.equal(usesPlannerMyNews(plannerNewsSource(plan)), true);
  assert.equal(plannerNewsSource(plan).myNewsIntakeLinkId, "test-link");
});
test("link, owner, category and language compose; canonical photo is snapshotted", async () => {
  const requests: URL[] = [];
  const mock = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input), "https://generator.test"); requests.push(url);
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer test-session");
    assert.equal(url.searchParams.get("scope"), "owner");
    assert.equal(url.searchParams.get("intakeLinkId"), "test-link");
    assert.equal(url.searchParams.has("publisherId"), false);
    if (url.pathname.endsWith("/stories")) {
      assert.equal(url.searchParams.get("category"), "Sports");
      assert.equal(url.searchParams.get("language"), "english");
      return Response.json({ data: [{ ...canonical, imageUrl: "", imageReference: "owned" }, { ...canonical, id: "foreign", sourceType: "global" }], hasMore: false });
    }
    return Response.json({ data: canonical });
  }) as typeof fetch;
  const result = await loadPlannerMyNews(plan, "english", mock);
  assert.equal(result.length, 1); assert.equal(requests.length, 2);
  assert.equal(result[0].headline, canonical.headline);
  const saved = JSON.parse(JSON.stringify(result));
  assert.equal(saved[0].imageUrl, canonical.imageUrl);
  assert.equal(saved[0].localized.english.imageUrl, canonical.imageUrl);
});
test("All My News omits link filtering, retains owner scope and paginates", async () => {
  let calls = 0;
  const mock = (async (input: string | URL | Request) => {
    const url = new URL(String(input), "https://generator.test"); calls++;
    assert.equal(url.searchParams.has("intakeLinkId"), false);
    assert.equal(url.searchParams.get("scope"), "owner");
    return Response.json({ data: [{ ...canonical, id: "custom:" + calls }], hasMore: calls === 1 });
  }) as typeof fetch;
  assert.equal((await loadPlannerMyNews({ newsSource: "MY_NEWS" }, "english", mock)).length, 2);
  assert.equal(calls, 2);
});
test("expired/revoked link surfaces a clear error with no substitute source request", async () => {
  let calls = 0;
  const mock = (async () => { calls++; return Response.json({ error: "Intake link unavailable" }, { status: 410 }); }) as typeof fetch;
  await assert.rejects(loadPlannerMyNews(plan, "english", mock), /Intake link unavailable/);
  assert.equal(calls, 1);
});
test("empty pool and incomplete bilingual content never use fallback news", async () => {
  await assert.rejects(loadPlannerMyNews(plan, "english", (async () => Response.json({ data: [] })) as typeof fetch), /No ready, non-expired My News/);
  await assert.rejects(loadPlannerMyNews(plan, "bilingual", (async () => Response.json({ data: [canonical] })) as typeof fetch), /No ready, non-expired My News/);
});

test("canonical category aliases match existing composition categories", () => { assert.equal(plannerCategory("National/State"), "National"); assert.equal(plannerCategory("Madhyapradesh"), "Madhya Pradesh"); assert.equal(plannerCategory("Sports"), "Sports"); });

test("active printed page controls replacement and teaser source/link/category", () => {
  const location = window.location;
  const previous = location.search;
  location.search = "?pageSections=" + encodeURIComponent(JSON.stringify([
    { page_number: 1, category: "NMS" },
    { page_number: 2, newsSource: "MY_NEWS", myNewsIntakeLinkId: "second-link", categories: ["Sports"] },
  ]));
  try {
    assert.equal(usesPlannerMyNews(plannerPageNewsPlan(1)), false);
    assert.deepEqual(plannerPageNewsPlan(2), { newsSource: "MY_NEWS", myNewsIntakeLinkId: "second-link", category: undefined, categories: ["Sports"] });
    assert.deepEqual(plannerPageNewsPlan(3), {});
  } finally { location.search = previous; }
});
test("malformed optional planner launch leaves legacy source unchanged", () => {
  const previous = window.location.search;
  window.location.search = "?pageSections=not-json";
  try { assert.deepEqual(plannerPageNewsPlan(1), {}); }
  finally { window.location.search = previous; }
});

test("language variants cannot replace canonical identity or intake ownership", async () => {
  const stories = ["one", "two"].map(id => ({ ...canonical, id: "custom:" + id, canonicalStoryId: "custom:" + id,
    ownerPublisherId: "owner", intakeLinkId: "selected-link", localized: { english: { ...canonical.localized.english,
      id: "shared-rewrite-id", canonicalStoryId: "shared-rewrite-id", ownerPublisherId: "wrong-owner", intakeLinkId: "wrong-link", sourceType: "global" } } }));
  const result = await loadPlannerMyNews(plan, "english", (async () => Response.json({ data: stories })) as typeof fetch);
  assert.deepEqual(result.map(story => story.id), ["custom:one", "custom:two"]);
  for (const story of result as unknown as Record<string, unknown>[]) {
    assert.equal(story.canonicalStoryId, story.id); assert.equal(story.ownerPublisherId, "owner");
    assert.equal(story.intakeLinkId, "selected-link"); assert.equal(story.sourceType, "publisher");
  }
});
