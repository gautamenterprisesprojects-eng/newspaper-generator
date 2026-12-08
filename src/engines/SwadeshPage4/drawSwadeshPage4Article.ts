import { drawReferenceBody } from "@/engines/ReferenceEditing/ReferenceBodyTypography";
import { drawReferenceEditedLine, drawReferenceBlockFrame } from "@/engines/ReferenceEditing/ReferenceEditingPainter";
import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextLine, ArticleLayoutTextBlock } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";
import { drawSwadeshPage4Artwork, type SwadeshPage4Artwork } from "./SwadeshPage4Artwork";

export function drawSwadeshPage4Article(ctx: CanvasRenderingContext2D, box: ArticleBoxModel, layout: ArticleLayout, artwork: SwadeshPage4Artwork,
  photo?: CanvasImageSource | null, portraits: Record<string, CanvasImageSource | undefined> = {}, phase: "all" | "background" | "foreground" = "all") {
  if (!layout.swadeshPage4) return;
  ctx.save(); ctx.beginPath(); ctx.rect(0,0,box.width,box.height); ctx.clip();
  if (phase !== "foreground") { ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0,0,box.width,box.height); drawSwadeshPage4Artwork(ctx,layout.swadeshPage4.slotNumber,box.width,box.height,artwork); }
  if (phase === "background") { ctx.restore(); return; }
  if (photo && layout.image) {
    const frame = layout.image, draw = computeImageDrawRect(frame,frame.crop);
    ctx.save(); ctx.globalAlpha = frame.crop?.opacity ?? 1; ctx.beginPath(); ctx.rect(frame.x,frame.y,frame.width,frame.height); ctx.clip(); ctx.drawImage(photo,draw.x,draw.y,draw.width,draw.height); ctx.restore();
  }
  for (const portrait of layout.swadeshPage4.portraits) if (portraits[portrait.key]) ctx.drawImage(portraits[portrait.key]!,portrait.x,portrait.y,portrait.width,portrait.height);
  const paintLine = (line: ArticleLayoutTextLine) => {
    if (drawReferenceEditedLine(ctx, line)) return;
    const paint = (text: string, x: number, y: number, style: ArticleLayoutTextLine["style"], scale = 1) => {
      if (!text) return; ctx.save(); ctx.font = `${style.fontStyle || "normal"} ${style.fontSize}px ${style.fontFamily}`; ctx.fillStyle = style.fill; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      const ink = ctx.measureText(text); ctx.translate(x,y); ctx.scale(scale,1); ctx.fillText(text,0,ink.actualBoundingBoxAscent); ctx.restore();
    };
    if (line.segments?.length) for (const s of line.segments) paint(s.text,s.x,s.y,s.style,s.scaleX ?? 1); else paint(line.text,line.x,line.y,line.style,line.scaleX ?? 1);
  };
  const block = (b: ArticleLayoutTextBlock) => { drawReferenceBlockFrame(ctx, b); for (const line of b.lineBoxes) paintLine(line); };
  block(layout.headline); block(layout.byline); for (const b of layout.swadeshPage4.textBlocks) block(b);
  drawReferenceBody(ctx, layout.body);
  ctx.restore();
}
