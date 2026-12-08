import { drawReferenceBody } from "@/engines/ReferenceEditing/ReferenceBodyTypography";
import { drawReferenceEditedLine, drawReferenceBlockFrame } from "@/engines/ReferenceEditing/ReferenceEditingPainter";
import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";
import { drawSwadeshPage5Artwork, type SwadeshPage5Artwork } from "./SwadeshPage5Artwork";
import { SWADESH_PAGE5_SLOTS } from "./SwadeshPage5Geometry";

/** One painter for the editable canvas and print export. Photos keep existing crop controls. */
export function drawSwadeshPage5Article(ctx: CanvasRenderingContext2D, box: ArticleBoxModel, layout: ArticleLayout, artwork: SwadeshPage5Artwork, photo?: CanvasImageSource | null, phase: "all" | "background" | "foreground" = "all") {
  if (!layout.swadeshPage5) return;
  const slot = layout.swadeshPage5.slotNumber;
  ctx.save(); ctx.beginPath();
  if (slot === 2) {
    // The source headline reaches over article 3. Keep the empty lower-right
    // area transparent even if the editor changes these articles' stacking order.
    const source = SWADESH_PAGE5_SLOTS[1];
    const top = (159.5 - source.y) / source.height * box.height;
    ctx.rect(0, 0, box.width, top);
    ctx.rect(0, top, (124.37 - source.x) / source.width * box.width, box.height - top);
  } else ctx.rect(0, 0, box.width, box.height);
  ctx.clip();
  if (phase !== "foreground") {
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, box.width, box.height);
    drawSwadeshPage5Artwork(ctx, slot, box.width, box.height, artwork, Boolean(layout.image));
  }
  if (phase === "background") { ctx.restore(); return; }
  if (layout.image && photo) {
    const frame = layout.image, draw = computeImageDrawRect(frame, frame.crop);
    ctx.save(); ctx.globalAlpha = frame.crop?.opacity ?? 1; ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.width, frame.height); ctx.clip();
    ctx.drawImage(photo, draw.x, draw.y, draw.width, draw.height); ctx.restore();
  }
  drawSwadeshPage5Artwork(ctx, slot, box.width, box.height, artwork, Boolean(layout.image), true);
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
  for (const text of layout.swadeshPage5.textBlocks) block(text);
  drawReferenceBody(ctx, layout.body);
  ctx.restore();
}
