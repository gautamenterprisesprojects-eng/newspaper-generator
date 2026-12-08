import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { SHABD_PAGE1_SLOTS, SHABD_PAGE1_BODY_TYPE, SHABD_PAGE1_COLORS as C, SHABD_PAGE1_PANELS as P, SHABD_PAGE1_INSET as I, type ShabdRect } from "./ShabdPage1Geometry";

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

export function composeShabdPage1(box: Box, data: ArticleData, base: ArticleLayout, number: number): ArticleLayout {
  const slot = SHABD_PAGE1_SLOTS.find(slot => slot.number === number);
  if (!slot) return base;
  const sx = box.width / slot.width, sy = box.height / slot.height;
  const r = (x: number, y: number, width: number, height: number): ShabdRect => ({ x: (x - slot.x) * sx, y: (y - slot.y) * sy, width: width * sx, height: height * sy });
  const english = box.contentLanguage === "english";
  const bodyType = SHABD_PAGE1_BODY_TYPE[number - 1];
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Serif Devanagari", serif',
    fontSize: (box.bodyFontSize || bodyType.size) * sx, lineHeight: box.bodyLineHeight || bodyType.advance / bodyType.size, fontStyle: "normal", align: "left" };
  const headingStyle: ArticleTextStyle = { ...bodyStyle, fontFamily: english ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontStyle: "bold",
    fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: 1, align: "center",
    fill: number === 7 ? C.gray : C.ink };
  const hasImage = Boolean(slot.image) && box.imageEnabled !== false;
  const headlineRect = slot.headline;
  const headline = block(richTextToPlainText(data.headline).trim(), r(headlineRect.x, headlineRect.y, headlineRect.width, headlineRect.height), headingStyle, slot.headlineLines);
  const empty = block("", r(slot.x, slot.y, 0, 0), bodyStyle, 1);
  const subheadline = empty;
  const regions: Array<ShabdRect & { style?: ArticleTextStyle; group?: string }> = [];
  const body = (x:number,y:number,width:number,height:number,size?:number,advance=10.9825,align?:ArticleTextStyle["align"]) => {
    if(height>0)regions.push({...r(x,y,width,height),...((size||align)?{style:{...bodyStyle,fontSize:(size||bodyType.size)*sx,lineHeight:advance/(size||bodyType.size),align:align||bodyStyle.align}}:{})});
  };
  const stream = (key: string) => { const region = regions.at(-1); if (region) region.group = key; };
  const textBlocks: ArticleLayoutTextBlock[] = [];
  const topics = (data.summaryBullets || []).map(text => plain(text)).filter(Boolean);
  const deck = plain(data.subheadline);
  const label = (index:number,x:number,y:number,width:number,height:number,size:number,lines=1,fill:string=C.ink) => {
    const style={...headingStyle,fill,fontSize:size*sx,align:((number===4||number===5||number===9)&&index===2?"left":number===7&&index===2?"right":headingStyle.align) as ArticleTextStyle["align"]};
    const preferred=topics[index]||deck||"",limit=width*sx*lines*1.8;
    const text=measure(preferred,style)<=limit ? preferred : topics.filter(t=>measure(t,style)<=limit).sort((a,b)=>measure(b,style)-measure(a,style))[0]||preferred;
    textBlocks.push(block(text,r(x,y,width,height),style,lines));
  };
  // The bridge deck wraps around two bullet positions. Split each real
  // article phrase across its unequal source fragments instead of squeezing
  // a complete summary into the short continuation beside the second bullet.
  const deckFragments = (index:number,first:ShabdRect,second:ShabdRect) => {
    const style={...headingStyle,fill:C.ink,fontSize:18.101*sx};
    const preferred=topics[index]||deck||"",limit=(first.width+second.width)*sx*1.8;
    const text=measure(preferred,style)<=limit?preferred:topics.filter(t=>measure(t,style)<=limit).sort((a,b)=>measure(b,style)-measure(a,style))[0]||preferred;
    const words=text.split(/\s+/u).filter(Boolean);
    let split=words.length,best=-1;
    for(let at=1;at<words.length;at++){
      const score=Math.min(1,first.width*sx/Math.max(1,measure(words.slice(0,at).join(" "),style)),second.width*sx/Math.max(1,measure(words.slice(at).join(" "),style)));
      if(score>=best){best=score;split=at;}
    }
    for(const [rect,chunk] of [[first,words.slice(0,split).join(" ")],[second,words.slice(split).join(" ")]] as const)
      textBlocks.push(block(chunk,r(rect.x,rect.y,rect.width,rect.height),style,1));
  };
  const overlayPanels: ShabdRect[] = [];
  if(number===1){
    body(26.31,270.66,138,hasImage?94.7:397.17,11.062,11.419);
    if(hasImage)body(26.31,450,138,217.83,11.062,11.419);
  }
  if(number===2){
    body(26.82,721.34,136.28,hasImage?124.3:397.17,11.062,11.419);
    if(hasImage)body(26.82,938,136.28,180.51,11.062,11.419);
  }
  if(number===3){
    label(0,206,270,256,18,18.101);
    body(189.62,hasImage?429:291.195,145.54,hasImage?189.49:327.295);
    label(1,350,429,113,54,19.603,3);
    body(348.02,485,116.65,136.24,11.062,11.419); stream("side");
  }
  if(number===4){
    label(0,517,342,185.4,20,18.101);
    label(1,717,342,178.3,20,18.101);
    body(481.08,368.08,99.94,189.51);
    for(const x of [592.95,704.82])body(x,hasImage?474.23:368.08,99.89,hasImage?82.82:188.97);
    label(2,821.399,367,94.001,55,19.603,3);
    body(821.399,424,94.53,124.92,11.062,11.419); stream("side");
    label(3,481,562,434,19,19.603);
    body(480.9,583,433.82,32.91,11.062,11.419); stream("lower");
  }
  if(number===5){
    label(0,216.28,790,212.24,20,18.101);
    label(1,443.144,790,228.064,20,18.101);
    body(200.48,817.22,156.84,153.89);
    body(369.25,hasImage?925.3:813.515,156.84,hasImage?47.2:158.985);
    label(2,542.825,816,132.785,55,19.603,3);
    body(542.825,873,133.585,239.25,11.062,11.419); stream("side");
    label(3,202,986,320,18,19.603);
    body(hasImage?326.1:198.5,1007.47,hasImage?198.19:325.79,77.57,11.062,11.419); stream("lower");
    body(198.5,1088,325.79,31.28,11.062,11.419); stream("lower");
  }
  if(number===6){
    deckFragments(0,{x:721.332,y:704,width:193.714,height:18},{x:708.812,y:723,width:51.606,height:18});
    deckFragments(1,{x:775.07,y:723,width:136.563,height:18},{x:756.188,y:742,width:108.024,height:18});
    body(702.48,hasImage?874.52:763.514,120.73,hasImage?249.09:360.096);
    label(2,833.221,859,83.635,72,19.603,4);
    body(832.139,934,85.09,192.8,11.062,11.419); stream("side");
    if(hasImage)overlayPanels.push(r(P.bridge.x,P.bridge.y,P.bridge.width,P.bridge.height));
  }
  if(number===7){
    label(0,65.319,1193,175.28,18,18.101);
    label(1,255.264,1193,171.99,18,18.101);
    body(16.193,1217.83,88.13,248.89);
    for(const x of [116.21,216.26])body(x,hasImage?1347.59:1220.464,88.09,hasImage?118.45:245.576);
    label(2,320,1218,140.43,36,19.603,2);
    body(318.371,1256,142.12,215.75,11.062,11.419,"right"); stream("side");
  }
  if(number===8)body(473.702,1207.85,101.083,260.77);
  if(number===9){
    label(0,600,1228,305,18,18.101);
    label(1,594,1252,318,17,18.101);
    for(const x of [588.101,695.57])body(x,hasImage?1376.17:1275.023,95.65,hasImage?94.51:195.657);
    label(2,802.127,1279,114.94,36,19.603,2);
    body(802.127,1317,114.94,147.14,11.062,11.419); stream("side");
  }
  const image: ArticleLayout["image"] = hasImage ? { ...r(slot.image!.x, slot.image!.y, slot.image!.width, slot.image!.height),
    fill: "transparent", strokeWidth: 0, crop: box.imageCrop,
    sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined } : null;

  const insetImage = hasImage && number===5 ? { ...image!, ...r(I.x,I.y,I.width,I.height) } : null;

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
    return { ...rect, style: columnStyle, id: `shabd-page1-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length,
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
    shabdPage1: { slotNumber: number, hasSubheadline: false, textBlocks, overlayPanels, insetImage },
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
