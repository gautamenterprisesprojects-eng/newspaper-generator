import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SWADESH_PAGE4_SLOTS, SWADESH_PAGE4_COLORS as C, PAGE4_PORTRAITS, PAGE4_RAIL_ROWS, PAGE4_ZODIAC, mm, type Page4Rect } from "./SwadeshPage4Geometry";

type Box = ArticleBoxModel & Partial<StoryImageSettings> & Partial<StoryTypographySettings> & { contentLanguage?: "hindi" | "english" };
type Region = Page4Rect & { group: string; style: ArticleTextStyle };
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
function textBlock(text: string, rect: Page4Rect, style: ArticleTextStyle, maxLines: number, measuredAdvance?: number): ArticleLayoutTextBlock {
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
export function composeSwadeshPage4(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = SWADESH_PAGE4_SLOTS.find(s => s.number === slotNumber);
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, width: number, height: number): Page4Rect => ({ x: mm(x - slot.x) * sx, y: mm(y - slot.y) * sy, width: mm(width) * sx, height: mm(height) * sy });
  const english = box.contentLanguage === "english", copy = data.swadeshPage4;
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, align: "left", fontStyle: "normal" };
  const compact: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? bodyStyle.fontFamily : '"Cliff Noto Serif Devanagari ExtraCondensed", serif' };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center", fontStyle: "bold" };
  const blocks: ArticleLayoutTextBlock[] = [], regions: Region[] = [];
  const portraits: NonNullable<ArticleLayout["swadeshPage4"]>["portraits"] = [];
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
  const author = (key: string, x: number, y: number, width: number) => {
    const name = copy?.panels[key]?.author;
    if (name) add(name, x, y, width, 3.8, 10.5, 1, C.ink, "right");
  };
  const portrait = (key: string) => {
    const source = copy?.panels[key]?.portraitUrl, rect = PAGE4_PORTRAITS[key];
    if (source && rect) portraits.push({ ...r(rect.x, rect.y, rect.width, rect.height), key, source });
    return Boolean(source && rect);
  };
  const bylineAt = (x: number, y: number, width: number) => textBlock([data.author, data.location].filter(Boolean).join(", "), r(x, y, width, 4), { ...compact, fontSize: 10.5 * sx, fontStyle: "bold", align: "center" }, 1);
  const hasImage = Boolean(slot.image && box.imageEnabled !== false);
  const image: ArticleLayout["image"] = hasImage && slot.image ? { ...r(slot.image.x, slot.image.y, slot.image.width, slot.image.height), fill: "transparent", strokeWidth: 0, crop: box.imageCrop,
    sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined } : null;

  if (slotNumber === 1) {
    add(copy?.authorName || data.author || "", 32.1, 49.9, hasImage ? 23.3 : 49.2, 12.1, 16, 2);
    add(copy?.callout || plain(data.subheadline), 7.8, 94.78, 34.5, 11.1, 15, 2);
    // Both columns wrap around the original circular publisher badge.
    body(8.28, 107.38, 33.44, 25.6); body(8.28, 132.98, 23.5, 22.3); body(8.28, 155.28, 33.44, 90.2);
    body(46.72, 95.21, 33.44, 37.77); body(54.1, 132.98, 26.06, 22.3); body(46.72, 155.28, 33.44, 90.2);
  }
  if (slotNumber === 2) {
    highlightReferenceWords(add(copy?.eyebrow || plain(data.kicker.text), 88, 37.5, 241, 6.35, 18, 1), /(स्वदेश ज्योति)/u);
    byline = bylineAt(87.25, 62.4, 43.32); body(87.25, 71.5, 43.32, 72.7);
    if (!hasImage) for (let i = 0; i < 3; i++) body(135.36 + i * 48, 61.79, 43.9, 58.63);
    const women = portrait("women"), womanBottom = copy?.panels.women?.author ? 139.5 : 143.6;
    if (copy?.panels.women?.heading) add(copy.panels.women.heading, women ? 158.8 : 135.92, 121.21, women ? 116.72 : 139.6, 5.65, 16, 1);
    const womenTop = copy?.panels.women?.heading ? 127.7 : 121.3;
    body(women ? 158.8 : 135.92, womenTop, women ? 116.72 : 139.6, womanBottom - womenTop, "women", true); author("women", 210, 139.6, 65.52);
    const equality = portrait("equality"), equalityBottom = copy?.panels.equality?.author ? 195.6 : 199.4;
    if (copy?.panels.equality?.heading) add(copy.panels.equality.heading, 88, 147.06, 78.2, 5.65, 15.18, 1);
    if (equality) { body(110, 154, 56.4, 27.1, "equality", true); body(88, 181.4, 78.4, equalityBottom - 181.4, "equality", true); }
    else body(88, copy?.panels.equality?.heading ? 154 : 147.1, 78.4, equalityBottom - (copy?.panels.equality?.heading ? 154 : 147.1), "equality", true);
    author("equality", 112, 195.8, 54.4);
    const crime = portrait("crime");
    if (copy?.panels.crime?.heading) add(copy.panels.crime.heading, 171, 146.12, crime ? 81.8 : 104.52, 5.65, 16, 1);
    body(171, copy?.panels.crime?.heading ? 153 : 147, crime ? 81.8 : 104.52, (copy?.panels.crime?.author ? 171 : 175.5) - (copy?.panels.crime?.heading ? 153 : 147), "crime", true);
    author("crime", 239, 171.3, 36.52);
    const corruption = portrait("corruption");
    if (copy?.panels.corruption?.heading) add(copy.panels.corruption.heading, corruption ? 192.2 : 170.7, 177.11, corruption ? 83.32 : 104.82, 5.65, 16, 1);
    const corruptionTop = copy?.panels.corruption?.heading ? 184 : 177.4;
    body(corruption ? 192.2 : 170.7, corruptionTop, corruption ? 83.32 : 104.82, (copy?.panels.corruption?.author ? 195.5 : 199.47) - corruptionTop, "corruption", true);
    author("corruption", 225, 195.5, 50.52);
    for (const [key, top, bottom] of [["youth", 61.82, 137.5], ["environment", 138.67, 199.4]] as const) {
      const visible = portrait(key), picture = PAGE4_PORTRAITS[key];
      const heading = copy?.panels[key]?.heading || "";
      if (heading) add(heading, 282, top, 46, 11.29, 16, 2);
      const start = heading ? top + 12.5 : top + .8, end = copy?.panels[key]?.author ? bottom - 4 : bottom;
      if (visible) {
        body(282.2, Math.max(start, picture.y), 25.4, picture.y + picture.height - Math.max(start, picture.y), key, true);
        const after = picture.y + picture.height + .8; body(282.2, after, 45.9, end - after, key, true);
      } else body(282.2, start, 45.9, end - start, key, true);
      author(key, 282.2, bottom - 3.8, 45.9);
    }
  }
  if (slotNumber === 3) {
    add(copy?.callout || plain(data.subheadline), 5.7, 265.57, 35.9, 17.64, 16, 3);
    byline = bylineAt(5, 285.6, 36.62); body(5, 293.5, 36.62, 76.2);
    panel("geography", 46.12, 265.22, 37.13, 314, 10.23, 2, 14);
    panel("history", 46.12, 314.67, 37.13, 369.7, 10.23, 2, 14);
  }
  if (slotNumber === 4) {
    highlightReferenceWords(add(copy?.eyebrow || plain(data.kicker.text), 88, 203.64, 158.1, 5.65, 16, 1), /(भोजपाल)/u);
    add(copy?.callout || plain(data.subheadline), 87.8, 236.66, 35.5, 21.87, 14, 4);
    byline = bylineAt(87.25, 261.4, 36.37); body(87.25, 270.9, 36.37, 98.8);
    if (!hasImage) { body(128.38, 237.92, 36.37, 95.37); body(169.5, 237.92, 37.13, 95.37); }
    body(128.38, 334.5, 36.37, 35.2);
    panel("prizes", 169.5, 333.92, 37.13, 369.7, 5.65, 1);
    body(210.62, 237.92, 36.46, 18.9);
    panel("crowd", 210.62, 257.66, 36.46, 321.3, 5.65, 1);
    panel("thanks", 210.62, 322.57, 36.46, 369.7, 11.29, 2);
  }
  if (slotNumber === 5) { body(251.75, 222.5, 36.35, 34.8); body(292.88, 222.5, 37.12, 34.8); }
  if (slotNumber === 6) {
    highlightReferenceWords(add(copy?.eyebrow || plain(data.kicker.text), 5.5, 374.3, 241.5, 7.05, 20, 1), /(सेवा संकल्प अभियान)/u);
    add(plain(data.subheadline), 5.8, 384.06, 42.9, 5.64, 16, 1, C.red);
    add(copy?.callout || "", 6.5, 389.91, 41.3, 20.11, 19, 3);
    byline = bylineAt(5, 411.5, 44.55); body(5, 419.5, 44.55, 56.4);
    panel("benefits", 5, 476.73, 44.55, 513, 11.29, 2);
    if (!hasImage) for (let i = 0; i < 3; i++) body(54.71 + i * 49.65, 411.48, 43.84, 60.02);
    body(54.71, 473, 44.55, 40); body(104.36, 473, 44.55, 19.1);
    panel("scholarships", 104.36, 492.96, 44.55, 513, 11.29, 2);
    body(154.01, 473, 43.84, 40); body(203, 411.6, 44.55, 23.8);
    panel("environment", 203, 436.17, 44.55, 513, 11.29, 2);
  }
  if (slotNumber === 7) {
    const rail = copy?.rail;
    headline = textBlock(`पंचांग : ${rail?.panchangDate || ""}`, r(256.3, 260.84, 70, 7.1), { ...headingStyle, fill: C.paper }, 1);
    if (rail) {
      add(rail.calendarHeading, 254.6, 270.13, 72.3, 4.93, 14, 1);
      add(rail.calendarText, 255.11, 275.31, 71.73, 15.84, 11, 4, C.ink, "left", false);
      add(rail.planetsHeading, 254.6, 291.93, 72.3, 4.94, 14, 1);
      add(rail.planetsText, 255.11, 297.92, 71.3, 7.62, 11.11, 2, C.ink, "left", false);
      highlightReferenceWords(add(rail.horoscopeTitle, 276.2, 308.73, 51.8, 7.11, 19.87, 1), /(आज का|\d+\s+\S+\s+का)/u, C.horoscope);
      for (let i = 0; i < 12; i++) {
        const top = PAGE4_RAIL_ROWS[i], bottom = PAGE4_RAIL_ROWS[i + 1];
        add(PAGE4_ZODIAC[i], 252.6, bottom - 4.7, 12.3, 4.8, 14.5, 1);
        add(rail.readings[i] || "", 267.1, top + 1.3, 60.8, bottom - top - 2, 10.05, 4, C.ink, "center", false);
      }
    }
  }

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
  const visible = columns.reduce((n, c) => n + c.lineCount, 0) + (slot.utility ? blocks.reduce((n, b) => n + b.lineCount, 0) : 0);
  const capacity = columns.reduce((n, c) => n + c.capacity, 0), fill = capacity ? visible / capacity * 100 : 100;
  const area = Math.max(1, box.width * box.height), imageArea = image ? image.width * image.height : 0;
  const textArea = columns.reduce((n, c) => n + c.lines.reduce((s, l) => s + l.width * l.height, 0), 0);
  return { ...base, headline, subheadline: empty, byline, image, caption: null, kicker: null, strap: null, inlineSubheadline: null,
    subheadlineBackground: null, factBox: null, pullQuote: null, editorialFloatImage: null,
    swadeshPage4: { slotNumber, textBlocks: blocks, portraits },
    containerStyles: { ...base.containerStyles!, article: { ...base.containerStyles!.headline, containerBorderWidth: 0, containerBorderRadius: 0, containerBackgroundColor: "transparent" } },
    body: { ...base.body, x: 0, y: 0, width: box.width, height: box.height, text: bodyText, columns, lineCount: visible, wrappedLines: columns.flatMap(c => c.lines.map(l => l.text)), remainingLineCount: 0, overflow: false, dropCap: null },
    metrics: { ...base.metrics, headlineLines: headline.lineCount, headlineOriginal: plain(data.headline), headlineRenderedLines: headline.wrappedLines,
      bodyLines: visible, visibleLines: visible, hiddenLines: 0, overflow: false, bodyFillPercent: fill, bodyWhitespacePercent: 100 - fill,
      fillPercentage: fill, whitespacePercentage: 100 - fill, overflowPercentage: 0, fitStatus: fill > 90 ? "PERFECT" : fill > 75 ? "GOOD" : "NEEDS_FIT",
      storyDensityPercent: Math.min(100, (textArea + imageArea + headline.width * headline.height) / area * 100), imageCoveragePercent: imageArea / area * 100, textCoveragePercent: textArea / area * 100,
      columnCount: slot.columns, usedColumns: columns.filter(c => c.lineCount).length, unusedColumns: columns.filter(c => !c.lineCount).length, imageHeight: image?.height || 0, compositionPasses: 1 },
  };
}

