import { drawReferenceBody } from "@/engines/ReferenceEditing/ReferenceBodyTypography";
import { drawReferenceEditedLine, drawReferenceBlockFrame } from "@/engines/ReferenceEditing/ReferenceEditingPainter";
import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine } from "@/types/editor";
import { computeImageDrawRect } from "@/engines/ImagePlacement/computeImageDrawRect";
import { drawBhopalStoryArtwork, type BhopalArtwork } from "./BhopalPage2Artwork";

/** The same painter is used by the Konva preview and the print canvas. */
export function drawBhopalArticle(ctx: CanvasRenderingContext2D, box: ArticleBoxModel, layout: ArticleLayout, artwork: BhopalArtwork, photo?: CanvasImageSource | null, portrait?: CanvasImageSource | null) {
  if (!layout.bhopalPage2) return;
  ctx.save();ctx.beginPath();ctx.rect(0,0,box.width,box.height);ctx.clip();
  ctx.fillStyle="#FFFFFF";ctx.fillRect(0,0,box.width,box.height);
  drawBhopalStoryArtwork(ctx,layout.bhopalPage2.slotNumber,box.width,box.height,artwork);
  const paintLine=(line:ArticleLayoutTextLine)=>{
    if (drawReferenceEditedLine(ctx, line)) return;
    const paint=(text:string,x:number,y:number,style:ArticleLayoutTextLine["style"],scale=1)=>{
      if(!text)return;
      ctx.save();ctx.font=`${style.fontStyle||"normal"} ${style.fontSize}px ${style.fontFamily}`;
      ctx.fillStyle=style.fill;ctx.globalAlpha=style.opacity??1;ctx.textAlign="left";ctx.textBaseline="alphabetic";
      const ink=ctx.measureText(text);
      ctx.translate(x,y);ctx.scale(scale,1);ctx.fillText(text,0,ink.actualBoundingBoxAscent);ctx.restore();
    };
    if(line.segments?.length)for(const s of line.segments)paint(s.text,s.x,s.y,s.style,s.scaleX??1);
    else paint(line.text,line.x,line.y,line.style,line.scaleX??1);
  };
  const block=(block:ArticleLayoutTextBlock|null|undefined)=>{drawReferenceBlockFrame(ctx,block);if(block)for(const line of block.lineBoxes)paintLine(line);};
  block(layout.strap?.textBlock);block(layout.kicker?.textBlock);block(layout.headline);block(layout.subheadline);block(layout.byline);
  if(layout.image&&photo){
    const frame=layout.image,draw=computeImageDrawRect(frame,frame.crop);
    ctx.save();ctx.globalAlpha=frame.crop?.opacity??1;ctx.beginPath();ctx.rect(frame.x,frame.y,frame.width,frame.height);ctx.clip();
    ctx.drawImage(photo,draw.x,draw.y,draw.width,draw.height);ctx.restore();
  }
  if(layout.bhopalPage2.portrait&&portrait){const r=layout.bhopalPage2.portrait;ctx.drawImage(portrait,r.x,r.y,r.width,r.height);}
  block(layout.caption?.textBlock);block(layout.caption?.creditBlock);
  drawReferenceBody(ctx,layout.body);
  ctx.restore();
}
