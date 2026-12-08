import {isNewsLink} from "./newsLink";
import type { ArticleLanguage } from "@/lib/newswire";
import { compileSandboxPreview } from "./preview";
import { bindStory } from "./pageState";
import { composeBoundArticle } from "./pageComposition";
import { contains, contentBounds, createElement, pt } from "./model";
import { validateLayout } from "./validator";
import type { LibraryStory, StoryVariant } from "./newsLibrary";
import type { SandboxDocument } from "./types";

export function newsDropTarget(document: SandboxDocument, at: { x: number; y: number }) {
  return document.elements.filter(e => !e.hidden && contains(e.bounds, { ...at, width: .01, height: .01 })).filter(e=>e.article).sort((a, b) => Number(isNewsLink(a))-Number(isNewsLink(b))||a.bounds.width * a.bounds.height - b.bounds.width * b.bounds.height)[0];
}
export function placeLibraryStory(document: SandboxDocument, publisherId: string, source: LibraryStory, language: ArticleLanguage, variant: StoryVariant, target: string | { x: number; y: number }) {
  let next = { ...document, elements: [...document.elements] };
  let frame = typeof target === "string" ? document.elements.find(e => e.id === target) : newsDropTarget(document, target);
  if (!frame && typeof target !== "string") {
    const area = contentBounds(document);
    if (!contains(area, { ...target, width: 1, height: 1 })) throw new Error("Drop within the printable page area.");
    const width = Math.min(pt(90), area.x + area.width - target.x), height = Math.min(pt(120), area.y + area.height - target.y);
    if (width < pt(25) || height < pt(30)) throw new Error("There is too little space here. Drop farther from the page edge.");
    frame = createElement("article", { ...target, width, height });
    frame.article!.readingOrder = Math.max(-1, ...next.elements.filter(e => e.article).map(e => e.article!.readingOrder)) + 1;
    frame.article!.columns = width < pt(80) ? 1 : 2;
    next.elements.push(frame);
  }
  if (!frame?.article || frame.locked || frame.hidden) throw new Error("Choose an unlocked Article Frame.");
  next = bindStory(next, publisherId, frame.id, source, language, variant);
  // Attach a semantic photo only when the story actually contains a photograph.
  const content = source.localized?.[language] || source;
  if (!isNewsLink(frame) && (content.imageUrl || source.imageUrl) && frame.article.imagePreference !== "none" && !next.elements.some(e => e.image?.ownerArticleId === frame!.id)) {
    const b = frame.bounds;
    next.elements.push(createElement("image", { x: b.x + b.width * .54, y: b.y + Math.min(pt(32), b.height * .28), width: b.width * .42, height: Math.min(pt(34), b.height * .28) }, "standard", frame.id));
  }
  const report = validateLayout(next);
  if (report.issues.some(i => i.severity === "error" && (i.elementId === frame!.id || !i.elementId))) throw new Error(report.issues.filter(i => i.severity === "error").map(i => i.message).join(" "));
  const slot = compileSandboxPreview(next).runtime?.slots.find(s => s.id === frame!.id);
  if (!slot) throw new Error("This article frame needs valid geometry before a story can be inserted.");
  const composed = composeBoundArticle(slot, next.editorial!.assignments[frame.id]);
  if (!composed.layout.body.columns.some(c => c.lines.length) || composed.quality.flags.some(f => ["BODY_OVERFLOW", "BAD_SENTENCE_END", "HEADLINE_OVERFLOW", "IMAGE_COLLISION"].includes(f))) throw new Error("This story cannot fit safely. Use a shorter version or resize the article.");
  return { document: next, frameId: frame.id, warning: variant !== "auto" ? "Selected version uses PageMint's safe sentence fitting; the full original remains in this page draft." : "" };
}
