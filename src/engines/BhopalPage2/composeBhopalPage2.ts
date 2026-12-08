import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { findPreviousSentenceBoundary } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import type { ArticleBoxModel, ArticleData, ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, ArticleLayoutBodyColumn, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import { BHOPAL_PAGE2_COLORS as C, BHOPAL_PAGE2_SLOTS, mm, type ReferenceRect } from "./BhopalPage2Geometry";

type Box = ArticleBoxModel & Partial<StoryImageSettings> & Partial<StoryTypographySettings> & { contentLanguage?: "hindi" | "english" };
const plain = (value: Parameters<typeof richTextToPlainText>[0]) => richTextToPlainText(value).replace(/\s+/gu, " ").trim();
const width = (text: string, style: ArticleTextStyle) => measureTextWidth({ text, fontFamily: style.fontFamily, fontSize: style.fontSize, fontStyle: style.fontStyle });

export function wrapReferenceText(text: string, available: number, style: ArticleTextStyle): string[] {
  const words = text.trim().split(/\s+/u).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && width(candidate, style) > available) { lines.push(line); line = word; }
    else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

function textBlock(text: string, rect: ReferenceRect, style: ArticleTextStyle, maxLines?: number, preserveFontSize = false): ArticleLayoutTextBlock {
  let fitted = { ...style };
  let wrapped = text ? wrapReferenceText(text, rect.width, fitted) : [];
  if (maxLines) {
    for (let step = 0; wrapped.length > maxLines && step < 65; step++) {
      fitted = { ...fitted, fontSize: fitted.fontSize * 0.98 };
      wrapped = wrapReferenceText(text, rect.width, fitted);
    }
  }
  if (preserveFontSize) fitted = { ...fitted, fontSize: style.fontSize };
  const advance = fitted.fontSize * fitted.lineHeight;
  const lines: ArticleLayoutTextLine[] = wrapped.map((text, i) => {
    const measured = width(text, fitted);
    // Font substitutions must never push a word outside its measured frame.
    const scaleX = Math.min(1, rect.width / Math.max(1, measured));
    const renderedWidth = measured * scaleX;
    const x = rect.x + (fitted.align === "center" ? (rect.width - renderedWidth) / 2 : 0);
    return { x, y: rect.y + i * advance, width: rect.width, height: advance, text, style: { ...fitted, align: "left" }, scaleX, measuredWidth: measured, renderedWidth };
  });
  return { ...rect, frameBounds: { ...rect }, referenceLineBudget: maxLines, referenceLineAdvance: advance, text, wrappedLines: wrapped, lineCount: wrapped.length, height: wrapped.length * advance,
    style: fitted, overflow: false, lineBoxes: lines };
}

/** Independent composition path: no existing inside/front spacing rule is changed. */
export function composeBhopalPage2(box: Box, data: ArticleData, base: ArticleLayout, slotNumber: number): ArticleLayout {
  const slot = BHOPAL_PAGE2_SLOTS.find(s => s.number === slotNumber)!;
  if (!slot) return base;
  const sx = box.width / mm(slot.width), sy = box.height / mm(slot.height);
  const r = (x: number, y: number, w: number, h: number): ReferenceRect => ({ x: mm(x) * sx, y: mm(y) * sy, width: mm(w) * sx, height: mm(h) * sy });
  const english = box.contentLanguage === "english";
  const bodyStyle: ArticleTextStyle = { fill: C.ink, fontFamily: english ? 'Tinos, "Times New Roman", serif' : '"Cliff Noto Serif Devanagari", serif', fontSize: (box.bodyFontSize || 11) * sx, lineHeight: box.bodyLineHeight || 11.5 / 11, align: "left", fontStyle: "normal" };
  const titleStyle: ArticleTextStyle = { ...bodyStyle, fill: data.headlineColor || C.ink, fontFamily: english ? 'Tinos, "Times New Roman", serif' : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: (box.headlineFontSize || slot.headlineSize) * sx, lineHeight: box.headlineLineHeight || 1, fontStyle: "bold", align: "center" };
  if (slotNumber === 2) {
    bodyStyle.fontSize = 20 * sx; bodyStyle.lineHeight = 1.05;
    if (!english) bodyStyle.fontFamily = '"Cliff Noto Serif Devanagari ExtraCondensed", serif';
    titleStyle.fontFamily = bodyStyle.fontFamily; titleStyle.fontStyle = "normal";
  }
  const empty = textBlock("", r(0, 0, 0, 0), bodyStyle);
  let headRect = r(1, 0.5, slot.width - 2, 20);
  let headLines = slot.headlineLines;
  let subheadline = empty;
  let strap: ArticleLayout["strap"] = null;
  let image = slot.image && box.imageEnabled !== false ? {
    ...r(slot.image.x - slot.x, slot.image.y - slot.y, slot.image.width, slot.image.height),
    id: "bhopal-photo", type: "image" as const, fill: "transparent", strokeWidth: 0,
    crop: box.imageCrop, sourceAspectRatio: box.sourceWidth && box.sourceHeight ? box.sourceWidth / box.sourceHeight : undefined,
  } : null;
  if (slotNumber === 1) headRect = r(0, 0, 41.12, 17);
  if (slotNumber === 2) {
    headRect = r(7, 28.5, 32.5, 25);
    subheadline = textBlock(plain(data.subheadline), r(7,53.5,32.5,29), { ...bodyStyle,align:"left" }, 4, true);
  }
  if (slotNumber === 4) {
    headRect = r(2, 12.7, 278, 16);
    const text = plain(data.kicker?.text || data.subheadline);
    const block = textBlock(text, r(54.8, 1.8, 223.5, 8.5), { ...titleStyle, fill: C.intro, fontSize: 22.51 * sx }, 1, true);
    strap = { ...block, textBlock: block, fill: "transparent", cornerRadius: 0, padding: 0 };
  }
  if (slotNumber === 5) {
    headRect = r(45, 0.6, 152.77, 32);
    subheadline = textBlock(plain(data.subheadline), r(0.5, 0, 40.5, 31), { ...titleStyle, fontSize: (box.subheadlineFontSize || 20) * sx, fontStyle: "normal", lineHeight: 1.15 }, 4, true);
  }
  if (slotNumber === 6) headRect = r(1, 0.4, image ? 50.5 : 93.75, 16);
  if (slotNumber === 7) headRect = r(1.63, 0, 91.9, 6.56);
  if ([8, 9].includes(slotNumber)) headRect = r(2, 2.3, slot.width - 4, 15);
  if (slotNumber === 10) headRect = r(0.5, 0.5, 77.48, 26.5);
  if (slotNumber === 11) headRect = r(1, 1, 76.3, 14);
  if (slotNumber === 12) headRect = r(1, 0, 199.9, 12);
  if (slotNumber === 15) headRect = r(0.5, 9.5, 159.52, 12);
  if (slotNumber === 16) headRect = r(1.5, 1, 157.72, 20);
  const headline = textBlock(plain(data.headline), headRect, { ...titleStyle, ...(slotNumber === 8 ? { lineHeight: 18 / 22 } : {}), ...(slotNumber === 7 ? { fill: C.paper, fontSize: 16 * sx } : {}) }, headLines, true);
  let bodyTop = Math.max(headline.y + headline.height + mm(1) * sy, mm(slotNumber === 4 ? 29.2 : slotNumber === 15 ? 21.3 : 0) * sy);
  let byline = empty;
  const portraitSource = slotNumber === 4 ? data.editorPortraitUrl?.trim() : "";
  const portrait = portraitSource ? r(1.79,29.13,24.13,33.65) : undefined;
  let caption: ArticleLayout["caption"] = null;
  const imageBottom = image ? image.y + image.height : 0;
  if (image && data.caption?.enabled && plain(data.caption.text)) {
    const block = textBlock(plain(data.caption.text), { x: image.x, y: imageBottom + mm(0.4) * sy, width: image.width, height: mm(8) * sy }, { ...bodyStyle, fontSize: 9.5 * sx, lineHeight: 1.05 }, 2);
    caption = { ...block, textBlock: block, creditBlock: null, sourceBlock: null, position: "below-image", creditPosition: "below-caption" };
  }
  const photoEnd = imageBottom + (caption ? caption.height + mm(0.8) * sy : 0);
  if (portrait) {
    byline = textBlock([data.author,data.location].filter(Boolean).join(", "), r(1.79,64.1,24.13,20), { ...bodyStyle,fontSize:10*sx,lineHeight:1.08 }, 5);
  } else if (image && [5,10].includes(slotNumber) && data.author) {
    byline = textBlock([data.author,data.location].filter(Boolean).join(", "), {
      x:image.x,y:photoEnd+mm(1)*sy,width:mm(slotNumber===5?46.58:36.63)*sx,height:mm(5)*sy,
    }, { ...bodyStyle,fontSize:10*sx,lineHeight:1 }, 1);
  }
  const belowPhoto = byline.lineCount && !portrait ? Math.max(photoEnd,byline.y+byline.height) : photoEnd;
  const bodyRects: ReferenceRect[] = [];
  const addColumns = (rect: ReferenceRect, count: number, gapMm = 3) => {
    const gap = mm(gapMm) * sx, w = (rect.width - gap * (count - 1)) / count;
    for (let c = 0; c < count; c++) bodyRects.push({ x: rect.x + c * (w + gap), y: rect.y, width: w, height: rect.height });
  };
  // Column fragments flow in reading order. Photographs are subtracted rather
  // than leaving blank rectangles when an article has no photograph.
  const subtractPhoto = (rect: ReferenceRect, photo: ReferenceRect | null) => {
    if (!photo || rect.x >= photo.x + photo.width || rect.x + rect.width <= photo.x || rect.y >= photo.y + photo.height || rect.y + rect.height <= photo.y) { bodyRects.push(rect); return; }
    const gap = mm(1.2) * sy;
    if (photo.y - gap > rect.y) bodyRects.push({ ...rect, height: photo.y - gap - rect.y });
    const from = Math.max(rect.y, photo.y), to = Math.min(rect.y + rect.height, photo.y + photo.height + gap);
    if (photo.x - mm(1) * sx - rect.x > mm(10)) bodyRects.push({ x: rect.x, y: from, width: photo.x - mm(1) * sx - rect.x, height: to - from });
    if (rect.x + rect.width - photo.x - photo.width - mm(1) * sx > mm(10)) bodyRects.push({ x: photo.x + photo.width + mm(1) * sx, y: from, width: rect.x + rect.width - photo.x - photo.width - mm(1) * sx, height: to - from });
    if (to < rect.y + rect.height) bodyRects.push({ ...rect, y: to, height: rect.y + rect.height - to });
  };
  if (slotNumber === 1) {
    bodyTop = mm(61.5) * sy; // exact static devotional artwork ends at 93.56 mm
    addColumns({ x: 0, y: bodyTop, width: box.width, height: box.height - bodyTop }, 1);
  } else if (slotNumber === 5) {
    if (image) {
      const firstTop=Math.max(mm(107.08)*sy,belowPhoto+mm(1)*sy);
      const secondTop=Math.max(mm(98.97)*sy,photoEnd+mm(.5)*sy);
      bodyRects.push({ ...r(.12,0,46.58,0), y:firstTop,height:box.height-firstTop });
      bodyRects.push({ ...r(51.7,0,46.55,0), y:secondTop,height:box.height-secondTop });
    } else {
      const top=Math.max(bodyTop,subheadline.height+mm(1)*sy);
      addColumns({ x:0,y:top,width:mm(97.53)*sx,height:box.height-top },2,5);
    }
  } else if (slotNumber === 6) {
    addColumns({ x: mm(1) * sx, y: bodyTop, width: mm(image ? 50.5 : 93.75) * sx, height: box.height - bodyTop - mm(1) * sy }, 1);
  } else if (slotNumber === 10 && image) {
    const firstTop=Math.max(mm(73.13)*sy,belowPhoto+mm(1)*sy);
    const secondTop=Math.max(mm(65.3)*sy,photoEnd+mm(.5)*sy);
    bodyRects.push({ ...r(.12,0,36.63,0),y:firstTop,height:box.height-firstTop-mm(1)*sy });
    bodyRects.push({ ...r(41.77,0,36.6,0),y:secondTop,height:box.height-secondTop-mm(1)*sy });
  } else if (slotNumber === 7) {
    bodyTop = image ? photoEnd + mm(0.5) * sy : Math.max(bodyTop, mm(7) * sy);
    addColumns({ x: mm(1.6) * sx, y: bodyTop, width: mm(91.9) * sx, height: box.height - bodyTop - mm(1) * sy }, 1);
  } else {
    if (slotNumber === 2) bodyTop = Math.max(subheadline.y + subheadline.height + mm(1.5) * sy, mm(83) * sy);
    if (slotNumber === 4) bodyTop = mm(29.2) * sy;
    if (slotNumber === 10) bodyTop = image ? belowPhoto + mm(1.5) * sy : bodyTop;
    if (slotNumber === 12) bodyTop = mm(12.25) * sy;
    const left = slotNumber === 2 ? mm(7) * sx : slotNumber === 4 ? mm(2.12) * sx : [8, 9, 11, 13, 14, 16].includes(slotNumber) ? mm(1.5) * sx : 0;
    const count = slotNumber === 4 ? 5 : slotNumber === 12 ? 3 : slot.columns;
    const gap = mm(slotNumber === 4 ? 4.8 : slotNumber === 9 ? 2.5 : 4.5) * sx;
    const contentWidth = box.width - left - (slotNumber === 2 ? mm(1.4) * sx : slotNumber === 4 ? mm(.8) * sx : left);
    // The lower wide story has a wide photo followed by two narrow text columns.
    if (slotNumber === 12 && image) {
      addColumns({ x: mm(87) * sx, y: bodyTop, width: box.width - mm(87) * sx, height: box.height - bodyTop }, 2, 3);
    } else {
      const cw = (contentWidth - gap * (count - 1)) / count;
      for (let c = 0; c < count; c++) {
        const start = bodyRects.length;
        subtractPhoto({ x: left + c * (cw + gap), y: bodyTop, width: cw, height: box.height - bodyTop - mm(1) * sy }, image ? { ...image, height: photoEnd - image.y } : null);
        if (portrait) {
          const fragments = bodyRects.splice(start);
          for (const fragment of fragments) subtractPhoto(fragment,{ ...portrait,height:box.height-portrait.y });
        }
      }
    }
  }
  const bodyText = plain(data.body);
  const words = bodyText.split(/\s+/u).filter(Boolean);
  let cursor = 0;
  const columns: ArticleLayoutBodyColumn[] = bodyRects.filter(a => a.height >= bodyStyle.fontSize * bodyStyle.lineHeight && a.width > 0).map((rect, index) => {
    const advance = bodyStyle.fontSize * bodyStyle.lineHeight;
    const capacity = Math.floor(rect.height / advance);
    const lines: ArticleLayoutTextLine[] = [];
    for (let row = 0; row < capacity && cursor < words.length; row++) {
      const first = cursor;
      let text = words[cursor++];
      while (cursor < words.length && width(`${text} ${words[cursor]}`, bodyStyle) <= rect.width) text += ` ${words[cursor++]}`;
      const measured = width(text, bodyStyle);
      const sentenceEnd = /[।.!?][”’"']?$/u.test(text);
      const justify = cursor < words.length && !sentenceEnd;
      const line: ArticleLayoutTextLine = { x: rect.x, y: rect.y + row * advance, width: rect.width, height: advance, text, style: bodyStyle, justify, measuredWidth: measured, renderedWidth: justify ? rect.width : Math.min(measured, rect.width), scaleX: Math.min(1, rect.width / Math.max(1, measured)) };
      // Positioned words preserve justification in both the native canvas and
      // exported PDF, without stretching the Hindi letterforms.
      if (justify && cursor - first > 1) {
        const ws = words.slice(first, cursor), natural = ws.map(w => width(w, bodyStyle));
        const spacing = Math.max(0, (rect.width - natural.reduce((a,b) => a+b,0)) / (ws.length - 1));
        let x = rect.x;
        line.segments = ws.map((text,i) => { const seg = { x, y: line.y, width: natural[i], height: advance, text, style: bodyStyle, measuredWidth: natural[i], constrainWidth: true }; x += natural[i] + spacing; return seg; });
      }
      lines.push(line);
    }
    return { ...rect, style: bodyStyle, id: `bhopal-body-${index}`, columnIndex: index, capacity, assignedLineCount: lines.length, remainingCapacity: capacity-lines.length, lines, lineCount: lines.length, overflow: false };
  });
  // Use the existing sentence-boundary rules (including abbreviations and
  // decimals). Never append punctuation to a fragment or modify source copy.
  if (cursor < words.length) {
    const visibleText=columns.flatMap(c=>c.lines.map(l=>l.text)).join(" ");
    const end=findPreviousSentenceBoundary(bodyText,visibleText.length-1,{language:english?"english":"hindi"});
    if(end>=0&&end<visibleText.length-1){
      let remaining=end+1;
      for(const column of columns){
        const kept:ArticleLayoutTextLine[]=[];
        for(const line of column.lines){
          if(remaining<=0)break;
          if(remaining>=line.text.length){kept.push(line);remaining-=line.text.length+1;}
          else{
            const text=line.text.slice(0,remaining).trim();
            if(text)kept.push({...line,text,justify:false,segments:undefined,measuredWidth:width(text,line.style),renderedWidth:width(text,line.style)});
            remaining=0;
          }
        }
        column.lines=kept;column.lineCount=kept.length;column.assignedLineCount=kept.length;column.remainingCapacity=column.capacity-kept.length;
      }
      // Keep the reference leading in the final column; stretching it
      // independently makes its rows drift against adjacent columns.

    }
  }
  const visible = columns.reduce((n,c) => n+c.lineCount,0);
  const capacity = columns.reduce((n,c) => n+c.capacity,0);
  const fill = capacity ? visible / capacity * 100 : 100;
  const imageArea = image ? image.width * image.height : 0;
  const textArea = columns.reduce((sum,c)=>sum+c.lines.reduce((n,l)=>n+l.width*l.height,0),0);
  const area = Math.max(1,box.width*box.height);
  return { ...base, headline, subheadline, strap, kicker: null, byline, image,
    caption, inlineSubheadline: null, subheadlineBackground: null, factBox: null, pullQuote: null, editorialFloatImage: null,
    bhopalPage2: { slotNumber, portrait, portraitSource },
    containerStyles: { ...base.containerStyles!, article: { ...base.containerStyles!.headline, containerBackgroundColor: "transparent", containerBorderWidth: 0, containerBorderRadius: 0 } },
    body: { ...base.body, x: 0, y: bodyTop, width: box.width, height: Math.max(0,box.height-bodyTop), text: bodyText,
      wrappedLines: columns.flatMap(c=>c.lines.map(l=>l.text)), columns, lineCount: visible, remainingLineCount: 0, overflow: false, dropCap: null },
    metrics: { ...base.metrics, headlineLines: headline.lineCount, bodyLines: visible, visibleLines: visible, hiddenLines: 0, overflow: false,
      bodyFillPercent: fill, bodyWhitespacePercent: 100-fill, fillPercentage: fill, whitespacePercentage: 100-fill, overflowPercentage: 0, fitStatus: fill>90 ? "PERFECT" : fill>75 ? "GOOD" : "NEEDS_FIT",
      storyDensityPercent:Math.min(100,(textArea+imageArea+headline.width*headline.height)/area*100),
      imageCoveragePercent:imageArea/area*100,textCoveragePercent:textArea/area*100,
      columnCount:columns.length,usedColumns:columns.filter(c=>c.lines.length).length,unusedColumns:columns.filter(c=>!c.lines.length).length,
      headlineRenderedLines: headline.wrappedLines, headlineChosenCandidate: headline.wrappedLines, headlineOriginal: plain(data.headline),
      imageHeight: image?.height ?? 0, compositionPasses: 1 },
  };
}
