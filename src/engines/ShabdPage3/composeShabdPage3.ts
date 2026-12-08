import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SHABD_PAGE3_SLOTS, SHABD_PAGE3_BODY_TYPE, SHABD_PAGE3_COLORS as C, type ShabdRect } from "./ShabdPage3Geometry";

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

export function composeShabdPage3(box: Box, data: ArticleData, base: ArticleLayout, number: number): ArticleLayout {
  const slot = SHABD_PAGE3_SLOTS.find(slot => slot.number === number);
  if (!slot) return base;
  const sx = box.width / slot.width, sy = box.height / slot.height;
  const r = (x: number, y: number, width: number, height: number): ShabdRect => ({ x: (x - slot.x) * sx, y: (y - slot.y) * sy, width: width * sx, height: height * sy });
  const english = box.contentLanguage === "english";
  const bodyType = SHABD_PAGE3_BODY_TYPE[number - 1];
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari ExtraCondensed", serif',
    fontSize: (box.bodyFontSize || bodyType.size) * sx, lineHeight: box.bodyLineHeight || bodyType.advance / bodyType.size, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold",
    fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center",
    fill: [5, 7].includes(number) ? C.grey : number === 8 ? C.darkGrey : C.ink };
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
  const textBlocks: ArticleLayoutTextBlock[] = [];
  if (number === 1) {
    // The first reference headline line changes from red to black. Keep the
    // live headline intact and colour a measured prefix of its first line.
    const line = headline.lineBoxes[0];
    if (line) {
      const words = line.text.split(/\s+/u), split = Math.max(1, Math.round(words.length * .77));
      const prefix = words.slice(0, split).join(" ") + (split < words.length ? " " : "");
      const suffix = words.slice(split).join(" "), scale = line.scaleX ?? 1;
      const firstWidth = measure(prefix, line.style);
      line.segments = [
        { x: line.x, y: line.y, width: firstWidth * scale, height: line.height, text: prefix, style: { ...line.style, fill: C.red }, scaleX: scale },
        { x: line.x + firstWidth * scale, y: line.y, width: measure(suffix, line.style) * scale, height: line.height, text: suffix, style: line.style, scaleX: scale },
      ];
    }
    for (const x of [20.79, 204.29]) body(x, hasImage ? 480 : 212.28, 171.61, (hasImage ? 559.14 - 480 : 559.14 - 212.28));
    body(387.79, 212.28, 171.6, 346.86);
  }
  if (number === 2) {
    sub(574, 143, 342, 15, 17.68, 1);
    for (const x of [571.94, 691.47, 811]) body(x, hasImage ? 374 : 163, 107.64, (hasImage ? 558 - 374 : 558 - 163));
  }
  if (number === 3) body(24.76, hasImage ? 800 : 647, 206.1, (hasImage ? 1091 - 800 : 1091 - 647));
  if (number === 4) {
    body(248.72, 676.8, 101.42, 307.36);
    for (const x of [362.03, 475.34]) body(x, hasImage ? 834 : 676.8, 101.4, (hasImage ? 984.16 - 834 : 984.16 - 676.8));
  }
  if (number === 5) {
    sub(593, 673, 323, 14.9, 17.68, 1);
    body(590.62, 695, 101.4, 286.76);
    for (const x of [703.93, 817.23]) {
      if (hasImage) { body(x, 695, 101.4, 22); body(x, 894, 101.4, 87.76); }
      else body(x, 695, 101.4, 286.76);
    }
  }
  if (number === 6) body(24.76, hasImage ? 1301 : 1139, 206.1, (hasImage ? 1471.21 - 1301 : 1471.21 - 1139));
  if (number === 7) {
    const rawKicker = data.kicker?.enabled ? plain(data.kicker.text) : data.location || "";
    const kicker = rawKicker.split(/\s*[:：]\s*/u)[0];
    textBlocks.push(block(kicker, r(251, 999, 438, 27), { ...headingStyle, fill: C.ink, fontSize: 33.37 * sx }, 1));
    sub(254, 1099, 431, 15, 17.68, 1);
    subheadline.style = { ...subheadline.style, fill: C.red, fontStyle: "bold italic" };
    subheadline.lineBoxes = subheadline.lineBoxes.map(line => ({ ...line, style: { ...line.style, fill: C.red, fontStyle: "bold italic" } }));
    for (const x of [248.72, 362.19, 475.66]) body(x, hasImage ? 1347 : 1120.04, 101.6, (hasImage ? 1470 - 1347 : 1470 - 1120.04));
    body(589.14, 1120.04, 101.6, 349.55);
  }
  if (number === 8) body(708.55, hasImage ? 1230.5 : 1073, 206.2, (hasImage ? 1468.14 - 1230.5 : 1468.14 - 1073));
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
    return { ...rect, style: bodyStyle, id: `shabd-page3-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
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
    shabdPage3: { slotNumber: number, hasSubheadline: Boolean(subtext && [2, 5].includes(number)), textBlocks },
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
