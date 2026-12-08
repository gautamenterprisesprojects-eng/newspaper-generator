import {createCanvasFontString} from "@/engines/TypographyEngine/TextMeasure";
import type {ArticleLayoutTextBlock,ArticleTextStyle} from "@/types/editor";

const cache=new Map<string,{top:number;bottom:number}>();
/** Same top-baseline and Indic correction used by the native Sandbox renderer. */
export function regionTextInk(text:string,style:ArticleTextStyle){
 const key=JSON.stringify([text,style.fontFamily,style.fontSize,style.fontStyle,style.backgroundColor]);
 const old=cache.get(key);if(old)return old;
 const context=typeof document!=="undefined"?document.createElement("canvas").getContext("2d"):null;
 if(!context)return {top:0,bottom:style.fontSize*style.lineHeight};
 context.font=createCanvasFontString(style.fontFamily,style.fontSize,style.fontStyle);context.textBaseline="top";
 const m=context.measureText(text||"Ag"),display=/[\u0900-\u097f]/u.test(text)&&(style.fontSize>=13||/\b(600|700|800|900|bold)\b/i.test(style.fontStyle??"")||Boolean(style.backgroundColor&&style.backgroundColor!=="transparent"));
 const shift=display?Math.min(4,Math.max(2,style.fontSize*.1)):0,result={top:shift-m.actualBoundingBoxAscent,bottom:shift+m.actualBoundingBoxDescent};
 cache.set(key,result);if(cache.size>1000)cache.delete(cache.keys().next().value!);return result;
}
export function regionBlockBounds(block:ArticleLayoutTextBlock){
 const lines=block.lineBoxes.flatMap(l=>l.segments?.length?l.segments:[l]).filter(l=>l.text.trim());
 if(!lines.length)return {x:block.x,y:block.y,width:block.width,height:Math.max(1,block.height)};
 const top=Math.min(...lines.map(l=>l.y+regionTextInk(l.text,l.style).top)),bottom=Math.max(...lines.map(l=>l.y+regionTextInk(l.text,l.style).bottom));
 return {x:block.x,y:top,width:block.width,height:Math.max(1,bottom-top)};
}
export function regionLinePositions(texts:string[],style:ArticleTextStyle){
 if(!texts.length)return {ys:[],height:0};
 const ink=texts.map(t=>regionTextInk(t,style)),ys=[-ink[0].top];
 for(let i=1;i<texts.length;i++)ys.push(ys[i-1]+Math.max(style.fontSize*style.lineHeight,ink[i-1].bottom-ink[i].top+.6));
 return {ys,height:ys.at(-1)!+ink.at(-1)!.bottom};
}
