import { referenceArtworkParts } from "./ReferenceArtwork";
import { finishReferenceBodyTypography } from "./ReferenceBodyTypography";
import { fitReferenceHeadline } from "./ReferenceHeadlineFit";
import { normalizeRichText, richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { resolveRichTextSpanStyle } from "@/engines/RichText/RichTextTypographyEngine";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { resolveNewspaperCanvasFontStyle } from "@/engines/FontManager/FontManagerEngine";
import { findNextSentenceBoundary, findPreviousSentenceBoundary, isSentenceBoundaryAt } from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import { createParagraphLayoutBounds } from "@/engines/ParagraphTypography/ParagraphTypographyEngine";
import type { ArticleBoxModel, ArticleCompositionSettings, ArticleData, ArticleLayout, ArticleLayoutBodyColumn, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, ObjectContainerStyle, StoryFrame, StoryImageSettings, StoryTypographySettings } from "@/types/editor";
import type { RichTextContent, RichTextSpan } from "@/types/RichText";
import { referenceImageParts, referencePayload, referenceTextBlocks } from "./ReferenceEditingModel";
import { bodyTypographySafety } from "@/engines/TypographyEngine/TypographyLimits";
import { describeReferenceStreams, referenceColumnStream, refreshReferenceStreams } from "./ReferenceBodyStreams";

type Box = ArticleBoxModel & Partial<StoryTypographySettings> & Partial<StoryImageSettings> & { contentLanguage?: string };
type Word = { text: string; start: number; end: number; paragraph: number; breakBefore: boolean; style: ArticleTextStyle; span?: RichTextSpan; joined?: boolean };
const width = (text: string, style: ArticleTextStyle) => (measureTextWidth({ text, fontFamily: style.fontFamily, fontSize: style.fontSize, fontStyle: style.fontStyle }) + Math.max(0, [...text].length - 1) * (style.letterSpacing ?? 0)) * (style.referenceHorizontalScale ?? 1);
const hasField = (data: ArticleData, field: string) => data.referenceEdits?.fields.includes(field) ?? false;

export function referenceBaseBox<T extends Box>(box: T, data: ArticleData): T {
  const baseline = data.referenceEdits?.baseline;
  if (!baseline) return box;
  const reset: Record<string, unknown> = {};
  for (const field of data.referenceEdits!.fields) if (field.startsWith("type.")) {
    const key = field.slice(5);
    const original = baseline.type?.[key as keyof StoryFrame] ?? baseline[key as "headlineFontSize" | "subheadlineFontSize" | "bodyFontSize"];
    if (original !== undefined) reset[key] = original;
  }
  return Object.keys(reset).length ? { ...box, ...reset } : box;
}

function editedStyle(box: Box, data: ArticleData, kind: "headline" | "subheadline" | "body", initial: ArticleTextStyle): ArticleTextStyle {
  const style = { ...initial }, t = data.typography;
  if (kind === "headline" && hasField(data, "type.headlineFontFamily") && box.headlineFontFamily) {
    style.fontFamily = box.headlineFontFamily;
    style.fontStyle = resolveNewspaperCanvasFontStyle(style.fontFamily, box.headlineWeight ?? style.fontStyle);
  }
  if (data.referenceEdits?.geometry) style.fontSize *= data.referenceEdits.geometry.width / box.width;
  const fontKey = `${kind}FontSize` as const, leadingKey = `${kind}LineHeight` as const;
  const baseline = data.referenceEdits?.baseline;
  if (box.fontSizeOverrides?.[kind] !== undefined) style.fontSize = box.fontSizeOverrides[kind]!;
  else if (hasField(data, `type.${fontKey}`) && box[fontKey] && baseline?.[fontKey]) style.fontSize *= box[fontKey]! / baseline[fontKey];
  if (hasField(data, `type.${leadingKey}`) || hasField(data, `type.${kind}LeadingValue`) || hasField(data, `type.${kind}LineHeightMode`)) style.lineHeight = box[leadingKey] || style.lineHeight;
  if (kind !== "body" && hasField(data, `type.${kind}Weight`)) style.fontStyle = String(box[`${kind}Weight`] || "700");
  if (kind === "body" && data.referenceEdits?.horizontalScaleFontSize?.body !== undefined &&
      box.fontSizeOverrides?.body === undefined && !hasField(data, "type.bodyFontSize")) style.fontSize = data.referenceEdits.horizontalScaleFontSize.body;
  if (kind === "body" && data.referenceEdits?.horizontalScale?.body !== undefined) style.referenceHorizontalScale = data.referenceEdits.horizontalScale.body / 100;
  const u = (name: string) => hasField(data, `data.typography.${name}`);
  if (u(`${kind}Alignment`)) style.align = t[`${kind}Alignment`];
  if (u(`${kind}Tracking`) || u(`${kind}LetterSpacing`)) style.letterSpacing = (t[`${kind}LetterSpacing`] || 0) + (t[`${kind}Tracking`] || 0) * style.fontSize / 1000;
  if (u("wordSpacing")) style.wordSpacing = t.wordSpacing;
  if (kind === "headline" && hasField(data, "data.headlineColor") && data.headlineColor) style.fill = data.headlineColor;
  return style;
}

function wordsOf(content: RichTextContent, base: ArticleTextStyle, data?: ArticleData): Word[] {
  const spans = normalizeRichText(content).spans, result: Word[] = [];
  let offset = 0, paragraph = 0, pendingBreak = false;
  for (const span of spans) {
    for (const match of span.text.matchAll(/\s+|\S+/gu)) {
      if (/^\s+$/u.test(match[0])) { if (match[0].includes("\n")) { paragraph += (match[0].match(/\n/g) || []).length; pendingBreak = true; } continue; }
      let style = resolveRichTextSpanStyle(base, span);
      if (span.bold === false || span.italic === false) {
        if (span.bold === false && span.fontWeight === undefined) style.fontStyle = (style.fontStyle || "normal").replace(/bold|[7-9]00/g, "400");
        if (span.italic === false) style.fontStyle = (style.fontStyle || "normal").replace(/italic/g, "");
      }
      style = { ...style, letterSpacing: span.characterSpacing ?? style.letterSpacing,
        referenceHorizontalScale: (span.horizontalScale !== undefined ? span.horizontalScale / 100 : 1) * (base.referenceHorizontalScale ?? 1), referenceVerticalScale: span.verticalScale !== undefined ? span.verticalScale / 100 : base.referenceVerticalScale ?? 1 };
      if (span.smallCaps) style = { ...style, fontSize: style.fontSize * .85 };
      if (span.superscript || span.subscript) style = { ...style, fontSize: style.fontSize * .7 };
      if (data) {
        const p = data.bodyParagraphs?.[paragraph]?.formatting;
        if (p) {
          const edited = (k: string) => hasField(data, `data.bodyParagraphs.${paragraph}.${k}`);
          if (edited("fontSize")) style.fontSize = p.fontSize;
          if (edited("fontFamily")) style.fontFamily = p.fontFamily;
          if (edited("fontWeight")) style.fontStyle = String(p.fontWeight);
          if (edited("color")) style.fill = p.color;
          if (edited("alignment")) style.align = p.alignment;
          if (edited("tracking") || edited("characterSpacing")) style.letterSpacing = p.characterSpacing + p.tracking * style.fontSize / 1000;
          if (edited("horizontalScale")) style.referenceHorizontalScale = p.horizontalScale / 100;
          if (edited("verticalScale")) style.referenceVerticalScale = p.verticalScale / 100;
          if (edited("leadingValue") || edited("leadingMode")) style.lineHeight = p.leadingMode === "percentage" ? p.leadingValue / 100 : p.leadingValue / style.fontSize;
        }
      }
      result.push({ text: span.smallCaps ? match[0].toLocaleUpperCase() : match[0], start: offset + match.index!, end: offset + match.index! + match[0].length, paragraph, breakBefore: pendingBreak, style, span, joined: !pendingBreak && result.at(-1)?.end === offset + match.index! });
      pendingBreak = false;
    }
    offset += span.text.length;
  }
  return result;
}

function makeLine(words: Word[], rect: { x: number; y: number; width: number }, last: boolean, defaultAlign?: ArticleTextStyle["align"]): ArticleLayoutTextLine {
  const style = words[0].style, align = style.align ?? defaultAlign ?? "left";
  const widths = words.map(w => width(w.text, w.style));
  const gaps = words.slice(1).filter(w => !w.joined).length;
  const space = width(" ", style) + (style.wordSpacing || 0), natural = widths.reduce((a, b) => a + b, 0) + space * gaps;
  const scaleX = Math.min(1, rect.width / Math.max(.001, natural));
  const justify = align === "justify" && !last && gaps > 0;
  const gap = justify ? Math.min(Math.max(space, (rect.width - widths.reduce((a, b) => a + b, 0)) / gaps), Math.max(space * 2.5, style.fontSize * .65)) : space;
  const rendered = (widths.reduce((a, b) => a + b, 0) + gap * gaps) * scaleX;
  let x = rect.x + (align === "center" ? (rect.width - rendered) / 2 : align === "right" ? rect.width - rendered : 0);
  const height = Math.max(...words.map(w => w.style.fontSize * (w.style.referenceVerticalScale ?? 1)));
  const segments = words.map((w, i) => {
    const segment = { referenceWordStart: !w.joined, x, y: rect.y, width: widths[i] * scaleX, height, text: w.text, measuredWidth: widths[i], renderedWidth: widths[i] * scaleX, scaleX, style: w.style };
    x += (widths[i] + (words[i + 1] && !words[i + 1].joined ? gap : 0)) * scaleX;
    return segment;
  });
  return { ...rect, text: words.map((w, i) => (i && !w.joined ? " " : "") + w.text).join(""), height, style, segments, justify, scaleX, measuredWidth: natural, renderedWidth: rendered, paragraphIndex: words[0].paragraph, referenceEdited: true };
}

const hasJoinedSpans = (content: RichTextContent) => wordsOf(content, { fill: "#000", fontFamily: "serif", fontSize: 11, lineHeight: 1 }).some(w => w.joined);
const hasMetricSpans = (content: RichTextContent) => normalizeRichText(content).spans.some(span => ["fontSize", "fontWeight", "bold", "italic", "characterSpacing", "horizontalScale", "verticalScale", "superscript", "subscript", "smallCaps"].some(key => (span as unknown as Record<string, unknown>)[key] !== undefined));
function decorateLines(lines: ArticleLayoutTextLine[], content: RichTextContent, fitHeight: boolean, base?: ArticleTextStyle): ArticleLayoutTextLine[] {
  const source = wordsOf(content, base ?? lines[0]?.style ?? { fill: "#231F20", fontFamily: "serif", fontSize: 11, lineHeight: 1 });
  let cursor = 0;
  return lines.map(line => {
    const tokens = [...line.text.matchAll(/\S+/gu)], scale = line.scaleX ?? 1;
    let x = line.x, segmentOffset = 0;
    const native = (line.segments ?? []).map(part => { const result = { part, start: segmentOffset }; segmentOffset += part.text.length; return { ...result, end: segmentOffset }; });
    const wordSegments = line.segments?.length === tokens.length && line.segments.every((p, i) => p.text === tokens[i][0]);
    const segments = tokens.map((token, i) => {
      const text = token[0], existing = wordSegments ? line.segments![i] : native.find(p => token.index! >= p.start && token.index! < p.end)?.part;
      const match = source.findIndex((word, index) => index >= cursor && word.text === text);
      const word = match >= 0 ? source[match] : undefined;
      if (match >= 0) cursor = match + 1;
      const original = existing?.style ?? line.style, rich = word?.style ?? original, span = word?.span;
      const style = { ...original, fill: span?.color !== undefined || base && base.fill !== line.style.fill ? rich.fill : original.fill,
        opacity: span?.opacity !== undefined ? rich.opacity : original.opacity,
        backgroundColor: span?.backgroundColor !== undefined ? rich.backgroundColor : original.backgroundColor,
        textDecoration: span?.underline !== undefined ? rich.textDecoration : original.textDecoration };
      const natural = width(text, style);
      const part = { x: wordSegments ? existing!.x : x, y: line.y, width: natural * scale, height: line.height, text, measuredWidth: natural, renderedWidth: natural * scale, scaleX: scale, style };
      x += (natural + width(" ", style)) * scale; return part;
    });
    return { ...line, segments, referenceEdited: true, referenceFitHeight: fitHeight };
  });
}

function flow(content: RichTextContent, regions: ArticleLayoutBodyColumn[], baseStyle: ArticleTextStyle, data?: ArticleData, localStyles = false, micro: { fontScale?: number; lineScale?: number; tracking?: number } = {}): ArticleLayoutBodyColumn[] {
  const allWords = wordsOf(content, baseStyle, data);
  const firstNative = regions.find(r => r.style)?.style ?? regions.find(r => r.lines.length)?.lines[0]?.style ?? baseStyle;
  let cursor = 0;
  return regions.map((region, index) => {
    const native = region.style ?? region.lines[0]?.style;
    const local = localStyles && native ? { ...baseStyle, fontFamily: native.fontFamily, fontSize: native.fontSize * baseStyle.fontSize / firstNative.fontSize, lineHeight: baseStyle.lineHeight !== firstNative.lineHeight ? baseStyle.lineHeight : native.lineHeight } : baseStyle;
    const sourceWords = localStyles && native ? wordsOf(content, local, data) : allWords;
    const words = Object.keys(micro).length ? sourceWords.map(word => ({ ...word, style: { ...word.style,
      fontSize: word.style.fontSize * (micro.fontScale ?? 1), lineHeight: word.style.lineHeight * (micro.lineScale ?? 1),
      letterSpacing: (word.style.letterSpacing ?? 0) + (micro.tracking ?? 0) * word.style.fontSize } })) : sourceWords;
    const lines: ArticleLayoutTextLine[] = [];
    let y = region.y;
    while (cursor < words.length) {
      const first = cursor, p = data?.bodyParagraphs?.[words[first].paragraph]?.formatting;
      const changed = (key: string) => data && hasField(data, `data.bodyParagraphs.${words[first].paragraph}.${key}`);
      const left = changed("leftIndent") ? p!.leftIndent : 0, right = changed("rightIndent") ? p!.rightIndent : 0;
      const firstIndent = words[first].breakBefore || first === 0 ? changed("firstLineIndent") ? p!.firstLineIndent : data && hasField(data, "data.typography.firstLineIndent") ? data.typography.firstLineIndent : 0 : 0;
      const lineWidth = Math.max(1, region.width - left - right - firstIndent);
      if (words[first].breakBefore && lines.length) y += changed("spaceBefore") ? p!.spaceBefore : data && hasField(data, "data.typography.paragraphGap") ? data.typography.paragraphGap : 0;
      let total = 0, end = first;
      while (end < words.length) {
        if (end > first && words[end].breakBefore) break;
        const w = width(words[end].text, words[end].style), space = end === first || words[end].joined ? 0 : width(" ", words[end].style) + (words[end].style.wordSpacing || 0);
        let whole = w;
        if (!words[end].joined) for (let next = end + 1; next < words.length && words[next].joined; next++) whole += width(words[next].text, words[next].style);
        if (end > first && !words[end].joined && total + space + whole > lineWidth) break;
        total += space + w; end++;
      }
      const rowWords = words.slice(first, end);
      const height = Math.max(...rowWords.map(w => w.style.fontSize * (w.style.referenceVerticalScale ?? 1)));
      const advance = Math.max(height, ...rowWords.map(w => w.style.fontSize * w.style.lineHeight));
      if (y + height > region.y + region.height + .01) break;
      lines.push(makeLine(rowWords, { x: region.x + left + firstIndent, y, width: lineWidth }, end === words.length || words[end].breakBefore, baseStyle.align));
      cursor = end; y += advance;
      if (cursor < words.length && words[cursor].breakBefore && changed("spaceAfter")) y += p!.spaceAfter;
    }
    return { ...region, columnIndex: index, lines, lineCount: lines.length, capacity: Math.max(lines.length, Math.floor(region.height / Math.max(1, baseStyle.fontSize * baseStyle.lineHeight))), assignedLineCount: lines.length, remainingCapacity: Math.max(0, Math.floor((region.y + region.height - y) / Math.max(1, baseStyle.fontSize * baseStyle.lineHeight))), overflow: cursor < words.length, referenceTextEnd: cursor ? words[cursor - 1].end : 0 };
  });
}

function subtractRect(region: ArticleLayoutBodyColumn, blocker: { x: number; y: number; width: number; height: number }): ArticleLayoutBodyColumn[] {
  if (region.x >= blocker.x + blocker.width || region.x + region.width <= blocker.x || region.y >= blocker.y + blocker.height || region.y + region.height <= blocker.y) return [region];
  const bottom = region.y + region.height, right = region.x + region.width;
  const middleTop = Math.max(region.y, blocker.y), middleBottom = Math.min(bottom, blocker.y + blocker.height);
  const rects = [
    { x: region.x, y: region.y, width: region.width, height: blocker.y - region.y },
    { x: region.x, y: middleTop, width: blocker.x - region.x, height: middleBottom - middleTop },
    { x: blocker.x + blocker.width, y: middleTop, width: right - blocker.x - blocker.width, height: middleBottom - middleTop },
    { x: region.x, y: blocker.y + blocker.height, width: region.width, height: bottom - blocker.y - blocker.height },
  ].filter(r => r.width > 3 && r.height > 3);
  return rects.map((r, i) => ({ ...region, ...r, id: `${region.id}-part-${i}`, lines: [] }));
}

function repartitionColumns(regions: ArticleLayoutBodyColumn[], count: number): ArticleLayoutBodyColumn[] {
  if (!regions.length) return regions;
  const left = Math.min(...regions.map(r => r.x)), right = Math.max(...regions.map(r => r.x + r.width));
  const gutter = count > 1 ? Math.min(8, (right - left) / (count * 10)) : 0, columnWidth = ((right - left) - gutter * (count - 1)) / count;
  const result: ArticleLayoutBodyColumn[] = [];
  for (let c = 0; c < count; c++) {
    const x = left + c * (columnWidth + gutter), end = x + columnWidth;
    const fragments = regions.map(r => ({ ...r, x: Math.max(r.x, x), width: Math.min(r.x + r.width, end) - Math.max(r.x, x) })).filter(r => r.width > 3 && r.height > 3).sort((a, b) => a.y - b.y || a.x - b.x);
    // Join abutting fragments inside a new column, retaining all source holes.
    for (const r of fragments) {
      const last = result.at(-1);
      if (last && last.columnIndex === c && Math.abs(last.x - r.x) < .01 && Math.abs(last.width - r.width) < .01 && r.y <= last.y + last.height + .01) last.height = Math.max(last.y + last.height, r.y + r.height) - last.y;
      else result.push({ ...r, columnIndex: c, id: `reference-column-${c}-${result.length}` });
    }
  }
  return result;
}

function reflowBlock(original: ArticleLayoutTextBlock, content: RichTextContent, style: ArticleTextStyle): ArticleLayoutTextBlock {
  const bounds = original.frameBounds ?? { x: original.x, y: original.y, width: original.width, height: Math.max(original.height, original.style.fontSize * original.style.lineHeight) };
  if (original.referenceLineBudget) {
    const budget = original.referenceLineBudget;
    let words = wordsOf(content, style);
    if (new Set(words.map(w => w.paragraph)).size > budget) words = words.map(w => ({ ...w, breakBefore: false }));
    const wrap = (scale: number) => {
      const rows: Word[][] = []; let row: Word[] = [], total = 0;
      for (let index = 0; index < words.length; index++) {
        const word = words[index], natural = width(word.text, word.style), gap = row.length && !word.joined ? width(" ", word.style) + (word.style.wordSpacing || 0) : 0;
        let whole = natural;
        if (!word.joined) for (let next = index + 1; next < words.length && words[next].joined; next++) whole += width(words[next].text, words[next].style);
        if (row.length && !word.joined && (word.breakBefore || (total + gap + whole) * scale > bounds.width)) { rows.push(row); row = []; total = 0; }
        total += (row.length ? gap : 0) + natural; row.push(word);
      }
      if (row.length) rows.push(row); return rows;
    };
    let lo = 0, hi = 1;
    if (wrap(1).length > budget) for (let i = 0; i < 28; i++) { const probe = (lo + hi) / 2; if (wrap(probe).length <= budget) lo = probe; else hi = probe; }
    else lo = 1;
    const rows = wrap(lo);
    const requested = style.lineHeight !== original.style.lineHeight ? style.fontSize * style.lineHeight : original.referenceLineAdvance ?? style.fontSize * style.lineHeight;
    const advance = Math.min(requested, bounds.height / Math.max(1, rows.length - 1 || 1));
    const height = Math.max(.1, Math.min(advance, bounds.height - Math.max(0, rows.length - 1) * advance));
    const lineBoxes = rows.map((row, i) => {
      const scaled = row.map(word => ({ ...word, style: { ...word.style, referenceHorizontalScale: (word.style.referenceHorizontalScale ?? 1) * lo } }));
      const line = makeLine(scaled, { x: bounds.x, y: bounds.y + i * advance, width: bounds.width }, i === rows.length - 1, style.align);
      return { ...line, height, referenceFitHeight: row.some(w => w.style.fontSize > original.style.fontSize) || height < (original.lineBoxes[0]?.height ?? height) || undefined };
    });
    return { ...original, ...bounds, style, text: richTextToPlainText(content), lineBoxes, wrappedLines: lineBoxes.map(l => l.text), lineCount: lineBoxes.length, height: rows.length ? (rows.length - 1) * advance + height : 0, frameBounds: bounds, overflow: false };
  }
  const region: ArticleLayoutBodyColumn = { ...bounds, height: Math.max(bounds.height, style.fontSize * (style.referenceVerticalScale ?? 1)), id: "reference-text", columnIndex: 0, capacity: 0, assignedLineCount: 0, remainingCapacity: 0, lineCount: 0, lines: [], overflow: false };
  const column = flow(content, [region], style)[0];
  return { ...original, style, text: richTextToPlainText(content), wrappedLines: column.lines.map(l => l.text), lineBoxes: column.lines, lineCount: column.lines.length, height: Math.max(style.fontSize, column.lines.length ? column.lines.at(-1)!.y + column.lines.at(-1)!.height - bounds.y : 0), frameBounds: bounds, overflow: column.overflow };
}

function reflowFramedBlock(original: ArticleLayoutTextBlock, content: RichTextContent, style: ArticleTextStyle, frame: ObjectContainerStyle, keys: string[]): ArticleLayoutTextBlock {
  const changed = (name: keyof ObjectContainerStyle) => keys.includes(name);
  const outer = { ...(original.frameBounds ?? { x: original.x, y: original.y, width: original.width, height: original.height }) };
  if (changed("minimumFrameWidth")) outer.width = Math.max(outer.width, frame.minimumFrameWidth);
  if (changed("minimumFrameHeight")) outer.height = Math.max(outer.height, frame.minimumFrameHeight);
  const padding = (name: "Top" | "Bottom" | "Left" | "Right") => changed(`framePadding${name}`) ? frame[`framePadding${name}`] : changed(`containerPadding${name}`) ? frame[`containerPadding${name}`] : 0;
  const contentBounds = { x: outer.x + padding("Left"), y: outer.y + padding("Top"), width: Math.max(1, outer.width - padding("Left") - padding("Right")), height: Math.max(1, outer.height - padding("Top") - padding("Bottom")) };
  const textStyle = changed("contentHorizontalAlignment") ? { ...style, align: frame.contentHorizontalAlignment } : style;
  const block = reflowBlock({ ...original, ...contentBounds, frameBounds: undefined }, content, textStyle);
  const delta = changed("contentVerticalAlignment") ? frame.contentVerticalAlignment === "bottom" ? contentBounds.height - block.height : frame.contentVerticalAlignment === "middle" ? (contentBounds.height - block.height) / 2 : 0 : 0;
  if (delta > 0) block.lineBoxes = block.lineBoxes.map(line => ({ ...line, y: line.y + delta, segments: line.segments?.map(segment => ({ ...segment, y: segment.y + delta })) }));
  return { ...block, containerStyle: frame, frameBounds: outer };
}

/** The native composer remains the source of geometry and default paint. This
 * adapter runs only after an explicit edit and stays out of all old templates. */
export function finishReferenceComposition(box: Box, data: ArticleData, _settings: ArticleCompositionSettings, layout: ArticleLayout, withoutImage?: () => ArticleLayout, withSourceBody?: (body: ArticleData["body"]) => ArticleLayout): ArticleLayout {
  layout.referenceImageParts = [...referenceImageParts(layout).filter(part => !part.artwork), ...referenceArtworkParts(box, _settings, layout)];
  const edits = data.referenceEdits;
  const source = edits?.mainBodyScoped && edits.sourceBody !== undefined && withSourceBody ? withSourceBody(edits.sourceBody) : layout;
  describeReferenceStreams(layout, data, source);
  if (!edits) {
    layout.headline = fitReferenceHeadline(layout.headline);
    layout.metrics.headlineLines = layout.headline.lineCount;
    return finishReferenceBodyTypography(finishReferenceCopyFit(box, data, layout));
  }
  const fields = edits.fields;
  const originalBodyStyle = layout.body.columns.find(c => referenceColumnStream(c) === "main" && c.lines.length)?.lines[0]?.style ?? layout.body.columns.find(c => referenceColumnStream(c) === "main")?.style;
  const fitHeight = Boolean(layout.shabdPage1 || layout.shabdPage2 || layout.shabdPage3 || layout.shabdPage4 || layout.shabdPage5 || layout.shabdPage6 || layout.shabdPage7 || layout.shabdPage8);
  const affects = (kind: string) => Boolean(edits.geometry) || fields.some(f => f.startsWith(`type.${kind}`) || f === `data.${kind}` || f.startsWith(`data.typography.${kind}`) || f.startsWith(`data.containerStyles.${kind}.`) || (kind === "headline" && f === "data.headlineColor"));
  for (const kind of ["headline", "subheadline"] as const) if (affects(kind) && layout[kind].width > 0) {
    const content = hasField(data, `data.${kind}`) ? data[kind] : layout[kind].text;
    const onlyPaint = richTextToPlainText(content).replace(/\s+/gu, " ").trim() === layout[kind].text.replace(/\s+/gu, " ").trim() && !edits.geometry && fields.filter(f => f.startsWith(`type.${kind}`) || f.startsWith(`data.typography.${kind}`) || f.startsWith(`data.containerStyles.${kind}.`) && /Padding|Alignment|minimum|autoFrame/.test(f)).length === 0 && !hasMetricSpans(content) && !hasJoinedSpans(content);
    const style = editedStyle(box, data, kind, layout[kind].style);
    layout[kind] = onlyPaint ? { ...layout[kind], style, lineBoxes: decorateLines(layout[kind].lineBoxes, content, fitHeight, style) } : reflowBlock(layout[kind], content, style);
    const frameKeys = fields.filter(f => f.startsWith(`data.containerStyles.${kind}.`)).map(f => f.split(".").at(-1)!);
    if (frameKeys.some(key => /Padding|Alignment|minimum|autoFrame/.test(key))) layout[kind] = reflowFramedBlock(layout[kind], content, style, data.containerStyles[kind], frameKeys);
    else if (frameKeys.length) layout[kind].containerStyle = data.containerStyles[kind];
  }
  for (const kind of ["kicker", "strap"] as const) if (hasField(data, `data.${kind}`) && layout[kind]) {
    const label = layout[kind]!;
    label.textBlock = reflowBlock(label.textBlock, data[kind].text, label.textBlock.style);
  }
  if (hasField(data, "data.caption") && layout.caption) {
    const caption = data.caption, original = layout.caption.textBlock;
    layout.caption.textBlock = reflowBlock(original, caption.text, { ...original.style, fontSize: hasField(data, "data.caption.captionStyle.fontSize") ? caption.captionStyle.fontSize : original.style.fontSize, fontStyle: hasField(data, "data.caption.captionStyle.fontWeight") ? String(caption.captionStyle.fontWeight) : original.style.fontStyle, fill: hasField(data, "data.caption.captionStyle.color") ? caption.captionStyle.color : original.style.fill });
    if (layout.caption.creditBlock) layout.caption.creditBlock = reflowBlock(layout.caption.creditBlock, caption.creditText, { ...layout.caption.creditBlock.style, fill: caption.creditStyle.color, fontSize: caption.creditStyle.fontSize, fontStyle: String(caption.creditStyle.fontWeight) });
  }
  const blocks = referenceTextBlocks(layout);
  const payload = referencePayload(layout);
  if (edits.images && payload) {
    const parts = referenceImageParts(layout);
    layout.referenceImageParts = parts.map(part => {
      const edit = edits.images?.[part.key];
      return edit ? { ...part, frame: { ...part.frame, ...edit.rect, crop: edit.crop ?? part.frame.crop }, source: edit.source ?? part.source, hidden: edit.hidden } : part;
    });
    layout.referenceImageOverrides = layout.referenceImageParts.filter(part => edits.images?.[part.key] && (!part.hidden || part.artwork));
    // Edited extra photos are painted once by the common editor/PDF overlay.
    const native = payload as { insetImage?: ArticleLayout["image"]; pictures?: { key: string }[]; portraits?: { key: string }[] };
    if (edits.images.inset && native.insetImage) native.insetImage = null;
    if (native.pictures) native.pictures = native.pictures.filter((_, i) => !edits.images?.[`picture-${i}`]);
    if (native.portraits) native.portraits = native.portraits.filter((_, i) => !edits.images?.[`portrait-${i}`]);
    if (layout.bhopalPage2 && edits.images.portrait) layout.bhopalPage2.portrait = undefined;
  }
  if (payload && "textBlocks" in payload && (edits.text || edits.geometry)) payload.textBlocks = blocks.map((block, index) => {
    const edit = edits.text?.[index];
    if (!edit && !edits.geometry) return block;
    const nativeStyle = edits.geometry ? { ...block.style, fontSize: block.style.fontSize * edits.geometry.width / box.width } : block.style;
    const changed = reflowBlock(block, edit?.content ?? block.text, { ...nativeStyle, ...edit?.style });
    if (edit?.frame) return reflowFramedBlock(changed, edit.content ?? block.text, changed.style, { ...data.containerStyles.subheadline, ...edit.frame }, Object.keys(edit.frame));
    return changed;
  });
  let resizeImage = false;
  if (!layout.image && box.imageEnabled && hasField(data, "image.imageEnabled")) {
    const top = Math.min(box.height - 1, layout.headline.y + layout.headline.height + 4);
    layout.image = { x: 0, y: top, width: Math.max(1, box.width * .6), height: Math.max(1, Math.min(box.imageHeight || box.height * .3, box.height - top)), fill: "transparent", crop: box.imageCrop };
    resizeImage = true;
  }
  if (layout.image && fields.some(f => f.startsWith("image.imageHeight"))) {
    const old = layout.image.height, baseline = edits.baseline?.imageHeight || old;
    const bottomBefore = layout.image.y + old;
    const attached = layout.body.columns.filter(c => referenceColumnStream(c) === "caption" && Math.abs(c.y - bottomBefore) < 24);
    const reserve = Math.max(0, ...attached.map(c => c.y + c.height - bottomBefore));
    let limit = box.height - layout.image.y - reserve;
    for (const block of [...referenceTextBlocks(layout), ...layout.body.columns.filter(c => referenceColumnStream(c) !== "main" && referenceColumnStream(c) !== "caption")]) {
      if (block.y >= bottomBefore && block.x < layout.image.x + layout.image.width && block.x + block.width > layout.image.x) {
        const localReserve = Math.max(0, ...attached.filter(c => c.x < block.x + block.width && c.x + c.width > block.x).map(c => c.y + c.height - bottomBefore));
        limit = Math.min(limit, block.y - layout.image.y - localReserve);
      }
    }
    const height = Math.max(1, Math.min(limit, old * (box.imageHeight || baseline) / baseline));
    const bottom = layout.image.y + old, delta = height - old;
    layout.image = { ...layout.image, height };
    layout.body.columns = layout.body.columns.map(c => {
      const intersectsX = c.x < layout.image!.x + layout.image!.width && c.x + c.width > layout.image!.x;
      if (intersectsX && Math.abs(c.y - bottom) < 24 && referenceColumnStream(c) === "caption") return { ...c, y: c.y + delta };
      if (intersectsX && c.y < layout.image!.y && c.y + c.height > bottom) return c;
      return c;
    });
    resizeImage = true;
  }
  const mainEdit = edits.images?.main;
  const reposition = fields.some(f => ["image.imageAlignment", "image.imageColumnSpan", "image.imageColumnStart"].includes(f));
  if (layout.image && reposition) {
    const image = { ...layout.image }, alignment = box.imageAlignment;
    if (hasField(data, "image.imageColumnSpan")) {
      const columns = Math.max(1, layout.metrics.columnCount), span = Math.min(columns, Math.max(1, box.imageColumnSpan || 1));
      image.width = Math.min(box.width, ((box.width - (columns - 1) * 8) / columns) * span + (span - 1) * 8);
    }
    if (alignment === "top" || alignment?.startsWith("top-")) image.y = layout.headline.y + layout.headline.height + 3;
    if (alignment === "bottom") image.y = Math.max(layout.headline.y + layout.headline.height + 3, box.height - image.height);
    if (alignment === "center") image.x = (box.width - image.width) / 2;
    else if (alignment === "right" || alignment === "top-right") image.x = box.width - image.width;
    else image.x = 0;
    layout.image = image; resizeImage = true;
  }
  if (mainEdit && layout.image) {
    const frame = { ...layout.image, ...mainEdit.rect, crop: mainEdit.crop ?? layout.image.crop };
    frame.width = Math.max(1, Math.min(frame.width, box.width)); frame.height = Math.max(1, Math.min(frame.height, box.height));
    frame.x = Math.max(0, Math.min(frame.x, box.width - frame.width)); frame.y = Math.max(0, Math.min(frame.y, box.height - frame.height));
    layout.image = mainEdit.hidden ? null : frame;
    layout.referenceMainImage = { key: "main", label: "Main photo", frame, source: mainEdit.source, hidden: mainEdit.hidden };
    if (mainEdit.source && !mainEdit.hidden) layout.referenceImageOverrides = [...(layout.referenceImageOverrides ?? []), { key: "main", label: "Main photo", frame, source: mainEdit.source }];
    resizeImage = resizeImage || Boolean(mainEdit.rect || mainEdit.hidden);
  }
  if (resizeImage && withoutImage) {
    const clear = withoutImage();
    const independent = layout.body.columns.filter(c => referenceColumnStream(c) !== "main" && (referenceColumnStream(c) !== "caption" || layout.image));
    const mainKeys = new Set(layout.body.columns.filter(c => referenceColumnStream(c) === "main").map(c => (c as typeof c & { group?: string }).group || "main"));
    const blockers = [layout.image, layout.headline, layout.subheadline, ...referenceTextBlocks(layout), ...independent].filter((r): r is NonNullable<typeof r> => Boolean(r && r.width > 0 && r.height > 0));
    let regions: ArticleLayoutBodyColumn[] = clear.body.columns.filter(c => mainKeys.has((c as typeof c & { group?: string }).group || "main")).map(c => ({ ...c, referenceStreamKey: "main" }));
    for (const blocker of blockers) regions = regions.flatMap(region => subtractRect(region, { x: blocker.x - 2, y: blocker.y - 2, width: blocker.width + 4, height: blocker.height + 4 }));
    layout.body.columns = [...regions, ...independent];
    layout.referenceBodyStreams = layout.referenceBodyStreams?.filter(s => independent.some(c => referenceColumnStream(c) === s.key));
  }
  if (edits.bodyColumns) {
    const main = layout.body.columns.filter(c => referenceColumnStream(c) === "main"), rest = layout.body.columns.filter(c => referenceColumnStream(c) !== "main");
    layout.body.columns = [...repartitionColumns(main, Math.max(1, Math.min(8, Math.round(edits.bodyColumns)))), ...rest];
  }
  const bodyEdited = Boolean(edits.horizontalScale?.body) || affects("body") || fields.some(f => f.startsWith("data.bodyParagraphs") || f === "data.typography.wordSpacing" || f === "data.typography.firstLineIndent" || f === "data.typography.paragraphGap") || resizeImage || Boolean(edits.bodyColumns);
  if (bodyEdited && layout.body.columns.length) {
    const raw = richTextToPlainText(data.body), normalized = raw.replace(/\s+/gu, " ").trim();
    const prefixIndex = normalized ? layout.body.text.indexOf(normalized.slice(0, Math.min(40, normalized.length))) : -1;
    const prefix = prefixIndex > 0 ? layout.body.text.slice(0, prefixIndex) : "";
    const bodyContent = layout.referenceMainContent ?? (hasField(data, "data.body") ? data.body : raw);
    const content: RichTextContent = prefix ? { spans: [{ text: prefix }, ...normalizeRichText(bodyContent).spans] } : bodyContent;
    const first = originalBodyStyle ?? layout.body.columns.find(c => c.lines.length)?.lines[0]?.style ?? layout.headline.style;
    const style = editedStyle(box, data, "body", { ...first, align: first.align === "left" && layout.body.columns.some(c => c.lines.some(l => l.justify)) ? "justify" : first.align });
    // Independent caption/inset regions never consume the main story cursor.
    const separate = (column: ArticleLayoutBodyColumn) => referenceColumnStream(column) !== "main";
    const main = layout.body.columns.filter(c => !separate(c));
    const paintOnlyBody = !edits.mainBodyScoped && !edits.geometry && fields.every(f => f === "data.body" || !f.startsWith("data.body") && !f.startsWith("type.body") && !f.startsWith("data.typography.")) && !hasMetricSpans(content) && !hasJoinedSpans(content) && !richTextToPlainText(content).includes("\n") && !resizeImage && !edits.bodyColumns;
    const decorated = paintOnlyBody ? decorateLines(main.flatMap(c => c.lines), content, fitHeight) : null;
    let paintedCursor = 0;
    const flowed = decorated ? main.map(c => { const lines = decorated.slice(paintedCursor, paintedCursor + c.lines.length); paintedCursor += c.lines.length; return { ...c, lines }; }) : flow(content, main, style, data, true);
    let i = 0;
    layout.body.columns = layout.body.columns.map(c => separate(c) ? c : flowed[i++]);
    // Trim a continued stream at a real sentence, exactly as the native engines do.
    const visible = flowed.flatMap(c => c.lines.map(l => l.text)).join(" "), full = richTextToPlainText(content).replace(/\s+/gu, " ").trim();
    if (visible && visible.length < full.length) {
      const boundary = findPreviousSentenceBoundary(full, visible.length - 1, { language: box.contentLanguage === "english" ? "english" : "hindi" });
      if (boundary >= 0) {
        let remaining = boundary + 1;
        for (const c of flowed) {
          const kept: ArticleLayoutTextLine[] = [];
          for (const line of c.lines) {
            if (remaining <= 0) break;
            if (remaining >= line.text.length) { kept.push(line); remaining -= line.text.length + 1; }
            else {
              const partial = line.text.slice(0, remaining).trim();
              const tokens = wordsOf(partial, line.style).map((word, i) => ({ ...word, style: line.segments?.[i]?.style ?? word.style }));
              if (tokens.length) kept.push(makeLine(tokens, line, true, style.align));
              remaining = 0;
            }
          }
          c.lines = kept; c.lineCount = kept.length; c.assignedLineCount = kept.length;
        }
      }
    }
    layout.body.wrappedLines = layout.body.columns.flatMap(c => c.lines.map(l => l.text));
    layout.body.lineCount = layout.body.wrappedLines.length;
    layout.paragraphBounds = createParagraphLayoutBounds(layout.body.columns);
  }
  // Insets/captions retain their own content when main copy is edited. Reflow
  // only the selected stream, including its original styles and photo holes.
  for (const stream of layout.referenceBodyStreams ?? []) {
    const edit = edits.streams?.[stream.key];
    if (!edit && !edits.mainBodyScoped && !resizeImage && !edits.geometry) continue;
    const regions = layout.body.columns.filter(c => referenceColumnStream(c) === stream.key);
    if (!regions.length) continue;
    const content = edit?.content ?? stream.content;
    const style = { ...stream.block.style, align: stream.sourceColumns.some(c => c.lines.some(l => l.justify)) ? "justify" as const : stream.block.style.align, ...edit?.style };
    const frame = edit?.frame ? { ...data.containerStyles.subheadline, ...edit.frame } : undefined;
    const padded = frame ? regions.map(c => ({ ...c, referenceFrameStyle: frame, referenceFrameBounds: { x: c.x, y: c.y, width: c.width, height: c.height }, x: c.x + (frame.framePaddingLeft || 0), y: c.y + (frame.framePaddingTop || 0), width: Math.max(1, c.width - (frame.framePaddingLeft || 0) - (frame.framePaddingRight || 0)), height: Math.max(1, c.height - (frame.framePaddingTop || 0) - (frame.framePaddingBottom || 0)) })) : regions;
    const preserve = !edit && !resizeImage && !edits.geometry && regions.length === stream.sourceColumns.length;
    const columns = preserve ? regions.map((c, i) => ({ ...c, lines: stream.sourceColumns[i].lines, lineCount: stream.sourceColumns[i].lineCount, assignedLineCount: stream.sourceColumns[i].assignedLineCount, remainingCapacity: stream.sourceColumns[i].remainingCapacity })) : flow(content, padded, style);
    stream.content = content; stream.block.style = style;
    let i = 0;
    layout.body.columns = layout.body.columns.map(c => referenceColumnStream(c) === stream.key ? columns[i++] : c);
  }
  layout.body.wrappedLines = layout.body.columns.flatMap(c => c.lines.map(l => l.text));
  layout.body.lineCount = layout.body.wrappedLines.length;
  refreshReferenceStreams(layout);
  if (!hasField(data, "type.headlineFontSize") && !normalizeRichText(data.headline).spans.some(span => span.horizontalScale !== undefined)) layout.headline = fitReferenceHeadline(layout.headline);
  layout.metrics.headlineLines = layout.headline.lineCount;
  layout.metrics.bodyLines = layout.body.lineCount;
  layout.metrics.visibleLines = layout.body.lineCount;
  return finishReferenceBodyTypography(finishReferenceCopyFit(box, data, layout, originalBodyStyle));
}


/** Same sentence boundaries and bounded typography policy as the older fitter.
 * These adapters use measured, irregular regions, so neither the article nor
 * its pictures may be expanded to obtain an extra line. */
function fitReferenceBodyStream(content: RichTextContent, regions: ArticleLayoutBodyColumn[], style: ArticleTextStyle,
  data: ArticleData | undefined, language: "english" | "hindi", fixedSize: boolean): ArticleLayoutBodyColumn[] {
  if (!regions.length || !richTextToPlainText(content).trim()) return regions;
  const plain = richTextToPlainText(content), options = { language };
  const slice = (end: number): RichTextContent => {
    if (typeof content === "string") return content.slice(0, end);
    let remaining = end;
    return { spans: content.spans.flatMap(span => {
      const text = span.text.slice(0, Math.max(0, remaining)); remaining -= span.text.length;
      return text ? [{ ...span, text }] : [];
    }) };
  };
  const justify = (columns: ArticleLayoutBodyColumn[]) => columns.map(column => {
    const lines = column.lines;
    if (lines.length < 2) return column;
    const last = lines.at(-1)!, extra = column.y + column.height - last.y - last.height;
    const advance = (last.y - lines[0].y) / (lines.length - 1);
    // The older rule permits small leading expansion, never a large empty
    // column filled by fabricated copy or widely separated text rows.
    if (extra <= .01 || extra > advance * .06 * (lines.length - 1) + .01) return column;
    return { ...column, lines: lines.map((line, i) => {
      const delta = extra * i / (lines.length - 1);
      return { ...line, y: line.y + delta, segments: line.segments?.map(part => ({ ...part, y: part.y + delta })) };
    }) };
  });
  const score = (columns: ArticleLayoutBodyColumn[]) => columns.reduce((sum, column) => {
    const last = column.lines.at(-1), advance = column.style ? column.style.fontSize * column.style.lineHeight : style.fontSize * style.lineHeight;
    const gap = last ? column.y + column.height - last.y - last.height : column.height;
    return sum + Math.max(0, gap) / Math.max(1, advance);
  }, 0);
  // This flow starts at the source cursor. Searching for the last occurrence
  // of visible text would mistake repeated sentences for the end of the story.
  const boundaries = (columns: ArticleLayoutBodyColumn[]) => {
    const cutoff = Math.min(plain.length - 1, ((columns.at(-1) as ArticleLayoutBodyColumn & { referenceTextEnd?: number })?.referenceTextEnd ?? 0) - 1);
    if (cutoff < 0) return [];
    const end = cutoff >= plain.trimEnd().length - 1 ? plain.length : findPreviousSentenceBoundary(plain, cutoff, options) + 1;
    const next = cutoff < plain.length - 1 ? findNextSentenceBoundary(plain, cutoff, options) + 1 : 0;
    return [...new Set([end, next].filter(n => n > 0))];
  };
  let best: ArticleLayoutBodyColumn[] | undefined, bestScore = Infinity, bestEnd = 0;
  const manualScale = (style.referenceHorizontalScale ?? 1) !== 1 || normalizeRichText(content).spans.some(span => span.horizontalScale !== undefined && span.horizontalScale !== 100);
  let untrimmed: ArticleLayoutBodyColumn[] | undefined;
  const passes = [{}, { tracking: -.005 }, { tracking: bodyTypographySafety.minTrackingEm },
    { tracking: bodyTypographySafety.minTrackingEm, lineScale: .99 },
    { tracking: bodyTypographySafety.minTrackingEm, lineScale: .98 },
    { tracking: bodyTypographySafety.minTrackingEm, lineScale: bodyTypographySafety.minLineHeightScale },
    ...(!fixedSize ? [{ fontScale: Math.max(bodyTypographySafety.minFontScale, (style.fontSize - .2) / style.fontSize) },
      { fontScale: 1 + Math.min(.02, .2 / style.fontSize) },
      { fontScale: Math.max(bodyTypographySafety.minFontScale, (style.fontSize - .2) / style.fontSize), tracking: bodyTypographySafety.minTrackingEm, lineScale: bodyTypographySafety.minLineHeightScale }] : []),
    { lineScale: 1.02 }, { lineScale: 1.04 }, { lineScale: 1.06 }];
  for (const micro of passes) {
    // A tighter pass may admit another complete sentence. Re-evaluate its
    // source cursor rather than restricting every pass to the initial cutoff.
    const probe = flow(content, regions, style, data, true, micro);
    untrimmed ??= probe;
    for (const boundary of boundaries(probe)) {
      const columns = flow(slice(boundary), regions, style, data, true, micro);
      if (columns.at(-1)?.overflow || !columns.some(c => c.lines.length)) continue;
      const fitted = justify(columns), candidateScore = score(fitted);
      if (candidateScore < bestScore - .001 || Math.abs(candidateScore - bestScore) < .001 && boundary > bestEnd) {
        best = fitted; bestScore = candidateScore; bestEnd = boundary;
      }
    }
    if (bestScore <= .1) break;
  }
  // Explicit character scaling must never silently revert to native width.
  // Keep the scaled overset in this exceptional case; its full source remains
  // editable and the formatting panel reports that it exceeds the frame.
  return best ?? (manualScale ? untrimmed ?? regions : regions);
}

/** Horizontal scaling retains the fitted type size, vertical metrics and frame.
 * Wrapping consumes complete words; overset remains in the saved source. */
function scaleReferenceTextBlock(block: ArticleLayoutTextBlock, content: RichTextContent, percent?: number): ArticleLayoutTextBlock {
  if (percent === undefined || percent === 100 || !block.lineBoxes.length) return block;
  const words = wordsOf(content, block.style), full = richTextToPlainText(content);
  let cursor = 0;
  for (const line of block.lineBoxes) {
    for (const part of line.segments?.length ? line.segments : [line]) {
      const at = full.indexOf(part.text, cursor); if (at < 0) continue;
      for (const word of words) if (word.start >= at && word.start < at + part.text.length) word.style = {
        ...word.style, ...part.style,
        referenceHorizontalScale: (part.style.referenceHorizontalScale ?? 1) * (part.scaleX ?? line.scaleX ?? 1) * percent / 100,
      };
      cursor = at + part.text.length;
    }
  }
  // Words not previously visible still use the same fitted face and scale.
  for (const word of words) if (word.start >= cursor) word.style = { ...word.style,
    referenceHorizontalScale: (word.style.referenceHorizontalScale ?? 1) * (block.lineBoxes.at(-1)?.scaleX ?? 1) * percent / 100 };
  const budget = block.referenceLineBudget ?? block.lineBoxes.length;
  const advance = block.referenceLineAdvance ?? (block.lineBoxes[1] ? block.lineBoxes[1].y - block.lineBoxes[0].y : block.lineBoxes[0].height);
  const lines: ArticleLayoutTextLine[] = []; let position = 0;
  while (position < words.length && lines.length < budget) {
    const first = position; let natural = 0;
    while (position < words.length) {
      const word = words[position]; if (position > first && word.breakBefore) break;
      const space = position > first && !word.joined ? width(" ", word.style) + (word.style.wordSpacing ?? 0) : 0;
      const next = width(word.text, word.style);
      if (natural + space + next > block.width + .001) break;
      natural += space + next; position++;
    }
    if (first === position) break;
    const line = makeLine(words.slice(first, position), { x: block.x, y: block.y + lines.length * advance, width: block.width }, position === words.length, block.style.align);
    lines.push({ ...line, height: block.lineBoxes[0].height, referenceFitHeight: block.lineBoxes[0].referenceFitHeight });
  }
  return { ...block, lineBoxes: lines, wrappedLines: lines.map(line => line.text), lineCount: lines.length,
    overflow: position < words.length, style: { ...block.style, referenceHorizontalScale: percent / 100 } };
}

function finishReferenceCopyFit(box: Box, data: ArticleData, layout: ArticleLayout, nativeBodyStyle?: ArticleTextStyle): ArticleLayout {
  const scales = data.referenceEdits?.horizontalScale;
  const language = box.contentLanguage === "english" ? "english" : "hindi";
  const main = layout.body.columns.filter(column => referenceColumnStream(column) === "main");
  if (main.length && main.some(c => c.lines.length)) {
    const original = nativeBodyStyle ?? main.find(c => c.lines.length)!.style ?? main.find(c => c.lines.length)!.lines[0].style;
    const style = editedStyle(box, data, "body", original);
    const raw = richTextToPlainText(data.body).replace(/\s+/gu, " ").trim();
    const offset = raw ? layout.body.text.indexOf(raw.slice(0, Math.min(40, raw.length))) : -1;
    const prefix = offset > 0 && offset < 160 ? layout.body.text.slice(0, offset) : "";
    const bodyContent = layout.referenceMainContent ?? data.body;
    const content = prefix ? { spans: [{ text: prefix }, ...normalizeRichText(bodyContent).spans] } : bodyContent;
    const fixed = Boolean(scales?.body || data.referenceEdits?.horizontalScaleFontSize?.body || box.fontSizeOverrides?.body || hasField(data, "type.bodyFontSize") || hasMetricSpans(content));
    const columns = fitReferenceBodyStream(content, main, style, data, language, fixed);
    let cursor = 0; layout.body.columns = layout.body.columns.map(c => referenceColumnStream(c) === "main" ? columns[cursor++] : c);
  }
  for (const stream of layout.referenceBodyStreams ?? []) {
    const percent = scales?.[`referenceBody:${stream.key}`];
    if (stream.key === "caption" && percent === undefined) continue;
    const regions = layout.body.columns.filter(c => referenceColumnStream(c) === stream.key);
    const pinnedSize = data.referenceEdits?.horizontalScaleFontSize?.[`referenceBody:${stream.key}`];
    const manualSize = data.referenceEdits?.streams?.[stream.key]?.style?.fontSize;
    const style = { ...stream.block.style, ...(pinnedSize && !manualSize ? { fontSize: pinnedSize } : {}), ...(percent !== undefined ? { referenceHorizontalScale: percent / 100 } : {}) };
    const columns = fitReferenceBodyStream(stream.content, regions, style, undefined, language, Boolean(percent || pinnedSize || manualSize || hasMetricSpans(stream.content)));
    let cursor = 0; layout.body.columns = layout.body.columns.map(c => referenceColumnStream(c) === stream.key ? columns[cursor++] : c);
  }
  for (const kind of ["headline", "subheadline", "byline"] as const) {
    const content = hasField(data, `data.${kind}`) && kind !== "byline" ? data[kind] : layout[kind].text;
    layout[kind] = scaleReferenceTextBlock(layout[kind], content, scales?.[kind]);
  }
  for (const [object, key] of [["caption", "textBlock"], ["credit", "creditBlock"], ["source", "sourceBlock"]] as const) {
    const block = layout.caption?.[key];
    if (layout.caption && block) layout.caption[key] = scaleReferenceTextBlock(block, block.text, scales?.[object]);
  }
  for (const kind of ["kicker", "strap"] as const) if (layout[kind]) {
    layout[kind]!.textBlock = scaleReferenceTextBlock(layout[kind]!.textBlock, layout[kind]!.textBlock.text, scales?.[kind]);
  }
  const payload = referencePayload(layout);
  if (payload && "textBlocks" in payload && scales) payload.textBlocks = payload.textBlocks.map((block, index) =>
    scaleReferenceTextBlock(block, data.referenceEdits?.text?.[index]?.content ?? block.text, scales[`referenceText:${index}`]));
  layout.body.wrappedLines = layout.body.columns.flatMap(c => c.lines.map(line => line.text));
  layout.body.lineCount = layout.body.wrappedLines.length;
  let vacant = 0, capacity = 0;
  for (const column of layout.body.columns) {
    const last = column.lines.at(-1), style = column.lines[0]?.style ?? column.style;
    if (!style) continue;
    const advance = Math.max(1, style.fontSize * style.lineHeight);
    const remaining = last ? Math.max(0, column.y + column.height - last.y - last.height) / advance : column.height / advance;
    column.lineCount = column.assignedLineCount = column.lines.length;
    column.remainingCapacity = Math.max(0, Math.floor(remaining));
    vacant += Math.floor(remaining + .01); capacity += column.lines.length + Math.floor(remaining + .01);
  }
  layout.body.remainingLineCount = vacant;
  const fill = capacity ? (capacity - vacant) / capacity * 100 : 100;
  Object.assign(layout.metrics, { bodyLines: layout.body.lineCount, visibleLines: layout.body.lineCount,
    bodyFillPercent: fill, bodyWhitespacePercent: 100 - fill, fillPercentage: fill, whitespacePercentage: 100 - fill,
    fitStatus: fill > 99 ? "PERFECT" : fill > 90 ? "GOOD" : "NEEDS_FIT", headlineLines: layout.headline.lineCount });
  layout.paragraphBounds = createParagraphLayoutBounds(layout.body.columns);
  refreshReferenceStreams(layout);
  return layout;
}
