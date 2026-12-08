import {upgradeGeneratedChildren} from "./generatedChildren";
import {validateSandboxImageCrop} from "./imageCrop";
import {validateGeneratedSnapshot} from "./generatedPage";
import { withPortableSandboxHeaders } from "./headerArtwork";
import { archiveDataURL } from "@/lib/drafts/DraftArchive";
import { downloadDraftFile } from "@/lib/drafts/DraftFile";
import { parseSandboxDocument } from "./validator";
import { canonicalStoryId, storyContent } from "./newsLibrary";
import { ensurePageSession, usedStoryMap, layoutStructure } from "./pageState";
import { sandboxPhotoSource } from "./liveNews";
import type { SandboxDocument } from "./types";
import { validateHeadlineFormatting } from "./appearance";
import { backgroundReadSandboxDraft, backgroundSaveSandboxDraft, isSandboxTaskError } from "./backgroundComposition";
import {validatePhotoOverride} from "./photoReplacement";

export function parsePageDraft(value: unknown, publisherId: string): SandboxDocument {
  const file = value as { format: string; fileVersion: number; kind: string; document: SandboxDocument };
  if (!file || file.format !== "pagemint-sandbox-page" || file.fileVersion !== 1 || file.kind !== "PAGE_DRAFT") throw new Error("Choose a PageMint page draft.");
  const document = parseSandboxDocument(file.document), session = document.editorial;
  if (!session || session.kind !== "PAGE_DRAFT" || session.schemaVersion !== 1 || session.publisherId !== publisherId || typeof session.documentId !== "string" || typeof session.pageId !== "string" || !Number.isInteger(session.pageNumber) || !Array.isArray(session.otherPages) || session.otherPages.length > 63) throw new Error("Invalid page draft or publisher ownership.");
  if(document.generatedOrigin&&(document.generatedOrigin.version!==1||document.generatedOrigin.publisherId!==publisherId))throw Error("Invalid generated page publisher ownership.");
  const ids = new Set<string>();
  for (const page of [{ id: session.pageId, number: session.pageNumber, layout: layoutStructure(document), assignments: session.assignments }, ...session.otherPages]) {
    if (!page || typeof page.id !== "string" || ids.has(page.id) || !Number.isInteger(page.number) || page.number < 1 || !page.assignments || typeof page.assignments !== "object" || Array.isArray(page.assignments)) throw new Error("Invalid draft page.");
    ids.add(page.id); const layout = parseSandboxDocument(page.layout);
    if(layout.header&&layout.header.publisherId!==publisherId)throw Error("The saved header belongs to a different publisher.");
    if (layout.editorial) throw new Error("Nested newspaper sessions are unsupported.");
    for (const [id, binding] of Object.entries(page.assignments)) {
      validateGeneratedSnapshot(binding?.generatedSnapshot);validateSandboxImageCrop(binding?.imageCrop);
      if(binding?.imageOverride!==undefined)validatePhotoOverride(binding.imageOverride);
      if (!layout.elements.some(e => e.id === id && e.article) || !binding || !binding.source || typeof binding.source.id !== "string" || typeof binding.canonicalStoryId !== "string" || canonicalStoryId(binding.source) !== binding.canonicalStoryId || !["hindi", "english"].includes(binding.language) || !["auto", "body", "shortBody", "mediumBody", "longBody"].includes(binding.variant) || !storyContent(binding.source, binding.language)) throw new Error("Invalid saved story assignment.");
      for (const content of [binding.source, ...Object.values(binding.source.localized || {})]) {
        if(content.bulletins!==undefined&&(!Array.isArray(content.bulletins)||content.bulletins.length>4||content.bulletins.some(v=>typeof v!=="string"||v.length>2000)))throw new Error("Invalid saved story bulletins.");
        for (const key of ["headline", "subheadline", "body", "shortBody", "mediumBody", "longBody", "caption"] as const) if (content[key] !== undefined && (typeof content[key] !== "string" || content[key]!.length > 400000)) throw new Error("Invalid saved article text.");
        if (content.imageUrl && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(content.imageUrl)) throw new Error("Page drafts must contain their photographs.");
      }
      if (binding.edits && Object.values(binding.edits).some(text => typeof text !== "string" || text.length > 400000)) throw new Error("Invalid saved copy edits.");
      if(binding.bulletinOverrides && (!Array.isArray(binding.bulletinOverrides)||binding.bulletinOverrides.length>4||binding.bulletinOverrides.some(v=>typeof v!=="string"||v.length>2000))) throw new Error("Invalid page bulletin overrides.");
      if(binding.headlineFormatting) validateHeadlineFormatting(binding.headlineFormatting);
    }
  }
  usedStoryMap(document);
  return upgradeGeneratedChildren(document);
}
/** Detached, portable snapshot; a missing photo aborts the save, never current work. */
export async function createPageDraft(document: SandboxDocument, publisherId: string, nativeOnly=false): Promise<{blob:Blob;fileName:string}> {
  if(!nativeOnly) document=await withPortableSandboxHeaders(document);
  if (!nativeOnly) try { return await backgroundSaveSandboxDraft(document, publisherId); } catch (error) { if (isSandboxTaskError(error)) throw error; }
  const snapshot = structuredClone(ensurePageSession(document, publisherId)), session = snapshot.editorial!;
  const images = new Map<string, Promise<string>>();
  const embed = (source: string) => {
    if (!source) return Promise.resolve("");
    if (!images.has(source)) images.set(source, (async () => {
      if (/^data:image\/(png|jpeg);base64,/.test(source)) return source;
      const response = await fetch(sandboxPhotoSource(source), { signal: AbortSignal.timeout(30000), credentials: "same-origin" });
      if (!response.ok) throw new Error("A photograph could not be archived. Your page is unchanged.");
      const blob = await response.blob(); if (!["image/png", "image/jpeg"].includes(blob.type) || blob.size > 20 * 1024 * 1024) throw new Error("A photograph is invalid or exceeds 20 MB.");
      const bitmap = await createImageBitmap(blob); bitmap.close();
      return archiveDataURL(blob);
    })());
    return images.get(source)!;
  };
  for (const page of [{ assignments: session.assignments }, ...session.otherPages]) for (const binding of Object.values(page.assignments)) {
    for (const content of [binding.source, ...Object.values(binding.source.localized || {})]) content.imageUrl = await embed(content.imageUrl);
  }
  const file = { format: "pagemint-sandbox-page", fileVersion: 1, kind: "PAGE_DRAFT", document: snapshot };
  parsePageDraft(file, publisherId);
  const blob = new Blob([JSON.stringify(file)], { type: "application/vnd.pagemint.page+json" });
  if (blob.size > 128 * 1024 * 1024) throw new Error("This page draft exceeds 128 MB.");
  return { blob, fileName: `${document.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").slice(0, 140) || "Page"}.pagemint-page` };
}
export async function downloadPageDraft(document: SandboxDocument, publisherId: string) { const file = await createPageDraft(document, publisherId); downloadDraftFile(file); }
export async function readPageDraft(file: File, publisherId: string) {
  if (file.size > 128 * 1024 * 1024) throw new Error("This page draft exceeds 128 MB.");
  try { return await backgroundReadSandboxDraft(file, publisherId); } catch (error) { if (isSandboxTaskError(error)) throw error; }
  return parsePageDraft(JSON.parse(await file.text()), publisherId);
}
