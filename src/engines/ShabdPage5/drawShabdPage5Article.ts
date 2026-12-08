import { drawReferenceBody } from "@/engines/ReferenceEditing/ReferenceBodyTypography";
import { drawReferenceEditedLine, drawReferenceBlockFrame } from "@/engines/ReferenceEditing/ReferenceEditingPainter";
import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";
import { drawShabdPage5StoryArtwork, drawShabdPage5Overlay } from "./ShabdPage5Artwork";

/** Shared print/editor painter; existing photo crop controls remain available. */
export function drawShabdPage5Article(ctx: CanvasRenderingContext2D, box: ArticleBoxModel, layout: ArticleLayout,
  photo?: CanvasImageSource | null, phase: "all" | "background" | "foreground" = "all") {
  if (!layout.shabdPage5) return;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, box.width, box.height); ctx.clip();
  if (phase !== "foreground") {
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, box.width, box.height);
    drawShabdPage5StoryArtwork(ctx, layout.shabdPage5.slotNumber, box.width, box.height, layout.shabdPage5.hasSubheadline);
  }
  if (phase === "background") { ctx.restore(); return; }
  if (layout.image && photo) {
    const frame = layout.image, draw = computeImageDrawRect(frame, frame.crop);
    ctx.save(); ctx.globalAlpha = frame.crop?.opacity ?? 1; ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.width, frame.height); ctx.clip();
    ctx.drawImage(photo, draw.x, draw.y, draw.width, draw.height); ctx.restore();
  }
  drawShabdPage5Overlay(ctx, layout.shabdPage5.slotNumber, box.width, box.height);
  const paintLine = (line: ArticleLayoutTextLine) => {
    if (drawReferenceEditedLine(ctx, line, true)) return;
    const paint = (text: string, x: number, y: number, style: ArticleLayoutTextLine["style"], scaleX: number) => {
      if (!text) return;
      ctx.save(); ctx.font = `${style.fontStyle || "normal"} ${style.fontSize}px ${style.fontFamily}`;
      ctx.fillStyle = style.fill; ctx.globalAlpha = style.opacity ?? 1; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
      const metrics = ctx.measureText(text);
      const inkHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      const scaleY = Math.min(1, line.height / Math.max(1, inkHeight));
      ctx.translate(x, y); ctx.scale(scaleX, scaleY); ctx.fillText(text, 0, metrics.actualBoundingBoxAscent); ctx.restore();
    };
    if (line.segments?.length) for (const segment of line.segments) paint(segment.text, segment.x, segment.y, segment.style, segment.scaleX ?? 1);
    else paint(line.text, line.x, line.y, line.style, line.scaleX ?? 1);
  };
  const block = (block: ArticleLayoutTextBlock) => { drawReferenceBlockFrame(ctx, block); for (const line of block.lineBoxes) paintLine(line); };
  block(layout.headline); block(layout.subheadline);
  for (const extra of layout.shabdPage5.textBlocks) block(extra);
  drawReferenceBody(ctx, layout.body);
  ctx.restore();
}
