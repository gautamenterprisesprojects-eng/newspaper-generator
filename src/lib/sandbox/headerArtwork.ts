import { buildHeaderPrintModel, type HeaderPrintOperation } from "@/engines/HeaderSystem/HeaderPrintModel";
import { isLiveHeaderSvgUrl } from "@/engines/HeaderSystem/HeaderSvgTemplate";
import { getHeaderMaskSamplePoints } from "@/engines/HeaderSystem/HeaderSlotGeometry";
import { sampleImageColorsAt } from "@/lib/sampleImageColors";
import { getNewspaperFontStack } from "@/engines/FontManager/FontManagerEngine";
import { createCanvasFontString } from "@/engines/TypographyEngine/TextMeasure";
import { sandboxHeaderDocument, sandboxHeaderHeight, sandboxHeaderKey } from "./publisherHeader";
import { sandboxPhotoSource } from "./liveNews";
import { waitForSandboxFonts } from "./fonts";
import type { SandboxDocument } from "./types";

const cache=new Map<string,Promise<string>>();
async function retryHeader<T>(operation:()=>Promise<T>){try{return await operation();}catch{await new Promise(resolve=>setTimeout(resolve,200));return operation();}}
async function headerOperations(d:SandboxDocument):Promise<HeaderPrintOperation[]> {
 const h=d.header!,native=sandboxHeaderDocument(d),set=native.headerSystem.headerSets[native.headerSystem.activeHeaderSetId!],kind=d.pageKind==="front"?"front":"inside",url=kind==="front"?h.frontUrl:h.insideUrl;
 if(!url&&!d.generatedHeader){
  const x=d.pageMaster.contentX*72,w=d.pageMaster.contentWidth*72,front=kind==="front",height=sandboxHeaderHeight(d),day=new Date(h.date+"T12:00:00").toLocaleDateString("en-IN",{weekday:"long",day:"2-digit",month:"long",year:"numeric"});
  return [{kind:"text",id:"publication",text:h.publicationName,x,y:front?22:8,width:w,fontFamily:"serif",fontSize:front?34:18,fontWeight:"bold",color:"#111111",align:"center"},{kind:"text",id:"dateline",text:[h.city,day].filter(Boolean).join(", "),x,y:height-20,width:w-28,fontFamily:"sans",fontSize:9,fontWeight:"normal",color:"#333333",align:"left"},...(front?[]:[{kind:"text" as const,id:"folio",text:String(h.pageNumber),x:x+w-26,y:height-22,width:26,fontFamily:"sans" as const,fontSize:14,fontWeight:"bold" as const,color:"#111111",align:"right" as const}]),{kind:"rule",id:"rule",x1:x,y1:height-2,x2:x+w,y2:height-2,width:.5,color:"#111111"}];
 }
 if(url&&!isLiveHeaderSvgUrl(url)&&!d.generatedHeader){const colors=await sampleImageColorsAt(sandboxPhotoSource(url),getHeaderMaskSamplePoints(kind));if(colors)set[kind].maskColors=colors;}
 const model=await buildHeaderPrintModel(native,d.id);if(!model)throw Error("The publisher header could not be prepared.");
 if(isLiveHeaderSvgUrl(url)&&model.operations.some(o=>o.kind==="image"&&o.source===url))throw Error("The header template could not update its date or page number. Retry after checking the connection.");
 // Raster artwork has no editable number layer. Cover the folio at the native
 // template's far-right slot, preserving its sampled background colour.
 if(kind==="inside"&&!isLiveHeaderSvgUrl(url)&&!d.generatedHeader){
  const x=d.pageMaster.contentX*72,w=d.pageMaster.contentWidth*72,height=sandboxHeaderHeight(d),folio={x:x+w*.945,y:height*.18,width:w*.05,height:height*.6};
  const colors=await sampleImageColorsAt(sandboxPhotoSource(url),[{x:.995,y:.5}]);
  model.operations.push({kind:"rect",id:"folio-mask",...folio,color:colors?.[0]||"#ffffff"},{kind:"text",id:"folio",text:String(h.pageNumber),...folio,fontFamily:"sans",fontSize:Math.min(18,height*.36),fontWeight:"bold",color:"#111111",align:"center"});
 }
 return model.operations;
}
export async function sandboxHeaderArtwork(d:SandboxDocument):Promise<string> {
 if(d.headerMode!=="existing"||!d.header)return "";
 const key=sandboxHeaderKey(d);if(d.headerArtwork?.key===key)return d.headerArtwork.dataUrl;
 let pending=cache.get(key);if(pending)return pending;
 pending=retryHeader(async()=>{
  if(typeof Image==="undefined")throw Error("NATIVE_FALLBACK: Prepare publisher header in the editor.");
  await waitForSandboxFonts();const ops=await headerOperations(d),height=sandboxHeaderHeight(d),width=d.pageMaster.width*72,scale=300/72;
  const canvas=document.createElement("canvas");canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);const ctx=canvas.getContext("2d");if(!ctx)throw Error("Header artwork could not be rendered.");ctx.scale(scale,scale);
  for(const op of ops){
   if(op.kind==="image"){const image=new Image();image.src=sandboxPhotoSource(op.source);await image.decode();ctx.drawImage(image,op.x,op.y,op.width,op.height);}
   else if(op.kind==="rect"){ctx.fillStyle=op.color;ctx.fillRect(op.x,op.y,op.width,op.height);}
   else if(op.kind==="rule"){ctx.strokeStyle=op.color;ctx.lineWidth=op.width;ctx.beginPath();ctx.moveTo(op.x1,op.y1);ctx.lineTo(op.x2,op.y2);ctx.stroke();}
   else {const family=op.fontFamily==="serif"?getNewspaperFontStack("serif"):getNewspaperFontStack("sans");ctx.font=createCanvasFontString(family,op.fontSize,op.fontWeight);ctx.fillStyle=op.color;ctx.textBaseline="top";const measured=ctx.measureText(op.text),x=op.x+(op.align==="right"?op.width-measured.width:op.align==="center"?(op.width-measured.width)/2:0);ctx.fillText(op.text,Math.max(op.x,x),op.y,op.width);}
  }
  return canvas.toDataURL("image/png");
 });cache.set(key,pending);pending.catch(()=>cache.delete(key));if(cache.size>8)cache.delete(cache.keys().next().value!);return pending;
}
/** Render once on the foreground, then let the existing worker export it. */
export async function withPortableSandboxHeaders(document:SandboxDocument):Promise<SandboxDocument> {
 const pages=[document,...(document.editorial?.otherPages.map(p=>p.layout)||[])];
 const rendered=await Promise.all(pages.map(async p=>p.headerMode==="existing"&&p.header?{...p,headerArtwork:{key:sandboxHeaderKey(p),dataUrl:await sandboxHeaderArtwork(p)}}:p));
 const active=rendered[0];return active.editorial?{...active,editorial:{...active.editorial,otherPages:active.editorial.otherPages.map((page,i)=>({...page,layout:rendered[i+1]}))}}:active;
}
