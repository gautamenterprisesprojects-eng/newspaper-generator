import { drawReferenceBody } from "@/engines/ReferenceEditing/ReferenceBodyTypography";
import { drawReferenceEditedLine, drawReferenceBlockFrame } from "@/engines/ReferenceEditing/ReferenceEditingPainter";
import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";
import { drawShabdPage1StoryArtwork } from "./ShabdPage1Artwork";

/** Shared print/editor painter; existing photo crop controls remain available. */
export function drawShabdPage1Article(ctx: CanvasRenderingContext2D, box: ArticleBoxModel, layout: ArticleLayout,
  photo?: CanvasImageSource | null, phase: "all" | "background" | "foreground" = "all") {
  if (!layout.shabdPage1) return;
  // The reference feature rule is centred on its frame edge. Retain both
  // halves of the 0.603 pt stroke in the surrounding white gutter.
  const ruleBleed=layout.shabdPage1.slotNumber===5?.302*box.width/501.719:0;
  ctx.save(); ctx.beginPath(); ctx.rect(-ruleBleed, -ruleBleed, box.width+ruleBleed*2, box.height+ruleBleed*2); ctx.clip();
  if (phase !== "foreground") {
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, box.width, box.height);
    drawShabdPage1StoryArtwork(ctx, layout.shabdPage1.slotNumber, box.width, box.height, layout.shabdPage1.hasSubheadline);
  }
  if (phase === "background") { ctx.restore(); return; }
  for(const frame of [layout.image,layout.shabdPage1.insetImage])if(frame&&photo){
    const draw=computeImageDrawRect(frame,frame.crop);
    ctx.save();ctx.globalAlpha=frame.crop?.opacity??1;ctx.beginPath();ctx.rect(frame.x,frame.y,frame.width,frame.height);ctx.clip();
    const source=photo as {naturalWidth?:number;naturalHeight?:number;width?:number;height?:number};
    const aspect=(source.naturalWidth||source.width||frame.width)/(source.naturalHeight||source.height||frame.height);
    const width=Math.max(draw.width,draw.height*aspect),height=width/aspect;
    ctx.drawImage(photo,draw.x+(draw.width-width)/2,draw.y+(draw.height-height)/2,width,height);ctx.restore();
  }
  for(const p of layout.shabdPage1.overlayPanels){ctx.fillStyle="#FFFFFF";ctx.fillRect(p.x,p.y,p.width,p.height);}
  if(layout.shabdPage1.insetImage&&photo){const p=layout.shabdPage1.insetImage;ctx.strokeStyle="#808285";ctx.lineWidth=.603;ctx.strokeRect(p.x,p.y,p.width,p.height);}
  if(layout.shabdPage1.slotNumber===6){ctx.save();ctx.scale(box.width/217.826,box.height/512.419);ctx.strokeStyle="#939598";ctx.lineWidth=1.006;ctx.beginPath();ctx.moveTo(132.102,310.086);ctx.lineTo(215.737,310.086);ctx.stroke();ctx.restore();}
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
  for (const extra of layout.shabdPage1.textBlocks) block(extra);
  drawReferenceBody(ctx, layout.body);
  ctx.restore();
}
