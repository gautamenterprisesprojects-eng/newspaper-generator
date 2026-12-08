import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SWADESH_PAGE8_SLOTS, SWADESH_PAGE8_COLORS as C, mm, type MeasuredRect } from "./SwadeshPage8Geometry";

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

/** Thirteen independent news items on the measured Madhya Pradesh sheet. */
export function composeSwadeshPage8(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = SWADESH_PAGE8_SLOTS.find(s => s.number === slotNumber);
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, width: number, height: number): MeasuredRect => ({ x: mm(x - slot.x) * sx, y: mm(y - slot.y) * sy, width: mm(width) * sx, height: mm(height) * sy });
  const english = box.contentLanguage === "english";
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold", fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center" };
  const compactStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? bodyStyle.fontFamily : '"Cliff Noto Serif Devanagari ExtraCondensed", serif' };
  const copy = data.swadeshPage8;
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

  if(slotNumber<=5)body(slot.x,slot.y+12.7,slot.width,slot.height-12.7,"main",true);
  if(slotNumber===6){
    addBlock(copy?.callout||"",r(59,35.7,40.8,13.84),13.53,3,C.red);
    byline=bylineAt(57.72,50.58,41.15);body(57.71,58.69,41.18,72.85);
    const heading=copy?.panels.offering?.heading||"";
    addBlock(heading,r(102.03,50.26,98.3,5.64),16,1);
    body(102.03,57.15,hasImage?39.5:98.3,35.11,"offering",true);
    body(102.03,93.1,98.3,15.1,"offering",true);
    panel("noseRing",102.03,108.88,98.3,22.52,5.64,1,16);
    panel("security",203.57,50.45,58.59,44.39,11.29,2,16);
    panel("craft",203.57,96.54,58.59,34.94,5.64,1,16);
    panel("daughters",264.24,50.4,64,51.57,5.64,1,16);
    panel("jewels",264.24,104.07,64,26.93,5.64,1,16);
  }
  if(slotNumber===7){
    addBlock(copy?.callout||"",r(57.13,136.56,23.29,29.63),16,5,C.red);
    byline=bylineAt(56.73,168.23,39.2);body(56.73,176.34,39.2,93.14);
    if(!hasImage){body(100.95,168.44,27,43.37);body(131.95,168.44,26.91,43.37);}
    panel("response",160.34,168.65,24.11,43.34,5.64,1,16);
    body(100.93,212.86,39.2,20.11);panel("otp",100.93,233.67,39.2,35.81,17.64,3,16);
    body(145.12,212.86,39.21,56.62);
    panel("investigation",188.08,167.81,59.28,43.39,11.29,2,16);
    panel("fraud",188.08,211.55,59.28,35.28,11.29,2,16);
    panel("accountability",188.08,246.83,59.66,58.39,5.64,1,16);
    panel("difference",56.73,270.47,127.61,34.69,5.64,1,16);
  }
  if(slotNumber===8){
    highlightReferenceWords(addBlock(copy?.eyebrow||plain(data.kicker.text),r(254.44,154.08,72.87,6.7),19,1),/^(\S+\s+\S+)/u);
    const top=hasImage?216.91:163.18;
    byline=bylineAt(251.83,top,36.62);body(251.82,top+8.12,36.63,305.99-top-8.12);body(293.45,top,36.63,305.99-top);
  }
  if(slotNumber===9)body(56.73,326.45,76.98,56.62);
  if(slotNumber===10){
    addBlock(copy?.callout||"",r(140.38,312.36,24.23,13.41),16.31,2,C.paper);
    byline=bylineAt(138.71,330.51,38.3);body(138.71,338.62,38.3,44.45);
    if(!hasImage)body(179.05,330.72,48.26,30.67);
    body(183.93,362.97,41.22,20.1);body(229.15,330.51,41.22,52.56);
  }
  if(slotNumber===11)body(275.14,323.39,54.95,59.68);
  if(slotNumber===12)body(56.73,hasImage?452.22:406.89,67.73,512.89-(hasImage?452.22:406.89));
  if(slotNumber===13){
    addBlock(copy?.eyebrow||plain(data.kicker.text),r(131.5,387.77,195,6.7),19,1,C.red);
    byline=bylineAt(128.45,424.1,46.66);body(128.45,431.93,46.66,56.62);
    panel("priest",128.45,488.91,46.66,23.98,11.28,2,16);
    if(!hasImage)body(181.57,424.35,45.21,88.32);
    body(231.76,424.1,46.66,88.79);
    panel("facilities",286.8,397.2,40.27,113.36,11.29,2,16);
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
    swadeshPage8: { slotNumber, textBlocks: blocks.filter(b => b !== subheadline) },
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
