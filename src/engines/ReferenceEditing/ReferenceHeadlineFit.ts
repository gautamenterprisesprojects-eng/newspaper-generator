import type { ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle } from "@/types/editor";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";

const normalize = (text: string) => text.replace(/\s+/gu, " ").trim();
const measure = (text: string, style: ArticleTextStyle) => (measureTextWidth({ text, fontFamily: style.fontFamily, fontSize: style.fontSize, fontStyle: style.fontStyle }) + Math.max(0, [...text].length - 1) * (style.letterSpacing ?? 0)) * (style.referenceHorizontalScale ?? 1);
type Piece = { text: string; style: ArticleTextStyle };
type Word = { pieces: Piece[]; width: number; space: number };

/** Only the sixteen reference adapters call this. Fit complete headline copy
 * inside its existing frame; the article, photo and body geometry stay fixed. */
export function fitReferenceHeadline(block: ArticleLayoutTextBlock): ArticleLayoutTextBlock {
  if (!block.text.trim() || block.width <= 0 || block.lineBoxes.length < 2) return block;
  const shortTail = (line: ArticleLayoutTextLine) => {
    const ink = line.renderedWidth ?? (line.segments?.length ? Math.max(...line.segments.map(s => s.x + s.width)) - Math.min(...line.segments.map(s => s.x)) : measure(line.text, line.style) * (line.scaleX ?? 1));
    return ink / block.width < .2 - 1e-9;
  };
  if (block.lineBoxes.length === 2 && !shortTail(block.lineBoxes[1])) return block;

  const source = normalize(block.text), lower = source.toLocaleLowerCase();
  // The reference faces already use horizontal fitting. Retain that existing
  // condensation before reducing type size to the new two-line limit.
  const horizontal = Math.max(.001, Math.min(1, ...block.lineBoxes.map(line => line.scaleX ?? 1)));
  const nativeStyle = (style: ArticleTextStyle): ArticleTextStyle => ({ ...style, referenceHorizontalScale: (style.referenceHorizontalScale ?? 1) * horizontal });
  const ranges: { start: number; end: number; text: string; style: ArticleTextStyle }[] = [];
  let cursor = 0;
  for (const line of block.lineBoxes) {
    const text = normalize(line.text), start = lower.indexOf(text.toLocaleLowerCase(), cursor);
    if (start < 0) continue;
    let partCursor = start;
    for (const part of line.segments?.length ? line.segments : [{ ...line }]) {
      const text = normalize(part.text), at = text ? lower.indexOf(text.toLocaleLowerCase(), partCursor) : -1;
      if (at < 0 || at + text.length > start + line.text.length) continue;
      ranges.push({ start: at, end: at + text.length, text, style: nativeStyle(part.style) });
      partCursor = at + text.length;
    }
    cursor = start + text.length;
  }
  const fallbackStyle = nativeStyle(block.style);
  const words: Word[] = [...source.matchAll(/\S+/gu)].map(match => {
    const pieces: Piece[] = [];
    for (let at = match.index!; at < match.index! + match[0].length; at++) {
      const range = ranges.find(r => at >= r.start && at < r.end), style = range?.style ?? fallbackStyle;
      const text = range?.text[at - range.start] ?? source[at], previous = pieces.at(-1);
      if (previous?.style === style) previous.text += text;
      else pieces.push({ text, style });
    }
    const style = pieces[0].style;
    return { pieces, width: pieces.reduce((sum, p) => sum + measure(p.text, p.style), 0), space: measure(" ", style) + (style.wordSpacing ?? 0) };
  });
  const wrap = (scale: number) => {
    const rows: Word[][] = []; let row: Word[] = [], used = 0;
    for (const word of words) {
      const gap = row.length ? word.space : 0;
      if (row.length && (used + gap + word.width) * scale > block.width) { rows.push(row); row = []; used = 0; }
      used += (row.length ? gap : 0) + word.width; row.push(word);
    }
    if (row.length) rows.push(row);
    return rows;
  };
  let target = block.lineBoxes.length === 2 ? 1 : 2;
  const fit = (budget: number) => {
    let low = 0, high = 1;
    const fits = (scale: number) => wrap(scale).length <= budget && words.every(w => w.width * scale <= block.width);
    if (fits(1)) return 1;
    for (let i = 0; i < 32; i++) { const probe = (low + high) / 2; if (fits(probe)) low = probe; else high = probe; }
    return low;
  };
  let scale = fit(target), rows = wrap(scale);
  if (rows.length === 2) {
    const tail = rows[1].reduce((sum, word, i) => sum + word.width + (i ? word.space : 0), 0) * scale;
    if (tail / block.width < .2 - 1e-9) { target = 1; scale = fit(target); rows = wrap(scale); }
  }
  const scaledStyle = (style: ArticleTextStyle): ArticleTextStyle => ({ ...style, fontSize: style.fontSize * scale, letterSpacing: (style.letterSpacing ?? 0) * scale, wordSpacing: (style.wordSpacing ?? 0) * scale });
  const frame = block.frameBounds ?? block, container = block.containerStyle;
  const availableHeight = Math.max(.1, frame.y + frame.height - block.y - (container?.framePaddingBottom || container?.containerPaddingBottom || 0));
  const requested = Math.max(...words.flatMap(w => w.pieces.map(p => p.style.fontSize * p.style.lineHeight * (p.style.referenceVerticalScale ?? 1)))) * scale;
  const advance = Math.min(requested, availableHeight / rows.length), textHeight = advance * rows.length;
  const offsetY = container?.contentVerticalAlignment === "bottom" ? availableHeight - textHeight : container?.contentVerticalAlignment === "middle" ? (availableHeight - textHeight) / 2 : 0;
  const lineBoxes: ArticleLayoutTextLine[] = rows.map((row, index) => {
    const pieces = row.flatMap((word, i) => word.pieces.map((piece, j) => ({ ...piece, style: scaledStyle(piece.style), wordStart: j === 0, space: i > 0 && j === 0 ? word.space * scale : 0 })));
    const widths = pieces.map(p => measure(p.text, p.style)), natural = widths.reduce((sum, width, i) => sum + width + pieces[i].space, 0);
    const fitX = Math.min(1, block.width / Math.max(.001, natural)), renderedWidth = natural * fitX;
    let x = block.x + (block.style.align === "center" ? (block.width - renderedWidth) / 2 : block.style.align === "right" ? block.width - renderedWidth : 0);
    const y = block.y + offsetY + index * advance;
    const segments = pieces.map((piece, i) => {
      x += piece.space * fitX;
      const segment = { x, y, text: piece.text, style: piece.style, width: widths[i] * fitX, height: advance, measuredWidth: widths[i], renderedWidth: widths[i] * fitX, scaleX: fitX, referenceWordStart: piece.wordStart };
      x += segment.width; return segment;
    });
    return { x: block.x, y, width: block.width, height: advance, text: row.map(w => w.pieces.map(p => p.text).join("")).join(" "), style: scaledStyle(block.style), segments, measuredWidth: natural, renderedWidth, scaleX: fitX, referenceEdited: true, referenceFitHeight: true };
  });
  return { ...block, style: scaledStyle(block.style), lineBoxes, wrappedLines: lineBoxes.map(l => l.text), lineCount: lineBoxes.length, height: textHeight, frameBounds: block.frameBounds ?? { x: block.x, y: block.y, width: block.width, height: block.height }, referenceLineBudget: target, referenceLineAdvance: advance, overflow: false };
}
