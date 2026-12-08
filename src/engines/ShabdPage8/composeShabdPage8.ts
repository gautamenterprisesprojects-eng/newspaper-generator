import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SHABD_PAGE8_SLOTS, SHABD_PAGE8_BODY_TYPE, SHABD_PAGE8_COLORS as C, SHABD_PAGE8_PANELS as P, type ShabdRect } from "./ShabdPage8Geometry";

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
    return { x: rect.x + (style.align === "center" ? (rect.width - renderedWidth) / 2 : style.align === "right" ? rect.width - renderedWidth : 0),
      y: rect.y + index * advance, width: rect.width, height: advance,
      text, style: { ...style, align: "left" }, measuredWidth: natural, renderedWidth, scaleX };
  });
  return { ...rect, frameBounds: { ...rect }, referenceLineBudget: maxLines, referenceLineAdvance: advance, text, style, lineCount: lines.length, wrappedLines: lines, lineBoxes,
    height: lines.length * advance, overflow: false };
}

export function composeShabdPage8(box: Box, data: ArticleData, base: ArticleLayout, number: number): ArticleLayout {
  const slot = SHABD_PAGE8_SLOTS.find(slot => slot.number === number);
  if (!slot) return base;
  const sx = box.width / slot.width, sy = box.height / slot.height;
  const r = (x: number, y: number, width: number, height: number): ShabdRect => ({ x: (x - slot.x) * sx, y: (y - slot.y) * sy, width: width * sx, height: height * sy });
  const english = box.contentLanguage === "english";
  const bodyType = SHABD_PAGE8_BODY_TYPE[number - 1];
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari", serif',
    fontSize: (box.bodyFontSize || bodyType.size) * sx, lineHeight: box.bodyLineHeight || bodyType.advance / bodyType.size, fontStyle: "normal", align: number === 9 ? "right" : "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold",
    fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: number === 9 ? "right" : "center",
    fill: C.ink };
  const hasImage = Boolean(slot.image) && box.imageEnabled !== false;
  const headlineRect = slot.headline;
  const headline = block(richTextToPlainText(data.headline).trim(), r(headlineRect.x, headlineRect.y, headlineRect.width, headlineRect.height), headingStyle, slot.headlineLines);
  const empty = block("", r(slot.x, slot.y, 0, 0), bodyStyle, 1);
  const subheadline = empty;
  const regions: Array<ShabdRect & { style?: ArticleTextStyle; group?: string }> = [];
  const body = (x:number,y:number,width:number,height:number,size?:number,advance=10.9825) => {
    if(height>0)regions.push({...r(x,y,width,height),...(size?{style:{...bodyStyle,fontSize:size*sx,lineHeight:advance/size}}:{})});
  };
  const stream = (key: string) => { const region = regions.at(-1); if (region) region.group = key; };
  const textBlocks: ArticleLayoutTextBlock[] = [];
  const topics = (data.summaryBullets || []).map(text => plain(text)).filter(Boolean);
  const deck = plain(data.subheadline);
  const label = (index:number,x:number,y:number,width:number,height:number,size:number,lines=1) => {
    const style={...headingStyle,fill:C.ink,fontSize:size*sx};
    const preferred=topics[index]||deck||"",limit=width*sx*lines*1.8;
    const text=measure(preferred,style)<=limit ? preferred : topics.filter(t=>measure(t,style)<=limit).sort((a,b)=>measure(b,style)-measure(a,style))[0]||preferred;
    textBlocks.push(block(text,r(x,y,width,height),style,lines));
  };
  const overlayPanels: ShabdRect[] = [];
  if(number===1)body(25.395,150.931,145.831,391.123);
  if(number===2)body(25.396,hasImage?691.239:598.423,145.877,hasImage?469.339:562.155);
  if(number===3) {
    body(192.457,216.009,135.843,257.04);
    for(const x of [340.212,487.967])body(x,hasImage?395.408:216.009,135.844,hasImage?78.263:257.662);
    label(0,638.952,216,133.194,10.99,10.9947);
    body(638.952,230,133.194,236.067,10.9947); stream("inset-1");
    body(784.095,215.457,133.236,205.5,10.9947);
    label(1,784.095,425,133.236,10.99,10.9947);
    body(784.095,440,133.236,26.068,10.9947); stream("inset-2");
  }
  if(number===4)body(192.457,555.996,188.35,305.169);
  if(number===5) {
    for(const x of [390.87,525.96])body(x,hasImage?700.578:562.729,123.171,hasImage?156.478:294.327);
    for(const x of [661.05,796.14])body(x,562.73,123.141,100.61);
    label(0,663.251,674.5,121.044,10.99,11.1627);
    body(663.251,689,121.044,167.775,11.1627); stream("inset");
    body(796.245,672,121.051,184.775,11.1627);
  }
  if(number===6) {
    body(192.455,925.453,123.666,241.666);
    body(328.023,hasImage?1030.841:925.453,123.638,hasImage?132.029:237.417);
    body(463.592,925.266,123.623,241.854);
  }
  if(number===7) {
    body(600.575,916.273,153.386,241.854);
    body(765.904,hasImage?996.595:918.94,153.417,hasImage?164.976:242.631);
  }
  if(number===8) {
    body(16.896,1212.775,167.89,257.041);
    body(196.729,hasImage?1323.7:1212.775,167.889,hasImage?145.304:256.229);
    body(376.562,1212.779,167.918,257.04);
    body(556.395,1212.781,167.921,257.041);
  }
  if(number===9)body(736.342,1238.7006,180.009,227.1504);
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
      const natural = measure(text, columnStyle), justify = columnStyle.align !== "right" && cursor < words.length && !/[।.!?][”’"']?$/u.test(text);
      const rightAligned = columnStyle.align === "right", rendered = Math.min(rect.width,natural);
      const line: ArticleLayoutTextLine = { x: rect.x + (rightAligned ? rect.width-rendered : 0), y: rect.y + row * advance, width: rightAligned ? rendered : rect.width, height: Math.min(columnStyle.fontSize,advance),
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
    return { ...rect, style: columnStyle, id: `shabd-page8-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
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
              ...(line.style.align === "right" ? { x:line.x+line.width-Math.min(line.width,measure(text,line.style)),width:Math.min(line.width,measure(text,line.style)) } : {}),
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
    shabdPage8: { slotNumber: number, hasSubheadline: false, textBlocks, overlayPanels },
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
