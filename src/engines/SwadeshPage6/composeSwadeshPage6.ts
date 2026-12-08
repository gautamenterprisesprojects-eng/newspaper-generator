import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SWADESH_PAGE6_SLOTS, SWADESH_PAGE6_COLORS as C, PAGE6_PORTRAITS, mm, type Page6Rect } from "./SwadeshPage6Geometry";

type Box = ArticleBoxModel & Partial<StoryImageSettings> & Partial<StoryTypographySettings> & { contentLanguage?: "hindi" | "english" };
type Region = Page6Rect & { group: string; style: ArticleTextStyle };
const plain = (v: ArticleData["body"]) => richTextToPlainText(v).replace(/\s+/gu, " ").trim();
const measure = (text: string, style: ArticleTextStyle) => measureTextWidth({ text, fontFamily: style.fontFamily, fontSize: style.fontSize, fontStyle: style.fontStyle });

function wrap(text: string, width: number, style: ArticleTextStyle): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n/u)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/u).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measure(candidate, style) > width) { lines.push(line); line = word; }
      else line = candidate;
    }
    if (line) lines.push(line);
  }
  return lines;
}
/** Preserve the measured headline height and line budget; fit the substitute font horizontally. */
function textBlock(text: string, rect: Page6Rect, style: ArticleTextStyle, maxLines: number, measuredAdvance?: number): ArticleLayoutTextBlock {
  const wrappingText = text.split(/\n/u).filter(p => p.trim()).length > maxLines ? text.replace(/\s+/gu, " ") : text;
  let probe = { ...style }, lines = text ? wrap(wrappingText, rect.width, probe) : [];
  for (let step = 0; lines.length > maxLines && step < 160; step++) {
    probe = { ...probe, fontSize: probe.fontSize * .97 };
    lines = wrap(wrappingText, rect.width, probe);
  }
  const advance = measuredAdvance ?? Math.min(style.fontSize * style.lineHeight, rect.height / Math.max(1, lines.length));
  const lineHeight = Math.min(advance, rect.height - Math.max(0, lines.length - 1) * advance);
  const lineBoxes: ArticleLayoutTextLine[] = lines.map((text, i) => {
    const natural = measure(text, style), scaleX = Math.min(1, rect.width / Math.max(1, natural));
    const renderedWidth = natural * scaleX;
    return { x: rect.x + (style.align === "center" ? (rect.width - renderedWidth) / 2 : style.align === "right" ? rect.width - renderedWidth : 0), y: rect.y + i * advance,
      width: rect.width, height: lineHeight, text, measuredWidth: natural, renderedWidth, scaleX, style: { ...style, align: "left" } };
  });
  return { ...rect, frameBounds: { ...rect }, referenceLineBudget: maxLines, referenceLineAdvance: advance, text, wrappedLines: lines, lineBoxes, lineCount: lines.length, height: lines.length ? (lines.length - 1) * advance + lineHeight : 0, style, overflow: false };
}

function highlightReferenceWords(block: ArticleLayoutTextBlock, expression: RegExp, color: string = C.red) {
  for (const line of block.lineBoxes) {
    const parts = line.text.split(expression).filter(Boolean);
    let x = line.x;
    line.segments = parts.map(text => {
      expression.lastIndex = 0;
      const style = { ...line.style, ...(expression.test(text) ? { fill: color } : {}) };
      const natural = measure(text, style), scaleX = line.scaleX ?? 1;
      const segment = { x, y: line.y, width: natural * scaleX, height: line.height, text, style, measuredWidth: natural, scaleX };
      x += natural * scaleX;
      return segment;
    });
  }
}

/** Isolated measured compositor for six news packages and the daily rail. */
export function composeSwadeshPage6(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = SWADESH_PAGE6_SLOTS.find(s => s.number === slotNumber);
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, width: number, height: number): Page6Rect => ({ x: mm(x - slot.x) * sx, y: mm(y - slot.y) * sy, width: mm(width) * sx, height: mm(height) * sy });
  const english = box.contentLanguage === "english", copy = data.swadeshPage6;
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, align: "left", fontStyle: "normal" };
  const compact: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? bodyStyle.fontFamily : '"Cliff Noto Serif Devanagari ExtraCondensed", serif' };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center", fontStyle: "bold" };
  const blocks: ArticleLayoutTextBlock[] = [], regions: Region[] = [];
  const portraits: NonNullable<ArticleLayout["swadeshPage6"]>["portraits"] = [];
  const empty = textBlock("", { x: 0, y: 0, width: 0, height: 0 }, bodyStyle, 1);
  let headline = textBlock(richTextToPlainText(data.headline).trim(), r(slot.headline.x, slot.headline.y, slot.headline.width, slot.headline.height), headingStyle, slot.headlineLines, slot.headlineAdvancePt * sy);
  let byline = empty;
  const add = (text: string, x: number, y: number, width: number, height: number, size: number, maxLines: number, fill: string = C.ink, align: ArticleTextStyle["align"] = "center", bold = true) => {
    const block = textBlock(text, r(x, y, width, height), { ...(bold ? headingStyle : compact), fontSize: size * sx, fill, align }, maxLines);
    if (block.lineCount) blocks.push(block);
    return block;
  };
  const body = (x: number, y: number, width: number, height: number, group = "main", isCompact = false) => {
    if (height > 0) regions.push({ ...r(x, y, width, height), group, style: isCompact ? compact : bodyStyle });
  };
  const panel = (key: string, x: number, y: number, width: number, bottom: number, headHeight: number, lines = 2, size = 16) => {
    const title = copy?.panels[key]?.heading || "";
    if (title) add(title, x, y, width, headHeight, size, lines);
    const start = y + (title ? headHeight + .8 : .3);
    body(x, start, width, bottom - start, key, true);
  };
  const portraitRect = PAGE6_PORTRAITS[slotNumber];
  const hasPortrait = Boolean(portraitRect && copy?.portraitUrl);
  if (hasPortrait) portraits.push({ ...r(portraitRect.x, portraitRect.y, portraitRect.width, portraitRect.height), key: "author", source: copy!.portraitUrl! });
  const authorAt = (x: number, y: number, width: number, nameHeight: number, bioHeight: number, nameSize: number) => {
    const name = copy?.authorName || data.author || "";
    if (name) add(name, x, y, width, nameHeight, nameSize, 1);
    if (copy?.authorBio) { const lines = bioHeight < 8 ? 2 : 3; add(copy.authorBio, x, y + nameHeight, width, bioHeight, Math.min(10.5, mm(bioHeight) / lines), lines); }
  };
  const bylineAt = (x: number, y: number, width: number) => textBlock([data.author, data.location].filter(Boolean).join(", "), r(x, y, width, 4), { ...compact, fontSize: 10.5 * sx, fontStyle: "bold", align: "center" }, 1);
  const hasImage = Boolean(slot.image && box.imageEnabled !== false);
  const image: ArticleLayout["image"] = hasImage && slot.image ? { ...r(slot.image.x, slot.image.y, slot.image.width, slot.image.height), fill: "transparent", strokeWidth: 0, crop: box.imageCrop,
    sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined } : null;

  if (slotNumber === 1) {
    add(copy?.topQuote || "", 16.49, 31.04, 63.96, 9.18, 11.88, 2);
    body(5, 76, 78.25, 71.3);
    const callout = copy?.callout || plain(data.subheadline);
    if (callout) {
      add(callout, 5, 155.49, 37.09, 48.49, 14, 9, C.ink, "left");
      body(45, 148.6, 38.25, 56.08);
    } else body(5, 148.6, 78.25, 56.08);
    body(5, 205.3, 78.25, 136.43);
  }
  if (slotNumber === 2) {
    add(copy?.eyebrow || plain(data.kicker.text), 103.32, 33.34, 210.18, 9.88, 28, 1);
    if (hasPortrait) {
      authorAt(89.24, 98.96, 24.59, 5.64, 12, 16);
      body(117.58, 66.23, 47.37, 52.36);
    } else {
      authorAt(87.43, 65.87, 77.52, 5.64, 11, 16);
      body(87.43, copy?.authorBio ? 83.2 : 73, 77.52, copy?.authorBio ? 35.39 : 45.59);
    }
    body(87.41, 119.2, 77.54, 151.52);
    body(169.59, 66.23, 79.07, 31.9);
    if (!hasImage) body(169.59, 99.29, 79.07, 43.12);
    body(169.59, 143.5, 79.07, 127.22);
    body(252.48, 66.23, 77.53, 204.49);
    add(copy?.footnote || "", 88.2, 271.7, 240.6, 3.4, 8, 1, C.ink, "center", false);
  }
  if (slotNumber === 3) {
    if (hasPortrait) {
      authorAt(87.26, 325.16, 22.15, 5.29, 6.7, 12.37);
      body(111.52, 294, 45.55, 43.67);
    } else {
      authorAt(87.25, 294, 69.82, 5.29, 6.7, 12.37);
      body(87.25, copy?.authorBio ? 307.5 : 301, 69.82, copy?.authorBio ? 30.17 : 36.67);
    }
    body(87.25, 338.4, 69.82, 8.1);
    body(87.25, 347.48, hasImage ? 32 : 69.82, 42.42);
    body(87.25, 390.8, 69.82, 7.8);
    panel("verse1", 87.25, 399.48, 69.82, 475, 8.12, 2, 11);
    panel("verse2", 87.25, 476.56, 69.82, 513, 8.12, 2, 11);
    body(162.07, 294, 69.82, 23.5);
    panel("verse3", 162.07, 318.34, 69.82, 346.5, 8.12, 2, 11);
    body(hasImage ? 200.57 : 162.07, 347.48, hasImage ? 31.32 : 69.82, 42.42);
    body(162.07, 390.8, 69.82, 15.5);
    panel("verse4", 162.07, 407.59, 69.82, 471.4, 8.12, 2, 11);
    panel("verse5", 162.07, 472.5, 69.82, 513, 8.12, 2, 11);
  }
  if (slotNumber === 4) {
    if (hasPortrait) {
      authorAt(267.04, 328.71, 22.44, 5.29, 11.64, 12.73);
      body(238.7, 301.53, 25.39, 43.73);
    } else {
      authorAt(238.7, 301.53, 43.15, 5.29, 11.64, 12.73);
      body(238.7, copy?.authorBio ? 319.3 : 308.5, 43.15, copy?.authorBio ? 25.96 : 36.76);
    }
    body(238.7, 346.16, 43.15, 166.84);
    body(hasPortrait ? 291.52 : 286.85, 301.53, hasPortrait ? 38.48 : 43.15, 43.73);
    body(286.85, 346.16, 43.15, 57.5);
    if (!hasImage) body(286.85, 404.73, 43.15, 25.78);
    body(286.85, 432, 43.15, 81);
  }
  if (slotNumber === 5) body(5, 367, 78.25, 80.8);
  if (slotNumber === 6) body(5.07, 472.2, 78.18, 40.8);

  const bodyText = plain(data.body), mainWords = bodyText.split(/\s+/u).filter(Boolean), cursors = new Map<string, number>();
  const columns: ArticleLayoutBodyColumn[] = regions.map((rect, index) => {
    const explicit = rect.group === "main" ? undefined : copy?.panels[rect.group]?.body;
    const group = explicit !== undefined ? rect.group : "main", words = explicit !== undefined ? explicit.trim().split(/\s+/u).filter(Boolean) : mainWords;
    let cursor = cursors.get(group) || 0;
    const advance = rect.style.fontSize * rect.style.lineHeight, capacity = Math.max(0, Math.floor((rect.height - rect.style.fontSize + .01) / advance) + 1);
    const lines: ArticleLayoutTextLine[] = [];
    for (let row = 0; row < capacity && cursor < words.length; row++) {
      const first = cursor; let text = words[cursor++];
      while (cursor < words.length && measure(`${text} ${words[cursor]}`, rect.style) <= rect.width) text += ` ${words[cursor++]}`;
      const natural = measure(text, rect.style), justify = cursor < words.length && !/[।.!?][”’"']?$/u.test(text);
      const line: ArticleLayoutTextLine = { x: rect.x, y: rect.y + row * advance, width: rect.width, height: rect.style.fontSize, text, style: rect.style,
        measuredWidth: natural, renderedWidth: justify ? rect.width : Math.min(natural, rect.width), scaleX: Math.min(1, rect.width / Math.max(1, natural)), justify };
      if (justify && cursor - first > 1) {
        const ws = words.slice(first, cursor), widths = ws.map(w => measure(w, rect.style));
        const gap = Math.max(0, (rect.width - widths.reduce((a, b) => a + b, 0)) / (ws.length - 1)); let x = rect.x;
        line.segments = ws.map((text, i) => { const segment = { x, y: line.y, width: widths[i], height: line.height, text, style: rect.style, measuredWidth: widths[i], constrainWidth: true }; x += widths[i] + gap; return segment; });
      }
      lines.push(line);
    }
    cursors.set(group, cursor);
    return { ...rect, id: `swadesh4-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length, remainingCapacity: capacity - lines.length, lines, lineCount: lines.length, overflow: false };
  });
  for (const group of new Set(regions.map(rect => copy?.panels[rect.group]?.body !== undefined ? rect.group : "main"))) {
    const source = group === "main" ? bodyText : (copy?.panels[group]?.body || "").replace(/\s+/gu, " ").trim();
    const stream = columns.filter((_, i) => (copy?.panels[regions[i].group]?.body !== undefined ? regions[i].group : "main") === group);
    const visible = stream.flatMap(c => c.lines.map(l => l.text)).join(" ");
    if (!visible || visible.length >= source.length) continue;
    const end = findPreviousSentenceBoundary(source, visible.length - 1, { language: english ? "english" : "hindi" });
    if (end < 0) continue;
    let remaining = end + 1;
    for (const col of stream) {
      const kept: ArticleLayoutTextLine[] = [];
      for (const line of col.lines) {
        if (remaining <= 0) break;
        if (remaining >= line.text.length) { kept.push(line); remaining -= line.text.length + 1; }
        else { const text = line.text.slice(0, remaining).trim(); if (text) kept.push({ ...line, text, segments: undefined, justify: false, measuredWidth: measure(text, line.style), renderedWidth: Math.min(line.width, measure(text, line.style)) }); remaining = 0; }
      }
      col.lines = kept; col.lineCount = kept.length; col.assignedLineCount = kept.length; col.remainingCapacity = col.capacity - kept.length;
    }
  }
  const visible = columns.reduce((n, c) => n + c.lineCount, 0);
  const capacity = columns.reduce((n, c) => n + c.capacity, 0), fill = capacity ? visible / capacity * 100 : 100;
  const area = Math.max(1, box.width * box.height), imageArea = image ? image.width * image.height : 0;
  const textArea = columns.reduce((n, c) => n + c.lines.reduce((s, l) => s + l.width * l.height, 0), 0);
  return { ...base, headline, subheadline: empty, byline, image, caption: null, kicker: null, strap: null, inlineSubheadline: null,
    subheadlineBackground: null, factBox: null, pullQuote: null, editorialFloatImage: null,
    swadeshPage6: { slotNumber, textBlocks: blocks, portraits },
    containerStyles: { ...base.containerStyles!, article: { ...base.containerStyles!.headline, containerBorderWidth: 0, containerBorderRadius: 0, containerBackgroundColor: "transparent" } },
    body: { ...base.body, x: 0, y: 0, width: box.width, height: box.height, text: bodyText, columns, lineCount: visible, wrappedLines: columns.flatMap(c => c.lines.map(l => l.text)), remainingLineCount: 0, overflow: false, dropCap: null },
    metrics: { ...base.metrics, headlineLines: headline.lineCount, headlineOriginal: plain(data.headline), headlineRenderedLines: headline.wrappedLines,
      bodyLines: visible, visibleLines: visible, hiddenLines: 0, overflow: false, bodyFillPercent: fill, bodyWhitespacePercent: 100 - fill,
      fillPercentage: fill, whitespacePercentage: 100 - fill, overflowPercentage: 0, fitStatus: fill > 90 ? "PERFECT" : fill > 75 ? "GOOD" : "NEEDS_FIT",
      storyDensityPercent: Math.min(100, (textArea + imageArea + headline.width * headline.height) / area * 100), imageCoveragePercent: imageArea / area * 100, textCoveragePercent: textArea / area * 100,
      columnCount: slot.columns, usedColumns: columns.filter(c => c.lineCount).length, unusedColumns: columns.filter(c => !c.lineCount).length, imageHeight: image?.height || 0, compositionPasses: 1 },
  };
}

