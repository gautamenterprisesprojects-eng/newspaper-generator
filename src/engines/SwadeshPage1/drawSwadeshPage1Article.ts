import { drawReferenceBody } from "@/engines/ReferenceEditing/ReferenceBodyTypography";
import { drawReferenceEditedLine, drawReferenceBlockFrame } from "@/engines/ReferenceEditing/ReferenceEditingPainter";
import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";
import { drawSwadeshPage1Artwork, type SwadeshPage1Artwork } from "./SwadeshPage1Artwork";

/** One painter for the editable canvas and print export. Photos keep existing crop controls. */
export function drawSwadeshPage1Article(ctx: CanvasRenderingContext2D, box: ArticleBoxModel, layout: ArticleLayout, artwork: SwadeshPage1Artwork, photo?: CanvasImageSource | null, pictures: Record<string,CanvasImageSource|undefined> = {}, phase: "all" | "background" | "foreground" = "all") {
  if (!layout.swadeshPage1) return;
  const slot = layout.swadeshPage1.slotNumber;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, box.width, box.height); ctx.clip();
  if (phase !== "foreground") {
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, box.width, box.height);
    drawSwadeshPage1Artwork(ctx, slot, box.width, box.height, artwork, Boolean(layout.image), false, layout.swadeshPage1.pictures.map(p => p.key));
  }
  if (phase === "background") { ctx.restore(); return; }
  if (layout.image && photo) {
    const frame = layout.image, draw = computeImageDrawRect(frame, frame.crop);
    ctx.save(); ctx.globalAlpha = frame.crop?.opacity ?? 1; ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.width, frame.height); ctx.clip();
    ctx.drawImage(photo, draw.x, draw.y, draw.width, draw.height); ctx.restore();
  }
  for(const frame of layout.swadeshPage1.pictures){const photo=pictures[frame.key];if(photo){ctx.save();ctx.beginPath();ctx.rect(frame.x,frame.y,frame.width,frame.height);ctx.clip();ctx.drawImage(photo,frame.x,frame.y,frame.width,frame.height);ctx.restore();}}
  drawSwadeshPage1Artwork(ctx, slot, box.width, box.height, artwork, Boolean(layout.image), true);
  const paintLine = (line: ArticleLayoutTextLine) => {
    if (drawReferenceEditedLine(ctx, line)) return;
    const paint = (text: string, x: number, y: number, style: ArticleLayoutTextLine["style"], scale = 1) => {
      if (!text) return;
      ctx.save(); ctx.font = `${style.fontStyle || "normal"} ${style.fontSize}px ${style.fontFamily}`;
      ctx.fillStyle = style.fill; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.globalAlpha = style.opacity ?? 1; const ink = ctx.measureText(text);
      ctx.translate(x, y); ctx.scale(scale, 1); ctx.fillText(text, 0, ink.actualBoundingBoxAscent); ctx.restore();
    };
    if (line.segments?.length) for (const segment of line.segments) paint(segment.text, segment.x, segment.y, segment.style, segment.scaleX ?? 1);
    else paint(line.text, line.x, line.y, line.style, line.scaleX ?? 1);
  };
  const block = (text: ArticleLayoutTextBlock) => { drawReferenceBlockFrame(ctx, text); for (const line of text.lineBoxes) paintLine(line); };
  block(layout.headline); block(layout.subheadline); block(layout.byline);
  for (const text of layout.swadeshPage1.textBlocks) block(text);
  drawReferenceBody(ctx, layout.body);
  ctx.restore();
}
