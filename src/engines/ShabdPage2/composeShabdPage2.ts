import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SHABD_PAGE2_SLOTS, SHABD_PAGE2_COLORS as C, type ShabdRect } from "./ShabdPage2Geometry";

type Box = ArticleBoxModel & Partial<StoryImageSettings> & Partial<StoryTypographySettings> & { contentLanguage?: "hindi" | "english" };
const plain = (value: ArticleData["body"]) => richTextToPlainText(value).replace(/\s+/gu, " ").trim();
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
/** Text stays editable. Fixed reference line budgets use horizontal fitting;
 * body text flows only through that article's measured regions. */
function block(text: string, rect: ShabdRect, style: ArticleTextStyle, maxLines: number): ArticleLayoutTextBlock {
  const wrappingText = text.split(/\n/u).filter(line => line.trim()).length > maxLines ? text.replace(/\s+/gu, " ") : text;
  let probe = { ...style, fontSize: style.fontSize * .78 };
  let lines = text ? wrap(wrappingText, rect.width, probe) : [];
  for (let i = 0; lines.length > maxLines && i < 120; i++) {
    probe = { ...probe, fontSize: probe.fontSize * .97 };
    lines = wrap(wrappingText, rect.width, probe);
  }
  const advance = rect.height / Math.max(1, maxLines);
  const lineBoxes: ArticleLayoutTextLine[] = lines.map((text, index) => {
    const natural = measure(text, style), scaleX = Math.min(1, rect.width / Math.max(1, natural));
    const renderedWidth = natural * scaleX;
    return { x: rect.x + (style.align === "center" ? (rect.width - renderedWidth) / 2 : 0),
      y: rect.y + index * advance, width: rect.width, height: advance,
      text, style: { ...style, align: "left" }, measuredWidth: natural, renderedWidth, scaleX };
  });
  return { ...rect, frameBounds: { ...rect }, referenceLineBudget: maxLines, referenceLineAdvance: advance, text, style, lineCount: lines.length, wrappedLines: lines, lineBoxes,
    height: lines.length * advance, overflow: false };
}

export function composeShabdPage2(box: Box, data: ArticleData, base: ArticleLayout, number: number): ArticleLayout {
  const slot = SHABD_PAGE2_SLOTS.find(slot => slot.number === number);
  if (!slot) return base;
  const sx = box.width / slot.width, sy = box.height / slot.height;
  const r = (x: number, y: number, width: number, height: number): ShabdRect => ({ x: (x - slot.x) * sx, y: (y - slot.y) * sy, width: width * sx, height: height * sy });
  const english = box.contentLanguage === "english";
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari ExtraCondensed", serif',
    fontSize: (box.bodyFontSize || 11.48) * sx, lineHeight: box.bodyLineHeight || 11.93 / 11.48, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold",
    fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center" };
  const hasImage = Boolean(slot.image) && box.imageEnabled !== false;
  const headlineRect = slot.imageFirst && !hasImage ? { ...slot.headline, y: 91 } : slot.headline;
  const headline = block(richTextToPlainText(data.headline).trim(), r(headlineRect.x, headlineRect.y, headlineRect.width, headlineRect.height), headingStyle, slot.headlineLines);
  const empty = block("", r(slot.x, slot.y, 0, 0), bodyStyle, 1);
  let subheadline = empty;
  const subtext = plain(data.subheadline);
  const regions: ShabdRect[] = [];
  const body = (x: number, y: number, width: number, height: number) => { if (height > 0) regions.push(r(x, y, width, height)); };
  const sub = (x: number, y: number, width: number, height: number, size: number, lines: number, align: ArticleTextStyle["align"] = "center") => {
    subheadline = block(subtext, r(x, y, width, height), { ...headingStyle, fontSize: size * sx, align }, lines);
  };
  if (number === 1) {
    sub(20.29, 135.5, 552.51, 17.96, 17.96, 1);
    body(18.29, 159.31, 101.8, 304.96);
    for (const x of [131.97, 245.66, 359.34]) body(x, hasImage ? 371.24 : 159.31, 101.8, hasImage ? 93.04 : 304.97);
    body(473.03, 159.31, 101.79, 304.86);
  }
  if (number === 2) {
    const top = hasImage ? 370.65 : 153.15;
    body(602.94, top, 144.67, 628.57 - top); body(759.46, top, 144.64, 628.57 - top);
  }
  if (number === 3) {
    sub(28.12, 504, 257.2, 18.5, 15.97, 1);
    body(18.29, subtext ? 528.22 : 506.45, 276.96, subtext ? 117.09 : 138.86);
    if (!hasImage) body(299.53, 506.45, 276.84, 138.66);
  }
  if (number === 4) body(18.29, hasImage ? 840.64 : 699, 214.37, hasImage ? 220.5 : 362.14);
  if (number === 5) {
    body(246.45, 755.8, 101.87, 281.39);
    for (const x of [360.2, 473.95, 587.7, 701.45]) body(x, hasImage ? 968.38 : 755.8, 101.84, hasImage ? 69.96 : 282.54);
    body(815.2, 755.81, 101.89, 281.38);
  }
  if (number === 6) {
    sub(20.41, 1086.19, 210.06, 31.81, 15.97, 2);
    body(18.29, subtext ? 1126.26 : 1090, 214.33, subtext ? 348.57 : 384.83);
  }
  if (number === 7) {
    sub(260.52, 1113.18, 76.91, 102.87, 15.97, 6, "left");
    body(246.45, subtext ? 1224.55 : 1113.18, 101.2, subtext ? 252.16 : 363.53);
    body(359.54, 1113.18, 101.2, 363.53);
  }
  if (number === 8) {
    body(474.61, 1088.68, 101.7, 269.46);
    for (const x of [588.2, 701.78]) body(x, hasImage ? 1216.46 : 1088.68, 101.69, hasImage ? 141.68 : 269.46);
    body(815.37, 1088.49, 101.7, 269.65);
  }
  if (number === 9) body(474.61, 1390.5, 442.46, 82.52);
  const image: ArticleLayout["image"] = hasImage ? { ...r(slot.image!.x, slot.image!.y, slot.image!.width, slot.image!.height),
    fill: "transparent", strokeWidth: 0, crop: box.imageCrop,
    sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined } : null;

  const raw = plain(data.body);
  const dateline = [data.location, data.author].filter(Boolean).join(" | ");
  const bodyText = dateline && !raw.startsWith(dateline) ? `${dateline} ${raw}` : raw;
  const words = bodyText.split(/\s+/u).filter(Boolean);
  let cursor = 0;
  const columns: ArticleLayoutBodyColumn[] = regions.map((rect, index) => {
    const advance = bodyStyle.fontSize * bodyStyle.lineHeight;
    const capacity = Math.max(0, Math.floor((rect.height - bodyStyle.fontSize + .01) / advance) + 1);
    const lines: ArticleLayoutTextLine[] = [];
    for (let row = 0; row < capacity && cursor < words.length; row++) {
      const first = cursor;
      let text = words[cursor++];
      while (cursor < words.length && measure(`${text} ${words[cursor]}`, bodyStyle) <= rect.width) text += ` ${words[cursor++]}`;
      const natural = measure(text, bodyStyle), justify = cursor < words.length && !/[।.!?][”’"']?$/u.test(text);
      const line: ArticleLayoutTextLine = { x: rect.x, y: rect.y + row * advance, width: rect.width, height: bodyStyle.fontSize,
        text, style: bodyStyle, measuredWidth: natural, renderedWidth: justify ? rect.width : Math.min(rect.width, natural),
        scaleX: Math.min(1, rect.width / Math.max(1, natural)), justify };
      if (justify && cursor - first > 1) {
        const ws = words.slice(first, cursor), widths = ws.map(word => measure(word, bodyStyle));
        const gap = Math.max(0, (rect.width - widths.reduce((a, b) => a + b, 0)) / (ws.length - 1));
        let x = rect.x;
        line.segments = ws.map((text, i) => {
          const segment = { x, y: line.y, width: widths[i], height: line.height, text, measuredWidth: widths[i], style: bodyStyle, constrainWidth: true };
          x += widths[i] + gap; return segment;
        });
      }
      lines.push(line);
    }
    return { ...rect, style: bodyStyle, id: `shabd-page2-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
      remainingCapacity: capacity - lines.length, lines, lineCount: lines.length, overflow: false };
  });
  // Finish the continuous article at a real source sentence; never invent or repeat copy.
  const visibleText = columns.flatMap(column => column.lines.map(line => line.text)).join(" ");
  if (visibleText && visibleText.length < bodyText.length) {
    const end = findPreviousSentenceBoundary(bodyText, visibleText.length - 1, { language: english ? "english" : "hindi" });
    if (end >= 0) {
      let remaining = end + 1;
      for (const column of columns) {
        const kept: ArticleLayoutTextLine[] = [];
        for (const line of column.lines) {
          if (remaining <= 0) break;
          if (remaining >= line.text.length) { kept.push(line); remaining -= line.text.length + 1; }
          else {
            const text = line.text.slice(0, remaining).trim();
            if (text) kept.push({ ...line, text, segments: undefined, justify: false,
              measuredWidth: measure(text, line.style), renderedWidth: Math.min(line.width, measure(text, line.style)) });
            remaining = 0;
          }
        }
        column.lines = kept; column.lineCount = kept.length; column.assignedLineCount = kept.length; column.remainingCapacity = column.capacity - kept.length;
      }
    }
  }
  const visible = columns.reduce((sum, c) => sum + c.lineCount, 0), capacity = columns.reduce((sum, c) => sum + c.capacity, 0);
  const fill = capacity ? 100 * visible / capacity : 100;
  return { ...base, headline, subheadline, strap: null, kicker: null, byline: empty, image, caption: null,
    bylinePortrait: null, factBox: null, pullQuote: null, editorialFloatImage: null, subheadlineBackground: null, inlineSubheadline: null,
    decorativeDividers: undefined, paragraphBounds: [], debugTextRegions: [],
    shabdPage2: { slotNumber: number, hasSubheadline: Boolean(subtext && [1, 7].includes(number)) },
    containerStyles: { ...base.containerStyles!, article: { ...base.containerStyles!.headline,
      containerBorderWidth: 0, containerBorderRadius: 0, containerBackgroundColor: "transparent" } },
    body: { ...base.body, x: 0, y: 0, width: box.width, height: box.height, text: bodyText, columns,
      lineCount: visible, wrappedLines: columns.flatMap(column => column.lines.map(line => line.text)), remainingLineCount: 0, overflow: false, dropCap: null },
    metrics: { ...base.metrics, headlineLines: headline.lineCount, headlineOriginal: plain(data.headline), headlineRenderedLines: headline.wrappedLines,
      bodyLines: visible, visibleLines: visible, hiddenLines: 0, overflow: false, bodyFillPercent: fill, bodyWhitespacePercent: 100 - fill,
      fillPercentage: fill, whitespacePercentage: 100 - fill, overflowPercentage: 0, fitStatus: fill >= 90 ? "PERFECT" : fill >= 75 ? "GOOD" : "NEEDS_FIT",
      columnCount: slot.columns, usedColumns: columns.filter(column => column.lineCount).length,
      unusedColumns: columns.filter(column => !column.lineCount).length, imageHeight: image?.height || 0,
      imageCoveragePercent: image ? image.width * image.height / (box.width * box.height) * 100 : 0, compositionPasses: 1 },
  };
}
