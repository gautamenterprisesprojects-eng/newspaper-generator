import type { ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock } from "@/types/editor";
import { normalizeRichText, richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import type { ReferenceBodyStream } from "./ReferenceEditingTypes";

export const referenceCopy = (data: ArticleData) => data.swadeshPage1 || data.swadeshPage3 || data.swadeshPage4 || data.swadeshPage5 || data.swadeshPage6 || data.swadeshPage7 || data.swadeshPage8;
const normalized = (value: ArticleData["body"]) => richTextToPlainText(value).replace(/\s+/gu, " ").trim();
const nativeKey = (column: ArticleLayoutBodyColumn) => (column as ArticleLayoutBodyColumn & { group?: string }).group || "main";
export const referenceColumnStream = (column: ArticleLayoutBodyColumn) => column.referenceStreamKey || nativeKey(column);

/** Describe real native regions without turning neighbouring article columns
 * into separate stories. Captions and inset articles have their own source. */
export function describeReferenceStreams(layout: ArticleLayout, data: ArticleData, source: ArticleLayout = layout) {
  const keys = new Set(layout.body.columns.map(nativeKey));
  const only = keys.size === 1 && !keys.has("main") && !keys.has("caption") ? [...keys][0] : null;
  const keyOf = (column: ArticleLayoutBodyColumn) => nativeKey(column) === only ? "main" : nativeKey(column);
  for (const column of layout.body.columns) column.referenceStreamKey = keyOf(column);
  const panels = referenceCopy(data)?.panels as Record<string, { heading?: string; body?: string }> | undefined;
  const sourceText = normalized(data.referenceEdits?.sourceBody ?? data.body);
  const removals: [number, number][] = [];
  let cursor = 0;
  for (const column of source.body.columns) {
    const key = keyOf(column);
    if (key !== "main" && panels?.[key]?.body !== undefined) continue;
    for (const line of column.lines) {
      const text = normalized(line.text), at = sourceText.indexOf(text, cursor);
      if (!text || at < 0) continue;
      cursor = at + text.length;
      if (key !== "main") removals.push([at, cursor]);
    }
  }
  let main = "", end = 0;
  for (const [from, to] of removals) { main += sourceText.slice(end, from); end = to; }
  main = (main + sourceText.slice(end)).replace(/\s+/gu, " ").trim();
  let mainContent: ArticleData["body"] = main;
  if (removals.length) {
    // Keep the existing rich spans when removing the inset-owned ranges from
    // the main editor. A colour/style-only edit must not flatten other spans.
    const spans = normalizeRichText(data.body).spans;
    let normalizedOffset = 0, pendingSpace = "", seen = false;
    const kept = spans.map(span => {
      let text = "";
      for (let i = 0; i < span.text.length; i++) {
        const character = span.text[i];
        if (/\s/u.test(character)) { if (seen) pendingSpace += character; continue; }
        if (pendingSpace) { if (!removals.some(([a, b]) => normalizedOffset >= a && normalizedOffset < b)) text += pendingSpace; normalizedOffset++; pendingSpace = ""; }
        if (!removals.some(([a, b]) => normalizedOffset >= a && normalizedOffset < b)) text += character;
        normalizedOffset++; seen = true;
      }
      return { ...span, text };
    }).filter(span => span.text);
    mainContent = typeof data.body === "string" ? kept.map(span => span.text).join("") : { spans: kept };
  }
  layout.referenceMainContent = data.referenceEdits?.mainBodyScoped ? data.body : removals.length ? mainContent : data.body;
  const result: ReferenceBodyStream[] = [];
  for (const key of new Set(layout.body.columns.map(referenceColumnStream))) {
    if (key === "main") continue;
    const regions = layout.body.columns.filter(c => referenceColumnStream(c) === key);
    const original = source.body.columns.filter(c => keyOf(c) === key);
    const text = panels?.[key]?.body ?? original.flatMap(c => c.lines.map(l => l.text)).join(" ");
    const content = data.referenceEdits?.streams?.[key]?.content ?? text;
    const x = Math.min(...regions.map(c => c.x)), y = Math.min(...regions.map(c => c.y));
    const width = Math.max(...regions.map(c => c.x + c.width)) - x, height = Math.max(...regions.map(c => c.y + c.height)) - y;
    const first = original.flatMap(c => c.lines)[0] ?? layout.body.columns.flatMap(c => c.lines)[0];
    const style = original[0]?.style ?? first?.style ?? layout.headline.style;
    const lines = original.flatMap(c => c.lines);
    const block: ArticleLayoutTextBlock = { x, y, width, height, frameBounds: { x, y, width, height }, text: richTextToPlainText(content), style, lineBoxes: lines, wrappedLines: lines.map(l => l.text), lineCount: lines.length, overflow: false };
    result.push({ key, sourceColumns: original, label: key === "caption" ? "Photo caption" : `Inset body: ${panels?.[key]?.heading || key.replace(/[-_]/g, " ")}`, content, block });
  }
  layout.referenceBodyStreams = result;
  return result;
}

export function refreshReferenceStreams(layout: ArticleLayout) {
  for (const stream of layout.referenceBodyStreams ?? []) {
    const columns = layout.body.columns.filter(c => referenceColumnStream(c) === stream.key);
    const lines = columns.flatMap(c => c.lines);
    if (!columns.length) continue;
    const x = Math.min(...columns.map(c => c.x)), y = Math.min(...columns.map(c => c.y));
    const bounds = { x, y, width: Math.max(...columns.map(c => c.x + c.width)) - x, height: Math.max(...columns.map(c => c.y + c.height)) - y };
    stream.block = { ...stream.block, ...bounds, frameBounds: bounds, style: lines[0]?.style ?? stream.block.style, text: richTextToPlainText(stream.content), lineBoxes: lines, wrappedLines: lines.map(l => l.text), lineCount: lines.length };
  }
  return layout;
}
