import { drawReferenceBody } from "@/engines/ReferenceEditing/ReferenceBodyTypography";
import { drawReferenceEditedLine, drawReferenceBlockFrame } from "@/engines/ReferenceEditing/ReferenceEditingPainter";
import { SHABD_PAGE6_SLOTS } from "./ShabdPage6Geometry";
import { SHABD_PAGE6_CONTOURS } from "./ShabdPage6Contours";
import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";
import { drawShabdPage6StoryArtwork } from "./ShabdPage6Artwork";

/** Shared print/editor painter; existing photo crop controls remain available. */
export function drawShabdPage6Article(ctx: CanvasRenderingContext2D, box: ArticleBoxModel, layout: ArticleLayout,
  photo?: CanvasImageSource | null, phase: "all" | "background" | "foreground" = "all") {
  if (!layout.shabdPage6) return;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, box.width, box.height); ctx.clip();
  if (phase !== "foreground") {
    drawShabdPage6StoryArtwork(ctx, layout.shabdPage6.slotNumber, box.width, box.height, layout.shabdPage6.hasSubheadline);
  }
  if (phase === "background") { ctx.restore(); return; }
  const number=layout.shabdPage6.slotNumber, slot=SHABD_PAGE6_SLOTS[number-1];
  const photoFrame = (frame: NonNullable<ArticleLayout["image"]>, contour = false, fade = false) => {
    if (!photo) return;
    const draw=computeImageDrawRect(frame,frame.crop);
    ctx.save(); ctx.globalAlpha=frame.crop?.opacity ?? 1;
    ctx.beginPath();
    if (contour) {
      const points=SHABD_PAGE6_CONTOURS[number];
      points.forEach((p,i)=>{ const x=(p[0]-slot.x)*box.width/slot.width,y=(p[1]-slot.y)*box.height/slot.height; if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y); });
      ctx.closePath();
    } else ctx.rect(frame.x,frame.y,frame.width,frame.height);
    ctx.clip();
    const source = photo as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
    const aspect = (source.naturalWidth || source.width || frame.width) / (source.naturalHeight || source.height || frame.height);
    const width = Math.max(draw.width, draw.height * aspect), height = width / aspect;
    ctx.drawImage(photo,draw.x+(draw.width-width)/2,draw.y+(draw.height-height)/2,width,height);
    if(fade) {
      const gradient=ctx.createLinearGradient(0,frame.y+frame.height*.82,0,frame.y+frame.height);
      gradient.addColorStop(0,"rgba(255,255,255,0)"); gradient.addColorStop(1,"#FFFFFF");
      ctx.fillStyle=gradient;ctx.fillRect(frame.x,frame.y+frame.height*.82,frame.width,frame.height*.18);
    }
    ctx.restore();
  };
  if(layout.image)photoFrame(layout.image,number===3||number===4,number===1||number===5);
  if(layout.shabdPage6.insetImage) {
    photoFrame(layout.shabdPage6.insetImage);
    const f=layout.shabdPage6.insetImage;ctx.strokeStyle="#231F20";ctx.lineWidth=.497;ctx.strokeRect(f.x,f.y,f.width,f.height);
  }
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
  for (const extra of layout.shabdPage6.textBlocks) block(extra);
  drawReferenceBody(ctx, layout.body);
  ctx.restore();
}
