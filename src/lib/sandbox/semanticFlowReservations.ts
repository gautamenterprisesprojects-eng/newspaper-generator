import type {ArticleLayout} from "@/types/editor";
import type {RuntimeSlot} from "./types";
import type {SemanticRegion} from "./regions";
import {shapeFlowBands,type SandboxShape} from "./shapeGeometry";
import {regionTextInk} from "./regionInk";
/** Native leading includes script/font safety. Rebuild only shaped obstacles
 * against that measured advance; ordinary legacy reservations stay untouched. */
export function semanticFlowReservations(slot:RuntimeSlot,body:SemanticRegion,base:ArticleLayout,copy:string){
 const s=slot.settings.sandbox,reserved=slot.settings.reservedRegions??[];
 const shapes:{bounds:{x:number;y:number;width:number;height:number};shape:SandboxShape}[]=[];
 if(s.imageFlowBands&&s.imageBounds&&s.imageShape)shapes.push({bounds:{...s.imageBounds,x:slot.x+s.imageBounds.x,y:slot.y+s.imageBounds.y},shape:s.imageShape});
 for(const child of s.semanticFrame?.children??[])if(child.role==="exclusion"&&child.shape&&child.shape.mode!=="rectangle")shapes.push({bounds:{...child.bounds,x:slot.x+child.bounds.x,y:slot.y+child.bounds.y},shape:child.shape});
 if(!shapes.length)return reserved;
 const original=slot.article.regions?.regions.body,oldHeight=(original?.style.fontSize??slot.article.typography.bodyFontSize??11)*(original?.style.lineSpacing??slot.article.typography.bodyLineHeight??1.25),oldOrigin=slot.y+(original?.y??0);
 const old=shapes.flatMap(v=>shapeFlowBands(v.bounds,v.shape,oldHeight,oldOrigin));
 const retained=reserved.filter(r=>!old.some(b=>(["x","y","width","height"]as const).every(k=>Math.abs(r[k]-b[k])<.00001)));
 const size=body.style.fontSize,ink=regionTextInk(copy,{fontFamily:body.style.fontFamily,fontSize:size,fontStyle:`${body.style.italic?"italic ":""}${body.style.bold?(body.style.fontWeight??700):400}`,lineHeight:body.style.lineSpacing,fill:body.style.textColor});
 const native=base.body.columns.flatMap(c=>c.lines).reduce((n,l)=>Math.max(n,l.height*size/Math.max(1,l.style.fontSize)),0);
 const height=Math.max(size*body.style.lineSpacing,ink.bottom-ink.top+.6,native);
 return [...retained,...shapes.flatMap(v=>shapeFlowBands(v.bounds,v.shape,height,slot.y+body.y))];
}
