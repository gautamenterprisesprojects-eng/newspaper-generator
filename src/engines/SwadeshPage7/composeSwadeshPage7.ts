import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SWADESH_PAGE7_SLOTS, SWADESH_PAGE7_COLORS as C, mm, type MeasuredRect } from "./SwadeshPage7Geometry";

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

/** Fourteen independent news items on the measured foreign-news sheet. */
export function composeSwadeshPage7(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = SWADESH_PAGE7_SLOTS.find(s => s.number === slotNumber);
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, width: number, height: number): MeasuredRect => ({ x: mm(x - slot.x) * sx, y: mm(y - slot.y) * sy, width: mm(width) * sx, height: mm(height) * sy });
  const english = box.contentLanguage === "english";
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold", fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center" };
  const compactStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? bodyStyle.fontFamily : '"Cliff Noto Serif Devanagari ExtraCondensed", serif' };
  const copy = data.swadeshPage7;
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

  const eyebrow = (x: number,y: number,width: number,size: number) => highlightReferenceWords(addBlock(copy?.eyebrow || plain(data.kicker.text),r(x,y,width,7.76),size,1), /^(\d+(?:\.\d+)?\s+\S+|\S+)/u);
  if (slotNumber <= 5) {
    const tops=[58.69,156.06,253.5,351.5,448.3];
    body(slot.x,tops[slotNumber-1],slot.width,slot.y+slot.height-tops[slotNumber-1],"main",true);
  }
  if (slotNumber === 6) {
    eyebrow(105.11,33.5,74.41,22);
    byline=bylineAt(58,70.86,41.21); body(58,79.05,41.21,129.25);
    if(!hasImage) {body(102.9,71,45.57,59.83);body(153.47,71,45.56,59.83);}
    panel("street",202.88,71.16,23.37,137.14,14.89,3,14);
    panel("government",103,131.64,95.87,26.76,4.94,1,14);
    panel("cityHall",103,159.87,95.87,30.63,4.94,1,14);
    panel("casualties",103,191.84,95.87,16.46,4.94,1,14);
  }
  if (slotNumber === 7) {
    eyebrow(248.38,33.5,64.74,20);
    if(!hasImage) {body(231.5,63,46.75,47.22);body(283.31,63,46.69,47.22);}
    byline=bylineAt(231.5,111.43,46.75);body(231.5,119.55,46.75,88.75);
    panel("damage",284.81,112.41,43.69,69.29,9.91,2,14,0);
    body(283.31,184.2,46.69,24.1);
  }
  if (slotNumber === 8) {
    eyebrow(64.21,212.35,96.35,20);
    byline=bylineAt(58,241.26,49);
    body(58,249.3,49,3.88);
    body(hasImage ? 79.89 : 58,253.56,hasImage ? 27.11 : 49,30.41);
    body(58,285.1,49,32.9);
    panel("assets",111.41,241.97,52.68,15.7,4.94,1,14);
    panel("accounts",111.41,259.71,52.68,10.0,3.53,1,10);
    panel("legal",111.41,271.8,52.68,13.59,3.53,1,10);
    panel("spouse",111.41,287.41,52.68,17.12,3.53,1,10);
    panel("property",111.41,306.55,52.68,11.45,3.53,1,10.3);
  }
  if (slotNumber === 9) body(169.5,234,37.12,84);
  if (slotNumber === 10) {
    eyebrow(229.89,212.35,80.85,20);
    byline=bylineAt(210.62,241.26,36.46);body(210.62,249.5,36.46,68.5);
    if(!hasImage) {body(251.75,241.41,36.13,39.49);body(292.88,241.41,37.12,39.49);}
    body(251.75,282.3,36.13,35.7);body(292.88,282.3,37.12,35.7);
  }
  if (slotNumber === 11) {
    eyebrow(64.71,321.93,65.73,21.89);
    byline=bylineAt(58,350.79,36.62);body(58,358.7,36.62,62.67);body(99.62,350.79,36.34,70.58);
  }
  if (slotNumber === 12) {
    eyebrow(143.8,321.57,100.03,21.89);
    byline=bylineAt(139.87,350.79,51.44);
    body(139.87,358.7,51.44,11.8);body(196.31,350.79,51.68,19.71);
    body(139.87,371.69,hasImage?32.89:51.44,26.92);
    body(hasImage?216.62:196.31,371.69,hasImage?31.37:51.68,26.92);
    body(139.87,399.8,51.44,21.57);body(196.31,399.8,51.68,21.57);
  }
  if (slotNumber === 13) {
    eyebrow(268.01,321.57,45.74,21.89);
    const top=hasImage?391:350.8;
    byline=bylineAt(251.75,top,36.63);body(251.75,top+8.1,36.63,492.7-top-8.1);
    panel("minister",292.88,top,37.12,101.7-(top-391),9.88,2,14);
    panel("wind",251.75,493.77,78.25,23.73,4.94,1,14);
  }
  if (slotNumber === 14) {
    addBlock(copy?.eyebrow || plain(data.kicker.text),r(140,424.92,105.75,5.3),14.62,1);
    byline=bylineAt(57.81,448.16,42.4);body(57.81,456.5,42.4,61);
    if(!hasImage) {body(104.24,447.48,42.17,44.38);body(151.41,447.48,41.47,44.38);}
    body(104.34,493.4,42.17,24.1);body(151.51,493.4,41.2,24.1);
    panel("poverty",198.41,447.68,47.34,69.82,9.88,2,14);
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
    swadeshPage7: { slotNumber, textBlocks: blocks.filter(b => b !== subheadline) },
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
