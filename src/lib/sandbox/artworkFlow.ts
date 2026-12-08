import {generateTextRegions} from "@/engines/RegionEngine/RegionEngine";
import {measureParagraph} from "@/engines/TypographyEngine/TypographyEngine";
import type {ArticleBoxModel,ArticleLayoutTextBlock,ArticleLayoutTextLine,ArticleLayoutTextSegment} from "@/types/editor";
import type {SemanticRegion} from "./regions";
import {regionTextInk} from "./regionInk";
export type ArtworkFlowBlock=ArticleLayoutTextBlock&{sandboxObstacleFlow?:boolean};
/** Native region subtraction and native paragraph wrapping, projected into the
 * existing heading block. Row segments retain holes through native frame/PDF
 * alignment without changing any shared composition or rendering engine. */
export function flowSandboxHeading(region:SemanticRegion,text:string,base:ArticleLayoutTextBlock,obstacles:ArticleBoxModel[],limit:number):{region:SemanticRegion;block:ArtworkFlowBlock}{
 if(!region.visible||!text.trim()||!obstacles.some(o=>o.x<region.x+region.width&&o.x+o.width>region.x&&o.y<region.y+region.height&&o.y+o.height>region.y))return {region,block:base};
 const style={...base.style,align:"left" as const},scale=region.style.textWidth/100,x=region.x+region.padding,width=region.width-region.padding*2,top=region.y+region.padding,automatic=region.heightMode==="AUTO",bottom=automatic?limit:region.y+region.height-region.padding,wholeInk=regionTextInk(text,style),inkHeight=wholeInk.bottom-wholeInk.top,advance=Math.max(style.fontSize*style.lineHeight,inkHeight+.6),maxRows=typeof region.maxLines==="number"?region.maxLines:1000;
 let remaining=text.replace(/\s+/gu," ").trim(),rowTop=top,usedBottom=top,attempts=0;
 const lines:ArticleLayoutTextLine[]=[];
 while(remaining&&lines.length<maxRows&&rowTop+inkHeight<=bottom+.01&&attempts++<1000){
  const band=obstacles.filter(o=>o.x<x+width&&o.x+o.width>x&&o.y<rowTop+advance&&o.y+o.height>rowTop),spans=generateTextRegions({articleWidth:width,articleHeight:advance,columnCount:1,columnGap:0,imageRect:{x:0,y:0,width:0,height:0},obstacleRects:band.map(o=>({x:o.x-x,y:0,width:o.width,height:advance}))}).regions.filter(r=>r.height>=advance-.01&&r.width>=Math.min(width,style.fontSize*2.5*scale)).sort((a,b)=>a.x-b.x);
  if(!spans.length){const next=Math.min(...band.map(o=>o.y+o.height).filter(y=>y>rowTop));rowTop=Number.isFinite(next)?Math.max(rowTop+1,next+.1):rowTop+advance;continue;}
  const segments:ArticleLayoutTextSegment[]=[];
  for(const span of spans){
   if(!remaining)break;const result=measureParagraph({text:remaining,...style,width:span.width/scale,maxLines:1}),line=result.lines[0];if(!line||line.end<=0||line.width*scale>span.width+.1)continue;
   const ink=regionTextInk(line.text,style),align=region.style.alignment,physicalX=x+span.x+(align==="center"?(span.width-line.width*scale)/2:align==="right"?span.width-line.width*scale:0),y=rowTop-ink.top;
   segments.push({x:x+(physicalX-x)/scale,y,width:line.width,height:advance,text:line.text,style});remaining=remaining.slice(line.end).trimStart();usedBottom=Math.max(usedBottom,y+ink.bottom);
  }
  if(!segments.length){rowTop+=advance;continue;}
  lines.push({x,y:Math.min(...segments.map(s=>s.y)),width,height:advance,text:segments.map(s=>s.text).join(" "),style,segments,scaleX:scale,sandboxTextScaleX:scale});rowTop+=advance;
 }
 const next={...region,height:automatic?Math.max(1,usedBottom-region.y+region.padding):region.height},block:ArtworkFlowBlock={...base,...{x:next.x,y:next.y,width:next.width,height:next.height},style,lineBoxes:lines,wrappedLines:lines.map(l=>l.text),lineCount:lines.length,overflow:!!remaining,sandboxObstacleFlow:true,layoutBounds:{x,y:next.y+next.padding,width,height:Math.max(1,next.height-next.padding*2)}};
 if(base.containerStyle){block.containerBounds={x:next.x,y:next.y,width:next.width,height:next.height};block.frameBounds=undefined;block.containerStyle={...base.containerStyle,contentHorizontalAlignment:"left",contentVerticalAlignment:"top"};}
 return {region:next,block};
}
