import { detectScript, normalizeArticleBodyText, NEWSWIRE_CATEGORIES, type ArticleLanguage, type NewswireStory } from "@/lib/newswire";

export type StoryVariant = "auto" | "shortBody" | "mediumBody" | "longBody" | "body";
export type LibraryStory = NewswireStory & { canonicalStoryId?: string; sourceType?: "agency" | "publisher" | "global"; ownerPublisherId?: string; keywords?: string[]; thumbnailUrl?: string; imageReference?: string };
export function normalizeLibraryStory(story: LibraryStory): LibraryStory {
  const normalized = structuredClone(story);
  for (const content of [normalized, ...Object.values(normalized.localized || {})]) for (const field of ["body", "shortBody", "mediumBody", "longBody"] as const) if (content[field]) content[field] = normalizeArticleBodyText(content[field]!, content.headline, content.subheadline);
  return normalized;
}
export async function hydrateLibraryStory(story: LibraryStory, token: string): Promise<LibraryStory> {
  if (story.imageReference) {
    const response = await fetch(`/api/manual-news/stories/${encodeURIComponent(story.imageReference)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const value = await response.json(); if (!response.ok) throw new Error(value.error || "This story is no longer available.");
    return normalizeLibraryStory({ ...value.data, sourceType: story.sourceType });
  }
  if (story.sourceType !== "agency" || !story.imageUrl || story.imageUrl.startsWith("data:")) return story;
  const photo = await portableAgencyPhoto(story.imageUrl), full = structuredClone(story);
  for (const content of [full, ...Object.values(full.localized || {})]) if (content.imageUrl === story.imageUrl) content.imageUrl = photo;
  return full;
}
export const libraryThumbnail = (source: string) => source.startsWith("data:") ? source : `/api/manual-news/thumbnail?url=${encodeURIComponent(source)}`;
const photoCache = new Map<string, Promise<string>>();
async function portableAgencyPhoto(source: string): Promise<string> {
  if (!photoCache.has(source)) {
    if (photoCache.size >= 8) photoCache.delete(photoCache.keys().next().value!);
    photoCache.set(source, (async () => {
      const response = await fetch(`/api/print-image?url=${encodeURIComponent(source)}`, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error("This photograph could not be loaded. Your page is unchanged.");
      let blob = await response.blob();
      if (!blob.type.startsWith("image/") || blob.size > 20 * 1024 * 1024) throw new Error("This photograph is invalid or exceeds 20 MB.");
      const bitmap = await createImageBitmap(blob);
      try {
        if (bitmap.width * bitmap.height > 40_000_000) throw new Error("This photograph exceeds the supported pixel size.");
        if (!["image/png", "image/jpeg"].includes(blob.type)) {
          const canvas = document.createElement("canvas"); canvas.width = bitmap.width; canvas.height = bitmap.height;
          const context = canvas.getContext("2d"); if (!context) throw new Error("This photograph could not be prepared.");
          context.drawImage(bitmap, 0, 0);
          blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("This photograph could not be prepared.")), "image/png"));
        }
      } finally { bitmap.close(); }
      if (blob.size > 20 * 1024 * 1024) throw new Error("This photograph exceeds 20 MB after preparation.");
      return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("This photograph could not be prepared.")); reader.onerror = () => reject(new Error("This photograph could not be prepared.")); reader.readAsDataURL(blob); });
    })().catch(error => { photoCache.delete(source); throw error; }));
  }
  return photoCache.get(source)!;
}
export const canonicalStoryId = (story: LibraryStory) => String(story.canonicalStoryId || story.id);
export function storyContent(story: LibraryStory, language: ArticleLanguage) {
  const localized = story.localized?.[language];
  if (localized?.headline && (localized.longBody || localized.mediumBody || localized.shortBody || localized.body)) return localized;
  const actualLanguage = story.language || (detectScript(story.headline) === "devanagari" ? "hindi" : "english");
  return actualLanguage === language && story.headline && story.body ? story : null;
}
export function availableVariants(story: LibraryStory, language: ArticleLanguage) {
  const content = storyContent(story, language);
  const seen = new Set<string>();
  return (["shortBody", "mediumBody", "longBody", "body"] as const).flatMap(id => {
    const body = content?.[id]?.trim();
    if (!body || seen.has(body)) return [];
    seen.add(body);
    return [{ id, body, words: body.split(/\s+/u).length, label: `${id === "shortBody" ? "Short" : id === "mediumBody" ? "Medium" : id === "longBody" ? "Long" : "Original"} (${body.split(/\s+/u).length})` }];
  });
}
export const libraryCategories = (stories: LibraryStory[]) => [...new Set<string>([...NEWSWIRE_CATEGORIES, ...stories.map(s => s.category)])];
// Intake exposes the scraper's canonical catalogue. The existing delivery
// adapter accepts a smaller set and uses different National/MP query names.
// Never send intake-only categories to that adapter or silently relabel them.
export function agencyLibraryCategories(catalogue: readonly string[]) {
  const aliases: Record<string, string> = { "National/State": "National", Madhyapradesh: "Madhya Pradesh" };
  return [...new Set(catalogue.map(value => aliases[value] || value).filter(value => (NEWSWIRE_CATEGORIES as readonly string[]).includes(value)))];
}
const categoryIdentity = (category: string) => category === "National/State" ? "National" : category === "Madhyapradesh" ? "Madhya Pradesh" : category;
export function filterLibrary(stories: LibraryStory[], language: ArticleLanguage, category: string, query: string) {
  const text = query.trim().toLocaleLowerCase();
  return stories.filter(s => {
    const c = storyContent(s, language);
    return c && (!category || categoryIdentity(s.category) === categoryIdentity(category)) && (!text || [c.headline, c.subheadline, ...(s.keywords || [])].join(" ").toLocaleLowerCase().includes(text));
  });
}
const cache = new Map<string, { time: number; stories: LibraryStory[] }>();
export async function loadAgencyCategory(category: string, language: ArticleLanguage, signal: AbortSignal, refresh = false): Promise<LibraryStory[]> {
  const key = `${language}:${category}`, cached = cache.get(key);
  if (!refresh && cached && Date.now() - cached.time < 120_000) return cached.stories;
  const response = await fetch(`/api/sandbox/newswire?${new URLSearchParams({ category, language, limit: "100" })}`, { signal });
  const value = await response.json();
  if (!response.ok || value.meta?.baseUrl === "fallback" || value.meta?.baseUrl === "english-upstream-timeout" || !Array.isArray(value.data)) throw new Error(value.error || value.meta?.warning || "News is unavailable. Placed stories are safe.");
  const stories = (value.data as LibraryStory[]).filter(s => typeof s.id === "string" && !!s.id && !!storyContent(s, language)).map(s => ({ ...s, sourceType: "agency" as const }));
  cache.set(key, { time: Date.now(), stories });
  return stories;
}

export async function loadAgencyLibrary(categories: readonly string[], language: ArticleLanguage, signal: AbortSignal, refresh = false, onProgress?: (stories: LibraryStory[]) => void) {
  const stories: LibraryStory[] = [], unavailableCategories: string[] = [];
  let successful = 0, firstError: unknown;
  for (let i = 0; i < categories.length; i += 2) {
    if (signal.aborted) throw new DOMException("News request cancelled", "AbortError");
    const batch = categories.slice(i, i + 2);
    const results = await Promise.allSettled(batch.map(category => loadAgencyCategory(category, language, signal, refresh)));
    results.forEach((result, index) => {
      if (result.status === "fulfilled") { successful++; stories.push(...result.value); }
      else { unavailableCategories.push(batch[index]); firstError ??= result.reason; }
    });
    if (!signal.aborted) onProgress?.([...new Map(stories.map(story => [canonicalStoryId(story), story])).values()]);
  }
  if (signal.aborted) throw new DOMException("News request cancelled", "AbortError");
  if (!successful && firstError) throw firstError;
  return { stories, unavailableCategories };
}
