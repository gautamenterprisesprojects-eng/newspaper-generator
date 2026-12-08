import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SWADESH_PAGE1_SLOTS, SWADESH_PAGE1_EXTRA_PHOTOS, SWADESH_PAGE1_COLORS as C, mm, type MeasuredRect } from "./SwadeshPage1Geometry";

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
  for (const [index, line] of block.lineBoxes.entries()) {
    if (index > 0 && expression.source.startsWith("^")) continue;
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

/** Eleven editable news packages on the measured front page. */
export function composeSwadeshPage1(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = SWADESH_PAGE1_SLOTS.find(s => s.number === slotNumber);
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, width: number, height: number): MeasuredRect => ({ x: mm(x - slot.x) * sx, y: mm(y - slot.y) * sy, width: mm(width) * sx, height: mm(height) * sy });
  const english = box.contentLanguage === "english";
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fill: slotNumber === 7 ? '#808284' : C.ink, fontFamily: english ? 'Tinos, serif' : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold", fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center" };
  const compactStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? bodyStyle.fontFamily : '"Cliff Noto Serif Devanagari ExtraCondensed", serif' };
  const copy = data.swadeshPage1;
  const blocks: ArticleLayoutTextBlock[] = [];
  const regions: Region[] = [];
  const empty = textBlock("", { x: 0, y: 0, width: 0, height: 0 }, bodyStyle, 1);
  let headline = textBlock(richTextToPlainText(data.headline).trim(), r(slot.headline.x, slot.headline.y, slot.headline.width, slot.headline.height), headingStyle, slot.headlineLines, slot.headlineAdvancePt * sy);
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
  const hasImage = box.imageEnabled !== false && Boolean(slot.image);
  const image: ArticleLayout["image"] = hasImage && slot.image ? {
    ...r(slot.image.x, slot.image.y, slot.image.width, slot.image.height), fill: "transparent", strokeWidth: 0,
    crop: box.imageCrop, sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined,
  } : null;
  let byline = empty;
  let subheadline = empty;

  const pictures=Object.entries(SWADESH_PAGE1_EXTRA_PHOTOS[slotNumber]||{}).filter(([key])=>copy?.photos?.[key]?.source).map(([key,rect])=>({...r(rect.x,rect.y,rect.width,rect.height),key,source:copy!.photos![key].source}));
  const extra=(key:string)=>pictures.some(p=>p.key===key);
  const eyebrow=(x:number,y:number,w:number,size:number)=>highlightReferenceWords(addBlock(copy?.eyebrow||plain(data.kicker.text),r(x,y,w,7.05),size,1),/^(\S+)/u);
  if(slotNumber===1){
    eyebrow(9.23,78.14,193.17,19.08);
    for(let i=0;i<4;i++)addBlock(copy?.panels['bullet'+(i+1)]?.heading||'',r(9.01+i*51.3,123.93,43.5,9.87),13.5,2,C.ink,'left');
    byline=bylineAt(5,135.78,36.46);body(5,143.89,36.46,117.47);
    if(!hasImage){body(46.01,135.71,37.5,56.8);body(87.51,135.71,38.5,56.8);}
    if(!extra('second')){body(126.39,135.75,38.26,56.8);body(168.65,135.75,38.26,56.8);}
    body(53.8,194.85,69.96,8.12,'quote1',true);body(47.43,202.97,76.33,10.72,'quote1',true);
    body(135.4,194.23,69.11,8.14,'quote2',true);body(128.38,202.37,76.13,11.26,'quote2',true);
    body(46.46,216.91,36.46,44.45);body(87.92,216.91,36.46,44.45);
    panel('relief',128.37,216.72,78.23,44.47,4.94,1,13.65);
  }
  if(slotNumber===2){body(212.26,hasImage?152.17:87.5,116.11,175.45-(hasImage?152.17:87.5),'main',true);}
  if(slotNumber===3){
    eyebrow(233.49,180.06,74.86,19.49);byline=bylineAt(210.62,208.8,36.46);body(210.62,216.91,36.48,44.45);
    body(252.08,hasImage?237.2:208.8,36.47,261.36-(hasImage?237.2:208.8));body(293.55,208.8,36.49,52.56);
  }
  if(slotNumber===4||slotNumber===5)body(slot.x,slot.y+12.7,slot.width,slot.height-12.7,'main',true);
  if(slotNumber===6){
    eyebrow(49.91,265.11,70.69,19.49);byline=bylineAt(46.12,294,36.63);body(46.13,302.11,36.63,3.88);
    body(extra('portrait')?67.6:46.12,306.76,extra('portrait')?15.16:36.64,30.42);body(46.12,338.3,36.64,81.29);
    if(!hasImage)body(87.17,294.42,37.34,40.45);
    body(88.5,336.06,34.5,8.46,hasImage?'caption':'main',true);panel('response',87.25,346.35,37.05,50.67,9.99,2,13.65);body(87.75,399.48,36.63,20.11);
  }
  if(slotNumber===7){
    eyebrow(131.68,264.76,112.77,19.49);addBlock(copy?.callout||'',r(131.68,293.73,31.23,14.82),13.65,3,C.ink,'left');
    byline=bylineAt(128.38,310.22,36.45);body(128.37,318.34,36.46,52.56);
    if(!hasImage){body(169.41,294.15,36.88,43.3);body(211.29,294.15,36.6,43.3);}
    body(169.83,338.62,36.46,32.28);body(211.29,338.62,36.47,32.28);
  }
  if(slotNumber===8)body(hasImage?181.17:128.4,383.5,hasImage?66.44:119.21,35.49);
  if(slotNumber===9){
    highlightReferenceWords(headline,/^(\S+)/u);byline=bylineAt(251.75,294,36.63);body(251.75,302.11,36.64,117.47);
    if(!hasImage)body(292.78,294,37.34,27.14);
    panel('investigation',294.3,322.91,34.22,65.49,9.88,2,13.65);body(293.38,391.36,36.64,28.23);
  }
  if(slotNumber===10){
    eyebrow(16.32,423.35,108.71,20);byline=bylineAt(5,452.22,40.45);body(5,460.33,40.45,56.62);
    const photoTop=451.79,photoBottom=480.18;
    for(const [key,x,w,enabled]of [['main',50.35,18.27,hasImage],['second',69.52,18.29,extra('second')],['third',87.95,18.29,extra('third')]] as const){
      if(!enabled)body(x,photoTop,w,photoBottom-photoTop);
      else {const caption=copy?.photos?.[key]?.caption||'';if(caption)addBlock(caption,r(x,475,w,4.24),10,1);}
    }
    body(50.44,480.62,40.49,36.33);body(108.24,452.22,28.11,27.96);body(95.9,480.62,40.45,36.33);
  }
  if(slotNumber===11){
    addBlock(copy?.ribbonLabel ?? (english ? 'NEWS' : 'समाचार'),r(151.01,424.97,30,5.29),17.54,1,C.paper);
    addBlock(copy?.eyebrow||plain(data.kicker.text),r(212,425.06,115,5.29),14.62,1);
    byline=bylineAt(140.03,448.16,32.16);body(140.02,456.27,32.18,60.68);
    if(!hasImage){body(176.29,447.56,32.07,36.69);body(212.36,447.56,32.54,36.69);}
    body(176.19,484.67,32.17,32.28);body(212.36,484.67,32.19,32.28);body(248.52,448.16,32.18,68.79);
    panel('history',285.07,448.56,43.16,67.04,9.87,2,14);
  }

  if(slotNumber===2)headline={...headline,style:{...headline.style,fill:C.paper},lineBoxes:headline.lineBoxes.map(l=>({...l,style:{...l.style,fill:C.paper}}))};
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
    swadeshPage1: { slotNumber, textBlocks: blocks.filter(b => b !== subheadline), pictures },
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
