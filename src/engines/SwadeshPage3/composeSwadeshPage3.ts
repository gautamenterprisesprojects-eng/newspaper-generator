import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SWADESH_PAGE3_SLOTS, SWADESH_PAGE3_COLORS as C, mm, type MeasuredRect } from "./SwadeshPage3Geometry";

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

/** Six independent article packages, each with its own related inset copy. */
export function composeSwadeshPage3(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = SWADESH_PAGE3_SLOTS.find(s => s.number === slotNumber);
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, width: number, height: number): MeasuredRect => ({ x: mm(x - slot.x) * sx, y: mm(y - slot.y) * sy, width: mm(width) * sx, height: mm(height) * sy });
  const english = box.contentLanguage === "english";
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold", fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center" };
  const compactStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? bodyStyle.fontFamily : '"Cliff Noto Serif Devanagari ExtraCondensed", serif' };
  const copy = data.swadeshPage3;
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
    const measuredBodyTop: Record<string, number> = { quote: 277.36, baseRate: 492.79, index: 403.76 };
    const top = Math.max(heading ? measuredBodyTop[key] ?? y + headHeight + .7 : y + .5, key === "quote" && box.imageEnabled !== false ? 272.8 : y);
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
  const hasImage = box.imageEnabled !== false;
  const image: ArticleLayout["image"] = hasImage ? {
    ...r(slot.image.x, slot.image.y, slot.image.width, slot.image.height), fill: "transparent", strokeWidth: 0,
    crop: box.imageCrop, sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined,
  } : null;
  let byline = empty;
  let subheadline = empty;

  if (slotNumber === 1) {
    const top = hasImage ? 91.2 : 58.2;
    indentBullet(addBlock(copy?.callout || plain(data.subheadline), r(5, top, 36.46, 19), 13, 4, C.ink, "left"));
    byline = bylineAt(5, top + 20.4, 36.46);
    body(5, top + 28.5, 36.46, 154.8 - top - 28.5);
    body(46.12, hasImage ? 91.4 : 58.2, 37.27, hasImage ? 63.4 : 96.6);
    body(87.25, 59.5, 37.13, 95.3);
  }
  if (slotNumber === 2) {
    highlightReferenceWords(addBlock(copy?.eyebrow || plain(data.kicker.text), r(130, 38.3, 198, 6.35), 18, 1), /(भारतीय|‘वन्दे मातरम्’)/u);
    addBlock(copy?.callout || plain(data.subheadline), r(129.44, 107.24, 93.49, 6), 17, 1);
    byline = bylineAt(128.38, 115.49, 45.41);
    if (!hasImage) {
      body(128.38, 70, 45.41, 35.5);
      body(178.79, 70, 45.21, 35.5);
    }
    body(128.38, 123.6, 45.41, 31.4);
    body(178.79, 115.9, 45.21, 39.1);
    panel("national", 228.25, 70, 48.3, 57.8, 11.3);
    panel("staff", 280.25, 70.29, 49.75, 57.51, 11.3);
    panel("heritage", 228.25, 129.12, 101.75, 25.88, 5.65, 1);
  }
  if (slotNumber === 3) {
    const callout = copy?.callout || plain(data.subheadline);
    const numeral = /^(\d{1,3})\s+([^\n]+)\n([\s\S]+)$/u.exec(callout);
    if (numeral) {
      addBlock(numeral[1], r(7.32, 159.1, 14.95, 11.29), 32, 1, C.red);
      addBlock(numeral[2], r(22.5, 161.3, 39.5, 8), 18, 1);
      addBlock(numeral[3], r(6.5, 171.1, 55.43, 18.8), 18, 3);
    } else addBlock(callout, r(6.5, 160, 55.43, 29.5), 18, 5);
    subheadline = addBlock(plain(data.subheadline), r(5, 193.1, 201.63, 6.35), 18, 1);
    highlightReferenceWords(subheadline, /(नगर निगम)/u);
    byline = bylineAt(5, 200.69, 36.33);
    body(5, 208.8, 36.33, 19.7);
    body(5, 228.5, 16.3, 21.9);
    body(5, 250.4, 36.33, 39.36);
    if (!hasImage) {
      body(46.33, 201.15, 36.32, 71.1);
      body(87.25, 201.15, 36.33, 66.7);
      body(129.17, 201.15, 36.33, 66.7);
    }
    body(46.33, 273.71, 36.32, 16.05, hasImage ? "caption" : "main");
    panel("quote", 87.25, 269.7, 78.25, 20.06, 5.65, 1);
    panel("site", 169.5, 201, 37.13, 88.7, 16.93, 3);
    addBlock(copy?.panels.rules?.heading || "", r(7, 292.28, 197.63, 6.35), 18, 1, C.paper);
    for (let i = 0; i < 3; i++) body(6 + i * 67.7, 303.1, 63.7, 32.8, "rules", true);
  }
  if (slotNumber === 4) {
    const top = hasImage ? 246.1 : 184;
    indentBullet(addBlock(copy?.callout || plain(data.subheadline), r(210.62, top, 36.46, 22.5), 15, 4, C.ink, "left"));
    byline = bylineAt(210.62, top + 23.3, 36.46);
    body(210.62, top + 31.3, 36.46, 337.39 - top - 31.3);
    body(251.75, top, 36.13, 297.5 - top);
    const speaker = copy?.panels.speaker?.heading || "";
    body(292.88, top, 37.12, 28.5);
    panel("speaker", 292.88, top + 29.3, 37.12, 297.5 - top - 29.3, speaker ? 11.3 : 0);
    panel("fireworks", 254.75, 299.96, 72.25, 36.28, 11.3);
  }
  if (slotNumber === 5) {
    addBlock(copy?.callout || plain(data.subheadline), r(5.5, 366.7, 23.1, 38.3), 18, 6);
    byline = bylineAt(5, 407.6, 36.62);
    body(5, 416.62, 36.62, 96.38);
    if (!hasImage) body(30.5, 366, 52.75, 40.3);
    body(46.33, 407.9, 36.92, 17.1);
    panel("technology", 46.33, 425.5, 36.92, 87.5, 23.6, 4, 16);
  }
  if (slotNumber === 6) {
    addBlock(copy?.eyebrow || plain(data.kicker.text), r(160.85, 344.29, 162, 5.65), 15.59, 1);
    addBlock(copy?.callout || plain(data.subheadline), r(88.5, 353.24, 32, 31.04), 22, 4);
    byline = bylineAt(87.25, 387.31, 41.72);
    body(87.25, 395.42, 41.72, 77.1);
    panel("baseRate", 87.25, 473.67, 41.72, 39.33, 16.58, 3, 15);
    if (!hasImage) for (let i = 0; i < 3; i++) body(134.69 + i * 46.7, 386.43, 41.58, 52.5);
    body(133.97, 440.05, 41.73, 35.65);
    panel("appeal", 133.97, 476.4, 41.73, 36.6, 15.86, 3);
    panel("returnPass", 185.16, 440.99, 79.19, 26.4, 5.65, 1);
    panel("exemptions", 185.16, 467.7, 79.19, 30.43, 5.65, 1);
    body(180.7, 500.9, 41.72, 12.1);
    body(227.42, 500.9, 41.72, 12.1);
    panel("index", 278.55, 390.58, 45.67, 45.71, 11.32);
    panel("localPass", 278.55, 438.68, 45.67, 69.26, 11.32);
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
    swadeshPage3: { slotNumber, textBlocks: blocks.filter(b => b !== subheadline) },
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
