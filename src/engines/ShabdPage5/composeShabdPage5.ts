import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SHABD_PAGE5_SLOTS, SHABD_PAGE5_BODY_TYPE, SHABD_PAGE5_COLORS as C, SHABD_PAGE5_PANELS as P, type ShabdRect } from "./ShabdPage5Geometry";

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

export function composeShabdPage5(box: Box, data: ArticleData, base: ArticleLayout, number: number): ArticleLayout {
  const slot = SHABD_PAGE5_SLOTS.find(slot => slot.number === number);
  if (!slot) return base;
  const sx = box.width / slot.width, sy = box.height / slot.height;
  const r = (x: number, y: number, width: number, height: number): ShabdRect => ({ x: (x - slot.x) * sx, y: (y - slot.y) * sy, width: width * sx, height: height * sy });
  const english = box.contentLanguage === "english";
  const bodyType = SHABD_PAGE5_BODY_TYPE[number - 1];
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari", serif',
    fontSize: (box.bodyFontSize || bodyType.size) * sx, lineHeight: box.bodyLineHeight || bodyType.advance / bodyType.size, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold",
    fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center",
    fill: C.ink };
  const hasImage = Boolean(slot.image) && box.imageEnabled !== false;
  const headlineRect = slot.headline;
  const headline = block(richTextToPlainText(data.headline).trim(), r(headlineRect.x, headlineRect.y, headlineRect.width, headlineRect.height), headingStyle, slot.headlineLines);
  const empty = block("", r(slot.x, slot.y, 0, 0), bodyStyle, 1);
  let subheadline = empty;
  const regions: Array<ShabdRect & { style?: ArticleTextStyle; group?: string }> = [];
  const body = (x: number, y: number, width: number, height: number, size?: number) => {
    if (height > 0) regions.push({ ...r(x, y, width, height), ...(size ? { style: { ...bodyStyle, fontSize: size * sx, lineHeight: 11.185303 / size } } : {}) });
  };
  const stream = (key: string) => { const region = regions.at(-1); if (region) region.group = key; };
  const textBlocks: ArticleLayoutTextBlock[] = [];
  const topics = (data.summaryBullets || []).map(text => plain(text)).filter(Boolean);
  const deck = plain(data.subheadline);
  const topic = (index: number) => topics[index] || deck || "";
  const label = (text: string, x: number, y: number, width: number, height: number, size: number, lines = 1, align: ArticleTextStyle["align"] = "center") => {
    const style = { ...headingStyle, fontSize: size * sx, align };
    let display = text;
    if (size >= 16 && measure(text, style) > width * sx * lines * 1.8) {
      display = topics.filter(topic => measure(topic, style) <= width * sx * lines * 1.8)
        .sort((a, b) => measure(b, style) - measure(a, style))[0] || text;
    }
    textBlocks.push(block(display, r(x, y, width, height), style, lines));
  };
  const overlayPanels: ShabdRect[] = number === 5 ? [r(P.planning.x, P.planning.y, P.planning.width, P.planning.height)] : [];
  if (number === 1) {
    body(24.407, 171, 145.58, 122.98);
    if (!hasImage) body(24.407, 296, 145.58, 118);
    body(24.407, 417, 145.58, 287.5);
  }
  if (number === 2) {
    body(24.407, 767.56, 145.56, 89.51);
    if (!hasImage) body(24.407, 861, 145.56, 116);
    body(24.407, 980.079, 145.56, 201.367);
  }
  if (number === 3) {
    subheadline = block(deck, r(238.632, 144, 461.905, 18.5), { ...headingStyle, fontSize: 28.2838 * sx }, 1);
    label(topic(0), 749.68, 145, 161, 15, 17.5555);
    label(topic(1), 749.68, 307, 161, 15, 17.111);
    label(topic(2), 465.61, 317, 125.03, 15, 17.5555);
    body(191.765, 169, 125.02, 268);
    body(328.688, hasImage ? 315 : 171, 125.04, hasImage ? 122.23 : 266.23);
    if (!hasImage) body(465.61, 171, 125.03, 143);
    body(465.61, 339, 125.03, 99.207); stream("inset");
    body(602.534, 169, 125.00, 267.95, 10.9295);
    body(749.68, 172, 161, 129, 11.216009); stream("side-top");
    body(749.68, 328, 161, 100.217, 10.9295); stream("side-bottom");
  }
  if (number === 4) {
    label(deck || topic(0), 337.31, 670, 117.32, 15, 17.5555);
    body(191.765, hasImage ? 664.107 : 530, 127.95, hasImage ? 285.168 : 419.275);
    if (!hasImage) body(331.638, 530, 127.95, 131);
    body(337.31, 695, 117.32, 131.264, 11.216009); stream("inset");
    body(331.638, 836, 127.95, 111.675, 11.216009);
  }
  if (number === 5) {
    label(deck || topic(0), 631.561, 637, 126.24, 30, 17.5555, 2);
    body(472.845, 515.8, 139.94, 436.474, 11.490633);
    if (!hasImage) body(624.706, 515.8, 139.94, 110);
    body(631.561, 682, 126.24, 131.7); stream("inset");
    body(624.706, 829, 139.94, 122.516);
    body(776.567, hasImage ? 650.08 : 515.8, 139.93, hasImage ? 302.034 : 436.314);
  }
  if (number === 6) {
    label(deck || topic(0), 737.969, 1011, 161.03, 30, 17.5555, 2, "left");
    // Use actual API summaries and short complete source sentences. No source
    // bank rates or reference article facts are copied into a live story.
    const sentences = plain(data.body).split(/(?<=[।.!?])\s+/u).filter(text => {
      const count = text.split(/\s+/u).length; return count >= 6 && count <= 22;
    });
    const points = [...new Set([...topics, ...sentences])].slice(0, 5);
    points.forEach((text, index) => label(text, 749.251, 1047 + index * 26, 151.5, 23, 10.9295, 2, "left"));
    body(203.132, 1008.357, 121.67, 178.996);
    for (const x of [336.687, 470.241]) body(x, hasImage ? 1075 : 1009.544, 121.61, hasImage ? 110.62 : 176.076);
    body(603.797, 1008.539, 121.62, 178.813);
  }
  if (number === 7) {
    body(15.929, 1241.738, 159.085, 234.922);
    for (const x of [186.939, 357.95]) body(x, hasImage ? 1431 : 1241.74, 159.08, hasImage ? 44.123 : 233.383);
    body(528.96, 1241.74, 159.095, 234.922);
  }
  if (number === 8) body(701.303, hasImage ? 1339 : 1251, 217.83, hasImage ? 132.929 : 220.929);
  const image: ArticleLayout["image"] = hasImage ? { ...r(slot.image!.x, slot.image!.y, slot.image!.width, slot.image!.height),
    fill: "transparent", strokeWidth: 0, crop: box.imageCrop,
    sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined } : null;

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
      const first = cursor;
      let text = words[cursor++];
      while (cursor < words.length && measure(`${text} ${words[cursor]}`, columnStyle) <= rect.width) text += ` ${words[cursor++]}`;
      const natural = measure(text, columnStyle), justify = cursor < words.length && !/[।.!?][”’"']?$/u.test(text);
      const line: ArticleLayoutTextLine = { x: rect.x, y: rect.y + row * advance, width: rect.width, height: columnStyle.fontSize,
        text, style: columnStyle, measuredWidth: natural, renderedWidth: justify ? rect.width : Math.min(rect.width, natural),
        scaleX: Math.min(1, rect.width / Math.max(1, natural)), justify };
      if (justify && cursor - first > 1) {
        const ws = words.slice(first, cursor), widths = ws.map(word => measure(word, columnStyle));
        const gap = Math.max(0, (rect.width - widths.reduce((a, b) => a + b, 0)) / (ws.length - 1));
        let x = rect.x;
        line.segments = ws.map((text, i) => {
          const segment = { x, y: line.y, width: widths[i], height: line.height, text, measuredWidth: widths[i], style: columnStyle, constrainWidth: true };
          x += widths[i] + gap; return segment;
        });
      }
      lines.push(line);
    }
    return { ...rect, style: columnStyle, id: `shabd-page5-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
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
    shabdPage5: { slotNumber: number, hasSubheadline: Boolean(deck && number === 3), textBlocks, overlayPanels },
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
