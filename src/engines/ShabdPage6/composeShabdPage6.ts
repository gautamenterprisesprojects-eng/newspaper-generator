import { shabdPage6ContourRight } from "./ShabdPage6Contours";
import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SHABD_PAGE6_SLOTS, SHABD_PAGE6_BODY_TYPE, SHABD_PAGE6_COLORS as C, SHABD_PAGE6_PANELS as P, SHABD_PAGE6_INSET as I, type ShabdRect } from "./ShabdPage6Geometry";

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

export function composeShabdPage6(box: Box, data: ArticleData, base: ArticleLayout, number: number): ArticleLayout {
  const slot = SHABD_PAGE6_SLOTS.find(slot => slot.number === number);
  if (!slot) return base;
  const sx = box.width / slot.width, sy = box.height / slot.height;
  const r = (x: number, y: number, width: number, height: number): ShabdRect => ({ x: (x - slot.x) * sx, y: (y - slot.y) * sy, width: width * sx, height: height * sy });
  const english = box.contentLanguage === "english";
  const bodyType = SHABD_PAGE6_BODY_TYPE[number - 1];
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari", serif',
    fontSize: (box.bodyFontSize || bodyType.size) * sx, lineHeight: box.bodyLineHeight || bodyType.advance / bodyType.size, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold",
    fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center",
    fill: C.ink };
  const hasImage = Boolean(slot.image) && box.imageEnabled !== false;
  const headlineRect = slot.headline;
  const headline = block(richTextToPlainText(data.headline).trim(), r(headlineRect.x, headlineRect.y, headlineRect.width, headlineRect.height), headingStyle, slot.headlineLines);
  const empty = block("", r(slot.x, slot.y, 0, 0), bodyStyle, 1);
  const subheadline = empty;
  const regions: Array<ShabdRect & { style?: ArticleTextStyle; group?: string }> = [];
  const body = (x: number, y: number, width: number, height: number, size?: number) => {
    if (height > 0) regions.push({ ...r(x, y, width, height), ...(size ? { style: { ...bodyStyle, fontSize: size * sx, lineHeight: 11.5188 / size } } : {}) });
  };
  const stream = (key: string) => { const region = regions.at(-1); if (region) region.group = key; };
  const textBlocks: ArticleLayoutTextBlock[] = [];
  const topics = (data.summaryBullets || []).map(text => plain(text)).filter(Boolean);
  const deck = plain(data.subheadline);
  const topic = (index: number) => topics[index] || deck || "";
  const label = (index: number, x: number, y: number, width: number, height: number, size: number, lines = 1, white = false) => {
    const style = { ...headingStyle, fontSize: size * sx, fill: white ? C.paper : C.ink };
    const preferred = topic(index), limit = width * sx * lines * 1.8;
    const text = measure(preferred, style) <= limit ? preferred : topics.filter(t => measure(t, style) <= limit).sort((a,b) => measure(b,style)-measure(a,style))[0] || preferred;
    textBlocks.push(block(text, r(x,y,width,height), style, lines));
  };
  if (number === 1) {
    if (!hasImage) body(23.402,85,127.703,245);
    body(23.402,477.8,127.703,639.711);
  }
  if (number === 2) {
    body(392.13,242.503,135.62,264.856);
    body(540.44,242.503,137.64,264.856);
  }
  if (number === 3) {
    if (!hasImage) body(170,85,175,698);
    body(387.642,597.801,290,58);
    body(hasImage ? 412.443 : 387.642,655.892,hasImage ? 90.592 : 290,127.625);
  }
  if (number === 4) {
    if (!hasImage) body(170,921.6,230,195.744);
    body(412.457,921.6,129.009,195.744);
    body(553.977,921.602,128.871,195.744);
  }
  if (number === 5) {
    if (!hasImage) body(699,86,211,389);
    body(698.3,582.341,100.3,164);
    label(0,698.3,750,100.3,28,17,2);
    body(698.3,784,100.3,98); stream("inset-1");
    label(1,698.3,888,100.3,28,17,2);
    body(698.3,922,100.3,136); stream("inset-2");
    label(2,698.3,1064,100.3,27,17,2);
    body(698.3,1097,100.3,20.6); stream("inset-3");
    body(811.85,582.341,99.67,80);
    label(3,811.85,670,99.67,28,16.915,2);
    body(811.85,704,99.67,126); stream("inset-4");
    label(4,817.448,839,94.381,31,15.0241,2,true);
    body(819.15,880,92.37,230); stream("inset-5");
  }
  if (number === 6) {
    if (!hasImage) body(26,1194,184,270);
    body(225.606,1194,161.357,118,13.92997);
    label(0,225.606,1320,161.357,18,17);
    body(225.606,1344,161.357,87); stream("inset-1");
    label(1,225.606,1437,161.357,18,17);
    body(225.606,1461,161.357,12); stream("inset-2");
    body(399.545,1194,161.18,124);
    label(2,399.545,1325,161.18,30,17,2);
    body(399.545,1361,161.18,105); stream("inset-3");
    label(3,573.484,1194,161.15,30,17,2);
    body(573.484,1230,161.15,70); stream("inset-4");
    body(747.423,1194,159.2,105);
    label(4,580.431,1311,321.375,21,27.1326,1,true);
    body(582.515,1342,320.295,119); stream("inset-5");
  }
  const image: ArticleLayout["image"] = hasImage ? { ...r(slot.image!.x, slot.image!.y, slot.image!.width, slot.image!.height),
    fill: "transparent", strokeWidth: 0, crop: box.imageCrop,
    sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined } : null;

  const insetImage = hasImage && number === 3 ? { ...image!, ...r(I.x,I.y,I.width,I.height) } : null;
  // Every printed line clears the measured portrait edge with a small gutter.
  // Bounding article frames intentionally intersect; their printed ink does not.
  const clearPortrait = (rect: ShabdRect) => {
    const nativeY = slot.y + rect.y / sy, nativeBottom = nativeY + rect.height / sy;
    const portrait = number === 2 || number === 3 ? 3 : number === 4 ? 4 : 0;
    if (!portrait || (number !== 2 && !hasImage)) return rect;
    const edge = shabdPage6ContourRight(portrait,nativeY,nativeBottom) + 5;
    const left = Math.max(rect.x, (edge-slot.x)*sx);
    return { ...rect, x:left, width:Math.max(1,rect.x+rect.width-left) };
  };
  // Headline fitting also follows the curve. Re-wrap the complete title into
  // the safe part of its measured band rather than painting across a portrait.
  const safeHeadline = clearPortrait(headline);
  const fittedHeadline = block(plain(data.headline),safeHeadline,headingStyle,slot.headlineLines);
  const raw = plain(data.body);
  const dateline = [data.location, data.author].filter(Boolean).join(" | ");
  const bodyText = dateline && !raw.startsWith(dateline) ? `${dateline} ${raw}` : raw;
  const words = bodyText.split(/\s+/u).filter(Boolean);
  let cursor = 0;
  const columns: ArticleLayoutBodyColumn[] = regions.map((rect, index) => {
    const columnStyle = rect.style || bodyStyle;
    const advance = columnStyle.fontSize * columnStyle.lineHeight;
    const capacity = Math.max(0, Math.floor((rect.height - columnStyle.fontSize + .01) / advance) + 1);
    const lines: ArticleLayoutTextLine[] = [];
    for (let row = 0; row < capacity && cursor < words.length; row++) {
      const lineRect = clearPortrait({ x:rect.x,y:rect.y+row*advance,width:rect.width,height:columnStyle.fontSize });
      const first = cursor;
      let text = words[cursor++];
      while (cursor < words.length && measure(`${text} ${words[cursor]}`, columnStyle) <= lineRect.width) text += ` ${words[cursor++]}`;
      const natural = measure(text, columnStyle), justify = cursor < words.length && !/[।.!?][”’"']?$/u.test(text);
      const line: ArticleLayoutTextLine = { x: lineRect.x, y: lineRect.y, width: lineRect.width, height: Math.min(columnStyle.fontSize, advance),
        text, style: columnStyle, measuredWidth: natural, renderedWidth: justify ? lineRect.width : Math.min(lineRect.width, natural),
        scaleX: Math.min(1, lineRect.width / Math.max(1, natural)), justify };
      if (justify && cursor - first > 1) {
        const ws = words.slice(first, cursor), widths = ws.map(word => measure(word, columnStyle));
        const gap = Math.max(0, (lineRect.width - widths.reduce((a, b) => a + b, 0)) / (ws.length - 1));
        let x = lineRect.x;
        line.segments = ws.map((text, i) => {
          const segment = { x, y: line.y, width: widths[i], height: line.height, text, measuredWidth: widths[i], style: columnStyle, constrainWidth: true };
          x += widths[i] + gap; return segment;
        });
      }
      lines.push(line);
    }
    return { ...rect, style: columnStyle, id: `shabd-page6-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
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
  return { ...base, headline: fittedHeadline, subheadline, strap: null, kicker: null, byline: empty, image, caption: null,
    bylinePortrait: null, factBox: null, pullQuote: null, editorialFloatImage: null, subheadlineBackground: null, inlineSubheadline: null,
    decorativeDividers: undefined, paragraphBounds: [], debugTextRegions: [],
    shabdPage6: { slotNumber: number, hasSubheadline: false, textBlocks, insetImage },
    containerStyles: { ...base.containerStyles!, article: { ...base.containerStyles!.headline,
      containerBorderWidth: 0, containerBorderRadius: 0, containerBackgroundColor: "transparent" } },
    body: { ...base.body, x: 0, y: 0, width: box.width, height: box.height, text: bodyText, columns,
      lineCount: visible, wrappedLines: columns.flatMap(column => column.lines.map(line => line.text)), remainingLineCount: 0, overflow: false, dropCap: null },
    metrics: { ...base.metrics, headlineLines: fittedHeadline.lineCount, headlineOriginal: plain(data.headline), headlineRenderedLines: fittedHeadline.wrappedLines,
      bodyLines: visible, visibleLines: visible, hiddenLines: 0, overflow: false, bodyFillPercent: fill, bodyWhitespacePercent: 100 - fill,
      fillPercentage: fill, whitespacePercentage: 100 - fill, overflowPercentage: 0, fitStatus: fill >= 90 ? "PERFECT" : fill >= 75 ? "GOOD" : "NEEDS_FIT",
      columnCount: slot.columns, usedColumns: columns.filter(column => column.lineCount).length,
      unusedColumns: columns.filter(column => !column.lineCount).length, imageHeight: image?.height || 0,
      imageCoveragePercent: image ? image.width * image.height / (box.width * box.height) * 100 : 0, compositionPasses: 1 },
  };
}
