import type { ArticleLayout, ArticleLayoutTextLine, ArticleTextStyle } from "@/types/editor";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { drawReferenceBlockFrame } from "./ReferenceEditingPainter";

const width = (text: string, style: ArticleTextStyle) => (measureTextWidth({ text, fontFamily: style.fontFamily, fontSize: style.fontSize, fontStyle: style.fontStyle }) + Math.max(0, [...text].length - 1) * (style.letterSpacing ?? 0)) * (style.referenceHorizontalScale ?? 1);

/** Only reference composers call this. Keep regions, copy, line breaks and
 * leading; sentence punctuation is not a paragraph break. */
export function finishReferenceBodyTypography(layout: ArticleLayout): ArticleLayout {
  const streams = new Map<string, ArticleLayoutTextLine[]>();
  for (const column of layout.body.columns) {
    const group = (column as typeof column & { group?: string }).group ?? "main";
    const lines = streams.get(group) ?? [];
    lines.push(...column.lines); streams.set(group, lines);
  }
  for (const lines of streams.values()) for (let index = 0; index < lines.length; index++) {
    const line = lines[index], next = lines[index + 1];
    const native = line.paragraphIndex === undefined;
    if (!native) continue; // Rich-flow segments may meet inside a single word.
    const justify = Boolean(next) && (native ? line.style.align !== "right" && line.style.align !== "center" : line.justify && next.paragraphIndex === line.paragraphIndex);
    // Explicit left/centre/right edits retain their alignment.
    if ((!native && !line.justify) || (native && (line.style.align === "right" || line.style.align === "center"))) continue;
    const words = line.text.match(/\S+/gu) ?? [];
    if (words.length < 2) continue;
    const segments = line.segments?.length === words.length ? line.segments : words.map(text => ({ text, style: line.style, x: line.x, y: line.y, width: width(text, line.style), height: line.height, measuredWidth: width(text, line.style) }));
    const widths = segments.map(segment => width(segment.text, segment.style));
    const space = width(" ", line.style) + (line.style.wordSpacing ?? 0);
    const inkWidth = widths.reduce((sum, value) => sum + value, 0);
    const natural = inkWidth + space * (words.length - 1);
    const scale = Math.min(1, line.width / Math.max(1, natural));
    // Avoid rivers in narrow columns. Short final rows use ordinary spacing.
    const gap = justify ? Math.min(Math.max(space, (line.width - inkWidth) / (words.length - 1)), Math.max(space * 2.5, line.style.fontSize * .65)) : space;
    let x = line.x;
    line.segments = segments.map((segment, i) => {
      const result = { ...segment, x, width: widths[i] * scale, measuredWidth: widths[i], renderedWidth: widths[i] * scale, scaleX: scale };
      x += (widths[i] + gap) * scale; return result;
    });
    line.justify = justify; line.renderedWidth = x - line.x - gap * scale;
  }
  return layout;
}

const probes = new Map<string, { ascent: number; descent: number }>();
// A fixed repertoire gives every word/row the same baseline, including Hindi
// upper/lower matras. Per-word ink measurements make a justified row bounce.
const metricProbe = "कीं कृ धु छूट फ़ ऐ ऑ ज्ञ AgjpqyÉ";
if (typeof document !== "undefined") document.fonts?.addEventListener("loadingdone", () => probes.clear());

export function drawReferenceBody(ctx: CanvasRenderingContext2D, body: ArticleLayout["body"]) {
  const hindi = body.columns.some(column => column.lines.some(line => /[\u0900-\u097f]/u.test(line.text)));
  for (const column of body.columns) {
    if (column.referenceFrameStyle) drawReferenceBlockFrame(ctx, { ...column, containerStyle: column.referenceFrameStyle, frameBounds: column.referenceFrameBounds });
    for (const line of column.lines) drawReferenceBodyLine(ctx, line, hindi);
  }
}

export function drawReferenceBodyLine(ctx: CanvasRenderingContext2D, line: ArticleLayoutTextLine, hindi = true) {
  const segments = line.segments?.length ? line.segments : [{ ...line }];
  const measured = segments.map(segment => {
    const style = segment.style, font = `${style.fontStyle || "normal"} ${style.fontSize}px ${style.fontFamily}`;
    const key = `${font}:${hindi}`;
    let metrics = probes.get(key);
    if (!metrics) {
      ctx.save(); ctx.font = font; ctx.textBaseline = "alphabetic";
      const ink = ctx.measureText(hindi ? metricProbe : "AgjpqyÉ");
      metrics = { ascent: ink.actualBoundingBoxAscent, descent: ink.actualBoundingBoxDescent };
      ctx.restore(); probes.set(key, metrics);
    }
    return { segment, font, ...metrics, vertical: style.referenceVerticalScale ?? 1 };
  });
  const ascent = Math.max(...measured.map(m => m.ascent * m.vertical));
  const descent = Math.max(...measured.map(m => m.descent * m.vertical));
  const fit = Math.min(1, line.height / Math.max(1, ascent + descent));
  const baseline = line.y + ascent * fit;
  for (const { segment, font, vertical } of measured) {
    const style = segment.style;
    ctx.save(); ctx.font = font; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = style.opacity ?? 1;
    if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${style.letterSpacing || 0}px`;
    ctx.translate(segment.x, baseline);
    ctx.scale((segment.scaleX ?? line.scaleX ?? 1) * (style.referenceHorizontalScale ?? 1), vertical * fit);
    const ink = ctx.measureText(segment.text);
    if (style.backgroundColor && style.backgroundColor !== "transparent") {
      ctx.fillStyle = style.backgroundColor; ctx.fillRect(0, -ascent / vertical, ink.width, (ascent + descent) / vertical);
    }
    ctx.fillStyle = style.fill; ctx.fillText(segment.text, 0, 0);
    if (style.textDecoration === "underline") {
      ctx.strokeStyle = style.fill; ctx.lineWidth = Math.max(.5, style.fontSize / 16);
      ctx.beginPath(); ctx.moveTo(0, 1.5); ctx.lineTo(ink.width, 1.5); ctx.stroke();
    }
    ctx.restore();
  }
}
