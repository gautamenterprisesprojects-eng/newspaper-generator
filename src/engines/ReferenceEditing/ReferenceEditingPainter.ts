import type { ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";

/** Native painters keep their original path unless the user edited a line. */
export function drawReferenceEditedLine(ctx: CanvasRenderingContext2D, line: ArticleLayoutTextLine, nativeFitHeight = false): boolean {
  if (!line.referenceEdited && !line.segments?.length) return false;
  const segments = line.segments?.length ? line.segments : [{ ...line }];
  // Native whole-line text has one alphabetic baseline. Keep that same anchor
  // after a line is split into editable words or differently coloured spans.
  let ascent = 0, descent = 0;
  for (const segment of segments) {
    ctx.save(); ctx.font = `${segment.style.fontStyle || "normal"} ${segment.style.fontSize}px ${segment.style.fontFamily}`;
    ctx.textBaseline = "alphabetic";
    const ink = ctx.measureText(line.text), vertical = segment.style.referenceVerticalScale ?? 1;
    ascent = Math.max(ascent, ink.actualBoundingBoxAscent * vertical); descent = Math.max(descent, ink.actualBoundingBoxDescent * vertical); ctx.restore();
  }
  const fitY = (line.referenceFitHeight ?? nativeFitHeight) ? Math.min(1, line.height / Math.max(1, ascent + descent)) : 1;
  const baseline = line.y + ascent * fitY;
  for (const segment of segments) {
    const style = segment.style;
    ctx.save();
    ctx.font = `${style.fontStyle || "normal"} ${style.fontSize}px ${style.fontFamily}`;
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = style.opacity ?? 1;
    if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${style.letterSpacing || 0}px`;
    const ink = ctx.measureText(segment.text);
    ctx.translate(segment.x, baseline + segment.y - line.y);
    ctx.scale((segment.scaleX ?? 1) * (style.referenceHorizontalScale ?? 1), (style.referenceVerticalScale ?? 1) * fitY);
    if (style.backgroundColor && style.backgroundColor !== "transparent") {
      ctx.fillStyle = style.backgroundColor;
      ctx.fillRect(0, -ascent, ink.width, ascent + descent);
    }
    ctx.fillStyle = style.fill;
    ctx.fillText(segment.text, 0, 0);
    if (style.textDecoration === "underline") {
      ctx.strokeStyle = style.fill; ctx.lineWidth = Math.max(.5, style.fontSize / 16);
      ctx.beginPath(); ctx.moveTo(0, 1.5); ctx.lineTo(ink.width, 1.5); ctx.stroke();
    }
    ctx.restore();
  }
  return true;
}

export function drawReferenceBlockFrame(ctx: CanvasRenderingContext2D, block?: Pick<ArticleLayoutTextBlock, "x" | "y" | "width" | "height" | "containerStyle" | "frameBounds"> | null) {
  const s = block?.containerStyle;
  if (!block || !s) return;
  const b = block.frameBounds ?? block;
  const fill = s.frameBackgroundColor && s.frameBackgroundColor !== "transparent" ? s.frameBackgroundColor : s.containerBackgroundColor;
  const stroke = s.frameBorderColor || s.containerBorderColor;
  const strokeWidth = s.frameBorderWidth || s.containerBorderWidth;
  ctx.save(); ctx.globalAlpha = s.frameOpacity ?? s.containerOpacity ?? 1;
  ctx.beginPath();
  if (ctx.roundRect && (s.frameRadius || s.containerBorderRadius)) ctx.roundRect(b.x, b.y, b.width, b.height, s.frameRadius || s.containerBorderRadius);
  else ctx.rect(b.x, b.y, b.width, b.height);
  if (fill && fill !== "transparent") { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke && stroke !== "transparent" && strokeWidth) {
    ctx.strokeStyle = stroke; ctx.lineWidth = strokeWidth;
    ctx.setLineDash(s.frameBorderStyle === "dashed" ? [4, 3] : s.frameBorderStyle === "dotted" ? [1, 2] : []); ctx.stroke();
  }
  ctx.restore();
}

export function drawReferenceImageOverrides(ctx: CanvasRenderingContext2D, layout: ArticleLayout, images: Record<string, CanvasImageSource | undefined>, pageOnly = false) {
  for (const part of layout.referenceImageOverrides ?? []) {
    if (Boolean(part.pageArtwork) !== pageOnly) continue;
    const photo = images[part.key];
    if (!photo && !part.hidden) continue;
    if (part.artwork && part.eraseFrame) {
      const erase = part.eraseFrame;
      ctx.save(); ctx.fillStyle = erase.fill; ctx.fillRect(erase.x, erase.y, erase.width, erase.height); ctx.restore();
    }
    if (part.hidden || !photo) continue;
    const frame = part.frame, draw = computeImageDrawRect(frame, frame.crop);
    const source = photo as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
    const aspect = (source.naturalWidth || source.width || frame.width) / (source.naturalHeight || source.height || frame.height);
    const w = Math.max(draw.width, draw.height * aspect), h = w / aspect;
    ctx.save(); ctx.globalAlpha = frame.crop?.opacity ?? 1;
    ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.width, frame.height); ctx.clip();
    const rotation = frame.crop?.rotation || 0;
    if (rotation) { ctx.translate(frame.x + frame.width / 2, frame.y + frame.height / 2); ctx.rotate(rotation * Math.PI / 180); ctx.translate(-frame.x - frame.width / 2, -frame.y - frame.height / 2); }
    ctx.drawImage(photo, draw.x + (draw.width - w) / 2, draw.y + (draw.height - h) / 2, w, h);
    ctx.restore();
    if (part.key === "inset") { ctx.save(); ctx.strokeStyle = "#808285"; ctx.lineWidth = .603; ctx.strokeRect(frame.x, frame.y, frame.width, frame.height); ctx.restore(); }
  }
}
