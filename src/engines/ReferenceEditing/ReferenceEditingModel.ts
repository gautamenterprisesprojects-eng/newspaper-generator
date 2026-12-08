import type { ArticleData, ArticleLayout, ArticleLayoutRegion, ArticleLayoutTextBlock, EditorObjectType, StoryFrame } from "@/types/editor";
import type { RichTextContent } from "@/types/RichText";
import type { ReferenceEdits, ReferenceImagePart } from "./ReferenceEditingTypes";
import { createDefaultParagraphFormatting } from "@/engines/ParagraphTypography/ParagraphTypographyEngine";

const ids = new Set(["BhopalCityPage2", ...[1, 3, 4, 5, 6, 7, 8].map(n => `SwadeshJyotiPage${n}`), ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => `ShabdTodayPage${n}`)]);
export const isReferenceTemplate = (id?: string) => Boolean(id && ids.has(id));
export const referenceTextIndex = (type: EditorObjectType) => type.startsWith("referenceText:") ? Number(type.slice(14)) : -1;
export const referenceBodyKey = (type: EditorObjectType) => type.startsWith("referenceBody:") ? type.slice(14) : null;
export const isReferenceTextObject = (type: EditorObjectType) => referenceTextIndex(type) >= 0 || referenceBodyKey(type) !== null;
export const getReferenceTextEdit = (data: ArticleData, type: EditorObjectType) => referenceBodyKey(type) !== null ? data.referenceEdits?.streams?.[referenceBodyKey(type)!] : data.referenceEdits?.text?.[referenceTextIndex(type)];
export const getReferenceObjectBlock = (layout: ArticleLayout, type: EditorObjectType) => referenceBodyKey(type) !== null ? layout.referenceBodyStreams?.find(s => s.key === referenceBodyKey(type))?.block : referenceTextBlocks(layout)[referenceTextIndex(type)];
export const getReferenceMainContent = (data: ArticleData, layout?: ArticleLayout): RichTextContent => layout?.referenceMainContent ?? data.body;
export const referenceImageKey = (type: EditorObjectType) => type.startsWith("referenceImage:") ? type.slice(15) : null;
export const referencePayload = (layout: ArticleLayout) => layout.bhopalPage2 || layout.swadeshPage1 || layout.swadeshPage3 || layout.swadeshPage4 || layout.swadeshPage5 || layout.swadeshPage6 || layout.swadeshPage7 || layout.swadeshPage8 || layout.shabdPage1 || layout.shabdPage2 || layout.shabdPage3 || layout.shabdPage4 || layout.shabdPage5 || layout.shabdPage6 || layout.shabdPage7 || layout.shabdPage8;
export const isReferenceLayout = (layout: ArticleLayout) => Boolean(referencePayload(layout));
export function referenceTextBlocks(layout: ArticleLayout): ArticleLayoutTextBlock[] {
  const payload = referencePayload(layout);
  return payload && "textBlocks" in payload ? payload.textBlocks : [];
}
export function getReferenceTextContent(data: ArticleData, layout: ArticleLayout, type: EditorObjectType): RichTextContent {
  const key = referenceBodyKey(type);
  if (key !== null) return data.referenceEdits?.streams?.[key]?.content ?? layout.referenceBodyStreams?.find(s => s.key === key)?.content ?? "";
  const index = referenceTextIndex(type);
  return data.referenceEdits?.text?.[String(index)]?.content ?? referenceTextBlocks(layout)[index]?.text ?? "";
}
export function withReferenceObject(data: ArticleData, type: EditorObjectType, patch: NonNullable<ReferenceEdits["text"]>[string]): ReferenceEdits {
  const key = referenceBodyKey(type);
  if (key === null) return withReferenceText(data, referenceTextIndex(type), patch);
  const edits = data.referenceEdits ?? { version: 1, fields: [] };
  return { ...edits, sourceBody: edits.sourceBody ?? structuredClone(data.body), streams: { ...edits.streams, [key]: { ...edits.streams?.[key], ...patch } } };
}
export function withReferenceText(data: ArticleData, index: number, patch: NonNullable<ReferenceEdits["text"]>[string]): ReferenceEdits {
  const edits = data.referenceEdits ?? { version: 1, fields: [] };
  return { ...edits, text: { ...edits.text, [index]: { ...edits.text?.[index], ...patch } } };
}
export function withReferenceImage(data: ArticleData, key: string, patch: NonNullable<ReferenceEdits["images"]>[string]): ReferenceEdits {
  const edits = data.referenceEdits ?? { version: 1, fields: [] };
  return { ...edits, images: { ...edits.images, [key]: { ...edits.images?.[key], ...patch } } };
}

export function withReferenceHorizontalScale(data: ArticleData, object: EditorObjectType, value: number, layout?: ArticleLayout): ReferenceEdits {
  const edits = data.referenceEdits ?? { version: 1 as const, fields: [] };
  if (!Number.isFinite(value) || value < 25 || value > 400) return edits;
  const scales = { ...edits.horizontalScale };
  const sizes = { ...edits.horizontalScaleFontSize };
  if (value === 100) delete scales[object]; else scales[object] = value;
  if (value === 100) delete sizes[object];
  else if ((object === "body" || object.startsWith("referenceBody:")) && sizes[object] === undefined) {
    const style = object === "body"
      ? layout?.body.columns.find(column => (!column.referenceStreamKey || column.referenceStreamKey === "main") && column.lines.length)?.lines[0]?.style
      : layout && getReferenceObjectBlock(layout, object)?.style;
    if (style) sizes[object] = style.fontSize;
  }
  return { ...edits, horizontalScale: scales, horizontalScaleFontSize: sizes };
}

export function recordReferenceResize(story: StoryFrame): ArticleData {
  if (!isReferenceTemplate(story.compositionSettings.editorialTemplateId)) return story.articleData;
  const edits = story.articleData.referenceEdits ?? { version: 1 as const, fields: [] };
  return { ...story.articleData, referenceEdits: { ...edits, geometry: edits.geometry ?? { width: story.width, height: story.height } } };
}

/** Called at the mutation boundary, not during load/import. In particular the
 * importer's generic typography is not mistaken for a user formatting edit. */
export function recordReferenceEdit(story: StoryFrame, namespace: "data" | "type" | "image" | "composition", key: string, value: unknown): ArticleData {
  if (!isReferenceTemplate(story.compositionSettings.editorialTemplateId) || key === "referenceEdits") return story.articleData;
  const previous = namespace === "data" ? (story.articleData as unknown as Record<string, unknown>)[key] : namespace === "composition" ? (story.compositionSettings as unknown as Record<string, unknown>)[key] : (story as unknown as Record<string, unknown>)[key];
  const edits = story.articleData.referenceEdits ?? { version: 1 as const, fields: [] };
  const fields = new Set(edits.fields);
  if (namespace === "data" && key === "typography" && value && typeof value === "object") {
    for (const [name, next] of Object.entries(value)) if (JSON.stringify(next) !== JSON.stringify((previous as Record<string, unknown> | undefined)?.[name])) fields.add(`data.typography.${name}`);
  } else if (namespace === "data" && key === "caption" && value && typeof value === "object") {
    fields.add("data.caption");
    const old = previous as ArticleData["caption"], next = value as ArticleData["caption"];
    for (const part of ["captionStyle", "creditStyle"] as const) for (const [name, entry] of Object.entries(next[part] ?? {})) if (JSON.stringify(entry) !== JSON.stringify((old?.[part] as unknown as Record<string, unknown> | undefined)?.[name])) fields.add(`data.caption.${part}.${name}`);
  } else if (namespace === "data" && key === "bodyParagraphs" && Array.isArray(value)) {
    value.forEach((p, index) => {
      const old = (previous as ArticleData["bodyParagraphs"])?.[index]?.formatting ?? createDefaultParagraphFormatting();
      for (const [name, next] of Object.entries(p.formatting ?? {})) if (JSON.stringify(next) !== JSON.stringify(old[name as keyof typeof old])) fields.add(`data.bodyParagraphs.${index}.${name}`);
    });
  } else if (namespace === "data" && key === "containerStyles" && value && typeof value === "object") {
    for (const [object, style] of Object.entries(value)) for (const [name, next] of Object.entries(style ?? {})) if (JSON.stringify(next) !== JSON.stringify((previous as Record<string, Record<string, unknown>> | undefined)?.[object]?.[name])) fields.add(`data.containerStyles.${object}.${name}`);
  } else if (namespace === "type" && key === "headlineFontFamily" && !value) fields.delete("type.headlineFontFamily");
  else fields.add(`${namespace}.${key}`);
  return { ...story.articleData, referenceEdits: { ...edits, fields: [...fields],
    ...(namespace === "data" && key === "body" ? { sourceBody: edits.sourceBody ?? structuredClone(story.articleData.body), mainBodyScoped: true } : {}),
    ...(namespace === "data" && key === "headlineColor" ? { headlineColor: value as string } : {}),
    ...(namespace === "data" && key === "bodyParagraphs" ? { bodyParagraphs: structuredClone(value as ArticleData["bodyParagraphs"]) } : {}),
    baseline: edits.baseline ?? {
    typography: structuredClone(story.articleData.typography), imageHeight: story.imageHeight,
    headlineFontSize: story.headlineFontSize, subheadlineFontSize: story.subheadlineFontSize, bodyFontSize: story.bodyFontSize,
    type: Object.fromEntries(Object.entries(story).filter(([name]) => /^(headline|subheadline|body)(FontSize|LineHeight|LineHeightMode|LeadingValue|Weight)$/.test(name))),
  } } };
}

/** Inline text changes retain the styles around the replaced range. */
export function replaceReferencePlainText(content: RichTextContent, text: string): RichTextContent {
  if (typeof content === "string") return text;
  const old = content.spans.map(s => s.text).join("");
  let start = 0, end = 0;
  while (start < old.length && start < text.length && old[start] === text[start]) start++;
  while (end < old.length - start && end < text.length - start && old[old.length - end - 1] === text[text.length - end - 1]) end++;
  const spans: typeof content.spans = [];
  let cursor = 0;
  for (const span of content.spans) {
    const from = cursor, to = cursor + span.text.length; cursor = to;
    if (from < start) spans.push({ ...span, text: span.text.slice(0, Math.min(span.text.length, start - from)) });
  }
  const anchor = content.spans.find((_, i) => content.spans.slice(0, i + 1).reduce((n, s) => n + s.text.length, 0) >= start) ?? content.spans[0];
  if (text.length - end > start) spans.push({ ...anchor, text: text.slice(start, text.length - end) });
  cursor = 0;
  for (const span of content.spans) { const from = cursor, to = cursor + span.text.length; cursor = to; if (to > old.length - end) spans.push({ ...span, text: span.text.slice(Math.max(0, old.length - end - from)) }); }
  return { spans: spans.filter(s => s.text) };
}

export function referenceImageParts(layout: ArticleLayout): ReferenceImagePart[] {
  if (layout.referenceImageParts) return layout.referenceImageParts;
  const parts: ReferenceImagePart[] = [];
  const payload = referencePayload(layout);
  if (!payload) return parts;
  const images = payload as { insetImage?: ArticleLayoutRegion | null; pictures?: (ArticleLayoutRegion & { source?: string })[]; portraits?: (ArticleLayoutRegion & { source?: string })[] };
  if (images.insetImage) parts.push({ key: "inset", label: "Inset photo", frame: images.insetImage });
  images.pictures?.forEach((p, i) => parts.push({ key: `picture-${i}`, label: `Photo ${i + 2}`, frame: p, source: p.source }));
  images.portraits?.forEach((p, i) => parts.push({ key: `portrait-${i}`, label: `Portrait ${i + 1}`, frame: p, source: p.source }));
  if (layout.bhopalPage2?.portrait) parts.push({ key: "portrait", label: "Portrait", frame: { ...layout.bhopalPage2.portrait, fill: "transparent" }, source: layout.bhopalPage2.portraitSource });
  return parts;
}

/** A small native box may shrink, but standard layouts retain their old limits. */
export const referenceMinimumSize = (box: { width: number; height: number; compositionSettings?: { editorialTemplateId?: string } }) => isReferenceTemplate(box.compositionSettings?.editorialTemplateId)
  ? { width: Math.min(36, box.width), height: Math.min(36, box.height) }
  : { width: 180, height: 240 };
