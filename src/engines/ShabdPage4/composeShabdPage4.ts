import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SHABD_PAGE4_SLOTS, SHABD_PAGE4_BODY_TYPE, SHABD_PAGE4_COLORS as C, type ShabdRect } from "./ShabdPage4Geometry";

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

export function composeShabdPage4(box: Box, data: ArticleData, base: ArticleLayout, number: number): ArticleLayout {
  const slot = SHABD_PAGE4_SLOTS.find(slot => slot.number === number);
  if (!slot) return base;
  const sx = box.width / slot.width, sy = box.height / slot.height;
  const r = (x: number, y: number, width: number, height: number): ShabdRect => ({ x: (x - slot.x) * sx, y: (y - slot.y) * sy, width: width * sx, height: height * sy });
  const english = box.contentLanguage === "english";
  const bodyType = SHABD_PAGE4_BODY_TYPE[number - 1];
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari", serif',
    fontSize: (box.bodyFontSize || bodyType.size) * sx, lineHeight: box.bodyLineHeight || bodyType.advance / bodyType.size, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: number === 1 ? "bold italic" : "bold",
    fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center",
    fill: C.ink };
  const hasImage = Boolean(slot.image) && box.imageEnabled !== false;
  const headlineRect = slot.headline;
  const headline = block(richTextToPlainText(data.headline).trim(), r(headlineRect.x, headlineRect.y, headlineRect.width, headlineRect.height), headingStyle, slot.headlineLines);
  const empty = block("", r(slot.x, slot.y, 0, 0), bodyStyle, 1);
  const subheadline = empty;
  const regions: ShabdRect[] = [];
  const body = (x: number, y: number, width: number, height: number) => { if (height > 0) regions.push(r(x, y, width, height)); };
  const textBlocks: ArticleLayoutTextBlock[] = [];
  const author = (x: number, y: number, width: number, size: number) => {
    textBlocks.push(block(data.author || "", r(x, y, width, 10), { ...headingStyle, fontSize: size * sx, fontStyle: "bold" }, 1));
  };
  if (number === 1) {
    body(25.918, 151.30, 137.36, 195.5);
    body(175.035, 151.30, 137.34, 195.5);
    for (const x of [324.153, 473.270]) body(x, hasImage ? 304 : 151.30, 137.35, hasImage ? 42.8 : 195.5);
    body(622.387, 151.31, 137.39, 195.49);
    body(771.505, 151.315, 137.38, 195.49);
  }
  if (number === 2) {
    author(16.279, 416, 117.69, 12.431);
    body(16.279, data.author ? 430 : 416.4, 117.69, data.author ? 446.7 : 460.3);
    body(145.732, 416.4, 117.69, 460.3);
    for (const x of [275.186, 404.639]) body(x, hasImage ? 558 : 416.4, 117.68, hasImage ? 318.7 : 460.3);
    body(534.092, 416.425, 117.68, 460.29);
  }
  if (number === 3) {
    author(664.622, 439, 121.919, 12.622);
    body(664.622, data.author ? 454 : 438.27, 121.919, data.author ? 607.04 : 622.77);
    body(798.19, hasImage ? 555 : 438.27, 121.78, hasImage ? 506.05 : 622.78);
  }
  if (number === 4) {
    for (const x of [26.256, 182.795, 339.334, 495.873]) body(x, 923.14, 144.77, 126.37);
  }
  const image: ArticleLayout["image"] = hasImage ? { ...r(slot.image!.x, slot.image!.y, slot.image!.width, slot.image!.height),
    fill: "transparent", strokeWidth: 0, crop: box.imageCrop,
    sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined } : null;

  const raw = plain(data.body);
  const dateline = [data.location, ...([2, 3].includes(number) ? [] : [data.author])].filter(Boolean).join(" | ");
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
    return { ...rect, style: bodyStyle, id: `shabd-page4-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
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
    shabdPage4: { slotNumber: number, hasSubheadline: false, textBlocks },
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
