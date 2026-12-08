import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SWADESH_PAGE5_SLOTS, SWADESH_PAGE5_COLORS as C, mm, type MeasuredRect } from "./SwadeshPage5Geometry";

type Box = ArticleBoxModel & Partial<StoryImageSettings> & Partial<StoryTypographySettings> & { contentLanguage?: "hindi" | "english" };
type Region = MeasuredRect & { group: string; style: ArticleTextStyle };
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
function textBlock(text: string, rect: MeasuredRect, style: ArticleTextStyle, maxLines: number, measuredAdvance?: number): ArticleLayoutTextBlock {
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
    return { x: rect.x + (style.align === "center" ? (rect.width - renderedWidth) / 2 : 0), y: rect.y + i * advance,
      width: rect.width, height: lineHeight, text, measuredWidth: natural, renderedWidth, scaleX, style: { ...style, align: "left" } };
  });
  return { ...rect, frameBounds: { ...rect }, referenceLineBudget: maxLines, referenceLineAdvance: advance, text, wrappedLines: lines, lineBoxes, lineCount: lines.length, height: lines.length ? (lines.length - 1) * advance + lineHeight : 0, style, overflow: false };
}

function highlightReferenceWords(block: ArticleLayoutTextBlock, expression: RegExp) {
  for (const line of block.lineBoxes) {
    const parts = line.text.split(expression).filter(Boolean);
    let x = line.x;
    line.segments = parts.map(text => {
      expression.lastIndex = 0;
      const style = { ...line.style, ...(expression.test(text) ? { fill: C.red } : {}) };
      const natural = measure(text, style), scaleX = line.scaleX ?? 1;
      const segment = { x, y: line.y, width: natural * scaleX, height: line.height, text, style, measuredWidth: natural, scaleX };
      x += natural * scaleX;
      return segment;
    });
  }
}

/** Page 5 uses independently editable news, including three notice replacements. */
export function composeSwadeshPage5(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = SWADESH_PAGE5_SLOTS.find(s => s.number === slotNumber);
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, width: number, height: number): MeasuredRect => ({ x: mm(x - slot.x) * sx, y: mm(y - slot.y) * sy, width: mm(width) * sx, height: mm(height) * sy });
  const english = box.contentLanguage === "english";
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold", fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center" };
  const compactStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? bodyStyle.fontFamily : '"Cliff Noto Serif Devanagari ExtraCondensed", serif' };
  const copy = data.swadeshPage5;
  const blocks: ArticleLayoutTextBlock[] = [];
  const regions: Region[] = [];
  const empty = textBlock("", { x: 0, y: 0, width: 0, height: 0 }, bodyStyle, 1);
  const headline = textBlock(richTextToPlainText(data.headline).trim(), r(slot.headline.x, slot.headline.y, slot.headline.width, slot.headline.height), headingStyle, slot.headlineLines, slot.headlineAdvancePt * sy);
  const addBlock = (text: string, rect: MeasuredRect, fontSize: number, maxLines: number, fill: string = C.ink, align: ArticleTextStyle["align"] = "center") => {
    const block = textBlock(text, rect, { ...headingStyle, fontSize: fontSize * sx, fill, align }, maxLines);
    if (block.lineCount) blocks.push(block);
    return block;
  };
  const body = (x: number, y: number, width: number, height: number, group = "main", compact = false) => {
    if (height > 0) regions.push({ ...r(x, y, width, height), group, style: compact ? compactStyle : bodyStyle });
  };
  const panel = (key: string, x: number, y: number, width: number, height: number, headHeight: number, maxLines = 2, fontSize = 16, padding = 0) => {
    const heading = copy?.panels[key]?.heading || "";
    if (heading) addBlock(heading, r(x + padding, y, width - padding * 2, headHeight), fontSize, maxLines);
    const top = heading ? y + headHeight + .7 : y + .5;
    body(x + padding, top, width - padding * 2, y + height - top, key, true);
  };
  const bylineAt = (x: number, y: number, width: number) => {
    const line = [data.author, data.location].filter(Boolean).join(", ");
    return textBlock(line, r(x, y, width, 4.3), { ...compactStyle, fontSize: 10.72 * sx, fontStyle: "bold", align: "center" }, 1);
  };
  const indentBullet = (block: ArticleLayoutTextBlock) => {
    const line = block.lineBoxes[0];
    if (!line) return;
    const inset = mm(2.5) * sx;
    line.x += inset; line.scaleX = Math.min(line.scaleX ?? 1, (block.width - inset) / Math.max(1, line.measuredWidth ?? 1));
    line.renderedWidth = (line.measuredWidth ?? 0) * line.scaleX;
  };
  const hasImage = box.imageEnabled !== false && Boolean(slot.image);
  const image: ArticleLayout["image"] = hasImage && slot.image ? {
    ...r(slot.image.x, slot.image.y, slot.image.width, slot.image.height), fill: "transparent", strokeWidth: 0,
    crop: box.imageCrop, sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined,
  } : null;
  let byline = empty;
  let subheadline = empty;

  if (slotNumber === 1) {
    addBlock(copy?.eyebrow || plain(data.kicker.text), r(104.54, 33.78, 125.92, 6.7), 19, 1);
    byline = bylineAt(5, 58.5, 40.41);
    body(5, 66.81, 40.41, 57.19);
    body(50.41, 58.49, 40.41, 65.51);
    panel("heavy", 97.5, 57.64, 26.87, 66.36, 12.7, 2, 18);
    addBlock(copy?.panels.diversion?.heading || "", r(149.35, 58.49, 121.3, 7.06), 20, 1, C.paper);
    body(129.79, 67.4, 35.67, 35, "diversion", true);
    body(129.79, 104.5, 35.67, 18.57, "diversion", true);
    body(170.46, 67.4, 35.67, 6.5, "diversion", true);
    body(170.46, 76.3, 35.67, 16.9, "diversion", true);
    body(170.46, 95.4, 35.67, 27.67, "diversion", true);
    for (let i = 2; i < 4; i++) body(129.79 + i * 40.67, 67.4, 35.67, 55.67, "diversion", true);
    panel("march", 292.87, 59.18, 37.24, 64.82, 11.29, 2, 16);
  }
  if (slotNumber === 2) {
    addBlock(copy?.callout || plain(data.subheadline), r(5, 126.74, 46.16, 32.72), 26, 4);
    byline = bylineAt(5, hasImage ? 221.3 : 160.5, 36.46);
    body(5, hasImage ? 229 : 168.2, 36.46, hasImage ? 47.8 : 108.6);
    body(46.12, hasImage ? 221.3 : 160.5, 37.13, hasImage ? 55.5 : 116.3);
    panel("footage", 88.32, 160.83, 34.98, 65.53, 11.29, 2, 16);
    body(87.25, 229, 37.12, 47.8);
  }
  if (slotNumber === 3) {
    addBlock(copy?.eyebrow || plain(data.kicker.text), r(141.34, 159.5, 73.69, 5.64), 16, 1);
    const top = hasImage ? 220.2 : 187.5;
    body(128.38, top, 47.48, 274.67 - top);
    body(180.86, top, 47.49, 274.67 - top);
  }
  if (slotNumber === 4) {
    byline = bylineAt(234.24, 147.9, 45.38);
    if (copy?.panels.scuffle?.heading) {
      body(234.24, 155.74, 45.38, 8.6);
      body(234.24, 165.81, 34.8, 28.36);
      body(234.24, 195.21, 45.38, 21.19);
      body(284.62, 148.7, 45.49, 16.4);
      body(296.1, 165.81, 34.01, 28.36);
      body(284.62, 195.21, 45.49, 21.19);
      addBlock(copy.panels.scuffle.heading, r(270.65, 165.81, 24.56, 28.36), 14, 5);
    } else {
      body(234.24, 155.74, 45.38, 60.66);
      body(284.62, 148.7, 45.49, 67.7);
    }
  }
  if (slotNumber === 5) body(234.24, 231.5, 51.36, 41.28, "main", true);
  if (slotNumber === 6) body(289.17, 235.5, 39.44, 35.78, "main", true);
  if (slotNumber === 7) {
    addBlock(copy?.eyebrow || plain(data.kicker.text), r(12.7, 281.25, 62.85, 6.7), 19, 1);
    byline = bylineAt(5, hasImage ? 350.3 : 310.5, 36.62);
    const top = hasImage ? 358 : 318.2;
    body(5, top, 36.62, 392.64 - top);
    body(46.62, hasImage ? 350.3 : 310.5, 36.63, hasImage ? 42.34 : 82.14);
    panel("unions", 87.25, 280.63, 37.12, 112.01, 16.93, 3, 15.18);
  }
  if (slotNumber === 8) {
    addBlock(copy?.eyebrow || plain(data.kicker.text), r(129.03, 280.81, 74.93, 6.35), 18, 1);
    byline = bylineAt(128.38, 309.65, 35.61);
    body(128.38, 318, 35.61, 74.46);
    body(169, 309.38, 35.61, 83.08);
  }
  if (slotNumber === 9 || slotNumber === 11) {
    if (slotNumber === 11) addBlock(copy?.eyebrow || plain(data.kicker.text), r(209.33, 391.26, 118.28, 9.5), 18, 1, C.paper);
    const top = slot.headline.y + slot.headline.height + 2;
    byline = bylineAt(slot.x + 2, top, (slot.width - 12) / 3);
    const width = (slot.width - 12) / 3;
    for (let i = 0; i < 3; i++) {
      const start = i === 0 ? top + 7 : top;
      body(slot.x + 2 + i * (width + 4), start, width, slot.y + slot.height - 2 - start);
    }
  }
  if (slotNumber === 10) {
    addBlock(copy?.callout || plain(data.subheadline), r(5.5, 395, 47.9, 23.99), 22, 3);
    byline = bylineAt(5, 419.75, 35.92);
    body(5, 427.3, 35.92, 85.7);
    if (!hasImage) {
      body(46.12, 419.88, 36.62, 55.49);
      body(87.25, 419.88, 37.12, 55.49);
    }
    body(46.12, 477.5, 36.62, 35.5);
    panel("operation", 87.25, 481.5, 37.12, 31.5, 16.93, 3, 15.43);
    body(128.38, 419.9, 35.32, 93.1);
    body(168.7, 419.9, 35.91, 34.8);
    panel("action", 168.7, 456.45, 35.91, 56.55, 11.29, 2, 14.04);
  }

  const bodyText = plain(data.body);
  const mainWords = bodyText.split(/\s+/u).filter(Boolean);
  const cursors = new Map<string, number>();
  const columns: ArticleLayoutBodyColumn[] = regions.map((rect, index) => {
    const explicit = rect.group !== "main" ? copy?.panels[rect.group]?.body : undefined;
    const group = explicit !== undefined ? rect.group : "main";
    const words = explicit !== undefined ? explicit.trim().split(/\s+/u).filter(Boolean) : mainWords;
    let cursor = cursors.get(group) || 0;
    const advance = rect.style.fontSize * rect.style.lineHeight;
    const capacity = Math.max(0, Math.floor((rect.height - rect.style.fontSize + .01) / advance) + 1);
    const lines: ArticleLayoutTextLine[] = [];
    for (let row = 0; row < capacity && cursor < words.length; row++) {
      const first = cursor;
      let text = words[cursor++];
      while (cursor < words.length && measure(`${text} ${words[cursor]}`, rect.style) <= rect.width) text += ` ${words[cursor++]}`;
      const natural = measure(text, rect.style), justify = cursor < words.length && !/[।.!?][”’"']?$/u.test(text);
      const line: ArticleLayoutTextLine = { x: rect.x, y: rect.y + row * advance, width: rect.width, height: rect.style.fontSize,
        text, style: rect.style, measuredWidth: natural, renderedWidth: justify ? rect.width : Math.min(natural, rect.width), scaleX: Math.min(1, rect.width / Math.max(1, natural)), justify };
      if (justify && cursor - first > 1) {
        const ws = words.slice(first, cursor), widths = ws.map(w => measure(w, rect.style));
        const gap = Math.max(0, (rect.width - widths.reduce((a, b) => a + b, 0)) / (ws.length - 1));
        let x = rect.x;
        line.segments = ws.map((text, i) => {
          const part = { x, y: line.y, width: widths[i], height: rect.style.fontSize, text, measuredWidth: widths[i], style: { ...rect.style, ...(text === "■" ? { fill: C.red } : {}) }, constrainWidth: true };
          x += widths[i] + gap;
          return part;
        });
      }
      lines.push(line);
    }
    cursors.set(group, cursor);
    return { ...rect, id: `swadesh-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
      remainingCapacity: capacity - lines.length, lines, lineCount: lines.length, overflow: false };
  });
  // Finish each continuous source stream at an authentic sentence boundary.
  // No repetition, added punctuation, invented copy, or modification of source data.
  for (const group of new Set(regions.map(r => copy?.panels[r.group]?.body !== undefined ? r.group : "main"))) {
    const source = group === "main" ? bodyText : (copy?.panels[group]?.body || "").replace(/\s+/gu, " ").trim();
    const groupColumns = columns.filter((_, i) => (copy?.panels[regions[i].group]?.body !== undefined ? regions[i].group : "main") === group);
    const visible = groupColumns.flatMap(c => c.lines.map(l => l.text)).join(" ");
    if (!visible || visible.length >= source.length) continue;
    const end = findPreviousSentenceBoundary(source, visible.length - 1, { language: english ? "english" : "hindi" });
    if (end < 0) continue;
    let remaining = end + 1;
    for (const column of groupColumns) {
      const kept: ArticleLayoutTextLine[] = [];
      for (const line of column.lines) {
        if (remaining <= 0) break;
        if (remaining >= line.text.length) { kept.push(line); remaining -= line.text.length + 1; }
        else {
          const text = line.text.slice(0, remaining).trim();
          if (text) kept.push({ ...line, text, segments: undefined, justify: false, measuredWidth: measure(text, line.style), renderedWidth: Math.min(line.width, measure(text, line.style)) });
          remaining = 0;
        }
      }
      column.lines = kept; column.lineCount = kept.length; column.assignedLineCount = kept.length; column.remainingCapacity = column.capacity - kept.length;
    }
  }
  const visible = columns.reduce((n, c) => n + c.lineCount, 0), capacity = columns.reduce((n, c) => n + c.capacity, 0);
  const fill = capacity ? visible / capacity * 100 : 100;
  const area = Math.max(1, box.width * box.height), imageArea = image ? image.width * image.height : 0;
  const textArea = columns.reduce((sum, col) => sum + col.lines.reduce((n, line) => n + line.width * line.height, 0), 0);
  return { ...base, headline, subheadline, strap: null, kicker: null, byline, image, caption: null,
    factBox: null, pullQuote: null, editorialFloatImage: null, subheadlineBackground: null, inlineSubheadline: null,
    swadeshPage5: { slotNumber, textBlocks: blocks.filter(b => b !== subheadline) },
    containerStyles: { ...base.containerStyles!, article: { ...base.containerStyles!.headline, containerBorderWidth: 0, containerBorderRadius: 0, containerBackgroundColor: "transparent" } },
    body: { ...base.body, x: 0, y: 0, width: box.width, height: box.height, text: bodyText, columns, lineCount: visible,
      wrappedLines: columns.flatMap(c => c.lines.map(l => l.text)), remainingLineCount: 0, overflow: false, dropCap: null },
    metrics: { ...base.metrics, headlineLines: headline.lineCount, headlineOriginal: plain(data.headline), headlineRenderedLines: headline.wrappedLines,
      bodyLines: visible, visibleLines: visible, hiddenLines: 0, overflow: false, bodyFillPercent: fill, bodyWhitespacePercent: 100 - fill,
      fillPercentage: fill, whitespacePercentage: 100 - fill, overflowPercentage: 0, fitStatus: fill > 90 ? "PERFECT" : fill > 75 ? "GOOD" : "NEEDS_FIT",
      storyDensityPercent: Math.min(100, (textArea + imageArea + headline.width * headline.height) / area * 100),
      imageCoveragePercent: imageArea / area * 100, textCoveragePercent: textArea / area * 100,
      columnCount: slot.columns, usedColumns: columns.filter(c => c.lineCount).length, unusedColumns: columns.filter(c => !c.lineCount).length,
      imageHeight: image?.height || 0, compositionPasses: 1 },
  };
}
