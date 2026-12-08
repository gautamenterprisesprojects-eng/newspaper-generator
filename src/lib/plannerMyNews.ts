import type { NewswireStory } from "./newswire";
import { normalizeLibraryStory, storyContent, type LibraryStory } from "./sandbox/newsLibrary";
import { getPortalLaunchParamFromWindow } from "./portalIssueArticleUsage";

export type PlannerNewsSource = { newsSource?: string; myNewsIntakeLinkId?: string };
export function plannerNewsSource(value: unknown): PlannerNewsSource {
  const row = value as Record<string, unknown> | null;
  return {
    newsSource: typeof row?.newsSource === "string" ? row.newsSource : undefined,
    myNewsIntakeLinkId: typeof row?.myNewsIntakeLinkId === "string" ? row.myNewsIntakeLinkId : undefined,
  };
}
export const plannerCategory = (value: string) => value === "National/State" ? "National" : value === "Madhyapradesh" ? "Madhya Pradesh" : value;
export const usesPlannerMyNews = (value: PlannerNewsSource | undefined) => value?.newsSource === "MY_NEWS";

// The active printed page, rather than a global source choice, owns this filter.
export function plannerPageNewsPlan(pageNumber: number): PlannerNewsSource & { categories?: string[]; category?: string } {
  try {
    const pages: unknown = JSON.parse(getPortalLaunchParamFromWindow("pageSections") || "[]");
    if (!Array.isArray(pages)) return {};
    const page = pages.find(row => Number(row?.page_number) === pageNumber);
    if (!page) return {};
    return { ...plannerNewsSource(page), category: typeof page.category === "string" ? page.category : undefined,
      categories: Array.isArray(page.categories) ? page.categories.filter((value: unknown): value is string => typeof value === "string") : undefined };
  } catch { return {}; }
}

// Read the canonical pool only. No wire, NMS, rewrite, fallback or media cache.
// Every full story (including its inline photo) becomes an independent page
// snapshot before composition, so source retention cannot break saved drafts.
export async function loadPlannerMyNews(
  plan: PlannerNewsSource & { categories?: string[]; category?: string },
  language: string,
  request: typeof fetch = fetch,
): Promise<NewswireStory[]> {
  if (!usesPlannerMyNews(plan)) throw new Error("This page is not configured for My News.");
  if (!["hindi", "english", "bilingual"].includes(language)) throw new Error("My News is available in Hindi and English.");
  const token = getPortalLaunchParamFromWindow("authToken");
  if (!token) throw new Error("Sign in through your PageMint dashboard to use My News.");
  const categories = [...new Set((plan.categories?.length ? plan.categories : [plan.category || ""]).filter(c => c && c !== "NMS"))];
  const headers = { Authorization: `Bearer ${token}` };
  const base = new URLSearchParams({ scope: "owner", language: language === "english" ? "english" : "hindi", limit: "100" });
  if (plan.myNewsIntakeLinkId) base.set("intakeLinkId", plan.myNewsIntakeLinkId);
  const stories = new Map<string, LibraryStory>();
  for (const category of categories.length ? categories : [""]) {
    for (let page = 0; page < 10; page++) {
      const query = new URLSearchParams(base); query.set("category", category); query.set("offset", String(page * 100));
      const response = await request(`/api/manual-news/stories?${query}`, { headers, cache: "no-store", signal: AbortSignal.timeout(20000) });
      const payload = await response.json();
      if (!response.ok || !Array.isArray(payload.data)) throw new Error(payload.error || "My News could not be loaded.");
      for (const story of payload.data as LibraryStory[]) if (story.id && story.sourceType === "publisher") stories.set(story.id, story);
      if (!payload.hasMore) break;
    }
  }
  const result: NewswireStory[] = [];
  // Keep requests bounded and avoid parallel downloads of large inline images.
  for (const story of stories.values()) {
    let full = story;
    if (story.imageReference) {
      const query = new URLSearchParams({ scope: "owner" });
      if (plan.myNewsIntakeLinkId) query.set("intakeLinkId", plan.myNewsIntakeLinkId);
      const response = await request(`/api/manual-news/stories/${encodeURIComponent(story.imageReference)}?${query}`, { headers, cache: "no-store", signal: AbortSignal.timeout(20000) });
      const payload = await response.json();
      if (!response.ok || !payload.data) throw new Error(payload.error || "This My News story has expired. Refresh the pool.");
      full = { ...payload.data, sourceType: "publisher" };
    }
    full = normalizeLibraryStory(full);
    full.category = plannerCategory(full.category);
    for (const content of Object.values(full.localized || {})) if (content.category) content.category = plannerCategory(content.category);
    if (language === "bilingual") {
      if (storyContent(full, "hindi") && storyContent(full, "english")) result.push(full);
    } else {
      const content = storyContent(full, language as "hindi" | "english");
      if (content) {
        // Some canonical rewrite variants include a complete story object.
        // Only translated content may replace root fields; identity, ownership,
        // intake provenance and the language map stay authoritative on full.
        const translated = Object.fromEntries([
          "headline", "subheadline", "body", "shortBody", "mediumBody", "longBody",
          "summary", "caption", "imageCaption", "imageUrl", "place", "kicker",
          "subheadings", "bulletins", "sourceTitle", "sourceUrl", "publishedAt", "bylineName", "category",
        ].filter(key => key in content).map(key => [key, (content as unknown as Record<string, unknown>)[key]]));
        result.push({ ...full, ...translated, language: language as "hindi" | "english" });
      }
    }
  }
  if (!result.length) throw new Error("No ready, non-expired My News matches this link, category and language. Submit news or change the page filter.");
  return result;
}
