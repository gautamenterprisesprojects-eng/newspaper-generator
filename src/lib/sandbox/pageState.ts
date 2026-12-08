import type { ArticleLanguage } from "@/lib/newswire";
import { canonicalStoryId, storyContent, availableVariants, type LibraryStory, type StoryVariant } from "./newsLibrary";
import { newId } from "./model";
import type { SandboxDocument } from "./types";

export type StoryBinding = {
  imageCrop?: import("@/types/editor").StoryImageCropSettings;
  generatedSnapshot?: import("./generatedPage").GeneratedArticleSnapshot;
  imageOverride?: import("./photoReplacement").SandboxPhotoOverride;
  canonicalStoryId: string;
  source: LibraryStory;
  language: ArticleLanguage;
  variant: StoryVariant;
  bulletinOverrides?: string[];
  headlineFormatting?: import("@/types/RichText").RichTextDocument;
  edits?: Partial<Record<"headline" | "subheadline" | "body" | "caption" | "author" | "location" | "agency" | "newspaperName" | import("./regions").RegionKind, string>>;
};
export type PageSnapshot = { id: string; number: number; layout: SandboxDocument; assignments: Record<string, StoryBinding> };
export type SandboxPageSession = { kind: "PAGE_DRAFT"; schemaVersion: 1; documentId: string; publisherId: string; pageId: string; pageNumber: number; assignments: Record<string, StoryBinding>; otherPages: PageSnapshot[] };
/** Snapshot the publisher's newspaper name into portable editorial copy. A saved
 * override, including an intentional blank, always wins over session defaults. */
export function withSandboxNewspaperName(document: SandboxDocument, newspaperName: string): SandboxDocument {
  const session = document.editorial, name = newspaperName.trim();
  if (!session || !name) return document;
  const seed = (assignments: Record<string, StoryBinding>) => {
    let next = assignments;
    for (const [id, binding] of Object.entries(assignments)) {
      if (binding.edits?.newspaperName !== undefined) continue;
      if (next === assignments) next = { ...assignments };
      next[id] = { ...binding, edits: { ...binding.edits, newspaperName: name } };
    }
    return next;
  };
  const assignments = seed(session.assignments);
  const otherPages = session.otherPages.map(page => {
    const next = seed(page.assignments);
    return next === page.assignments ? page : { ...page, assignments: next };
  });
  if (assignments === session.assignments && otherPages.every((page, i) => page === session.otherPages[i])) return document;
  return { ...document, editorial: { ...session, assignments, otherPages } };
}
export function layoutStructure(document: SandboxDocument): SandboxDocument {
  const { editorial: _editorial, ...layout } = document;
  return layout;
}
export function ensurePageSession(document: SandboxDocument, publisherId: string): SandboxDocument {
  if (document.editorial) {
    if (document.editorial.publisherId !== publisherId) throw new Error("This page draft belongs to another publisher.");
    return document;
  }
  return { ...document, editorial: { kind: "PAGE_DRAFT", schemaVersion: 1, documentId: newId(), publisherId, pageId: newId(), pageNumber: 1, assignments: {}, otherPages: [] } };
}
export function pruneAssignments(document: SandboxDocument): SandboxDocument {
  if (!document.editorial) return document;
  const ids = new Set(document.elements.filter(e => e.article).map(e => e.id));
  if (Object.keys(document.editorial.assignments).every(id => ids.has(id))) return document;
  return { ...document, editorial: { ...document.editorial, assignments: Object.fromEntries(Object.entries(document.editorial.assignments).filter(([id]) => ids.has(id))) } };
}
export function usedStoryMap(document: SandboxDocument): Map<string, { pageNumber: number; pageId: string; frameId: string }> {
  const used = new Map<string, { pageNumber: number; pageId: string; frameId: string }>(), session = document.editorial;
  if (!session) return used;
  for (const page of [{ id: session.pageId, number: session.pageNumber, assignments: session.assignments }, ...session.otherPages]) {
    for (const [frameId, binding] of Object.entries(page.assignments)) {
      if (used.has(binding.canonicalStoryId)) throw new Error("A story is assigned more than once in this edition.");
      used.set(binding.canonicalStoryId, { pageNumber: page.number, pageId: page.id, frameId });
    }
  }
  return used;
}
export function bindStory(document: SandboxDocument, publisherId: string, frameId: string, source: LibraryStory, language: ArticleLanguage, variant: StoryVariant = "auto"): SandboxDocument {
  const next = ensurePageSession(document, publisherId), frame = next.elements.find(e => e.id === frameId);
  if (!frame?.article || frame.hidden || frame.locked) throw new Error("Choose an unlocked Article Frame.");
  if (!source.id || !storyContent(source, language)) throw new Error("This story has no content in the selected language.");
  if (variant !== "auto" && !availableVariants(source, language).some(v => v.id === variant)) throw new Error("This story version is unavailable.");
  const id = canonicalStoryId(source), used = usedStoryMap(next).get(id);
  if (used && (used.frameId !== frameId || used.pageId !== next.editorial!.pageId)) throw new Error(`Story already used on Page ${used.pageNumber}.`);
  const previous = next.editorial!.assignments[frameId];
  const assignment: StoryBinding = { canonicalStoryId: id, source: structuredClone(source), language, variant,
    ...(previous?.canonicalStoryId === id && previous.edits ? { edits: previous.edits } : {}),
    ...(previous?.canonicalStoryId === id && previous.bulletinOverrides ? { bulletinOverrides: previous.bulletinOverrides } : {}),
    ...(previous?.canonicalStoryId === id && previous.headlineFormatting ? { headlineFormatting: previous.headlineFormatting } : {}) };
  return { ...next, editorial: { ...next.editorial!, assignments: { ...next.editorial!.assignments, [frameId]: assignment } } };
}
export function removeStory(document: SandboxDocument, frameId: string): SandboxDocument {
  if (!document.editorial) return document;
  const assignments = { ...document.editorial.assignments }; delete assignments[frameId];
  return { ...document, editorial: { ...document.editorial, assignments } };
}
export function switchEditorialPage(document: SandboxDocument, pageId: string): SandboxDocument {
  const session = document.editorial, target = session?.otherPages.find(p => p.id === pageId);
  if (!session || !target) return document;
  const current: PageSnapshot = { id: session.pageId, number: session.pageNumber, layout: layoutStructure(document), assignments: session.assignments };
  return { ...target.layout, editorial: { ...session, pageId: target.id, pageNumber: target.number, assignments: target.assignments, otherPages: [...session.otherPages.filter(p => p.id !== pageId), current] } };
}
