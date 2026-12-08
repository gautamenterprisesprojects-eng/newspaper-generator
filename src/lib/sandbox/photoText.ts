import {createRegion,validateRegions,type SemanticRegion} from "./regions";
import type {ArticleBoxModel,ArticleLayout,StoryFrame} from "@/types/editor";
import type {SandboxElement} from "./types";

/** Deliberate photo lettering, owned by the photo rather than a body exclusion.
 * Reference dimensions keep its relative position when the photo is resized.
 * Font sizes and source copy remain independent of image dimensions. */
export type PhotoTextOverlay={id:string;copy:string;referenceWidth:number;referenceHeight:number;region:SemanticRegion;locked?:boolean};
export type PhotoTextPreset="headline"|"left"|"bottom";
type PlainComposer=(element:SandboxElement)=>{story:StoryFrame;layout:ArticleLayout;overflow:boolean};
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(value,Math.max(min,max)));

export function resolvePhotoText(overlay:PhotoTextOverlay,photo:ArticleBoxModel):SemanticRegion {
 const sx=photo.width/Math.max(.01,overlay.referenceWidth),sy=photo.height/Math.max(.01,overlay.referenceHeight),r=overlay.region;
 const width=clamp(r.width*sx,1,photo.width),height=clamp(r.height*sy,1,photo.height);
 return {...r,x:clamp(r.x*sx,0,photo.width-width),y:clamp(r.y*sy,0,photo.height-height),width,height,padding:Math.min(r.padding,width/2-.01,height/2-.01)};
}
export function createPhotoText(id:string,photo:ArticleBoxModel,preset:PhotoTextPreset="headline"):PhotoTextOverlay {
 const left=preset==="left",bottom=preset==="bottom";
 const region=createRegion({x:photo.width*.025,y:photo.height*(bottom ? .73 : left ? .25 : .025),width:photo.width*(left ? .42 : .95),height:photo.height*(left ? .43 : bottom ? .24 : .22)});
 Object.assign(region,{xMode:"MANUAL",yMode:"MANUAL",widthMode:"MANUAL",heightMode:"MANUAL",padding:0,autoFit:true});
 region.style={...region.style,fontFamily:"Cliff Noto Sans Devanagari",fontSize:clamp(photo.width*(left ? .05 : bottom ? .04 : .07),bottom?9:12,bottom?24:left?28:40),bold:true,fontWeight:700,lineSpacing:1.12,textColor:left?"#007eac":bottom?"#ffffff":"#111111",backgroundColor:bottom?"#111111":left?"none":"#ffffff",backgroundOpacity:bottom?75:85};
 return {id,copy:"",referenceWidth:photo.width,referenceHeight:photo.height,region};
}
/** Normalise only the edited overlay. Siblings, locks and photo bytes are untouched. */
export function updatePhotoText(overlays:PhotoTextOverlay[],id:string,photo:ArticleBoxModel,patch:Partial<Pick<PhotoTextOverlay,"copy"|"region">>):PhotoTextOverlay[] {
 return overlays.map(o=>o.id!==id||o.locked?o:{...o,referenceWidth:photo.width,referenceHeight:photo.height,region:patch.region??resolvePhotoText(o,photo),...(patch.copy!==undefined?{copy:patch.copy}:{})});
}
const touches=(a:ArticleBoxModel,b:ArticleBoxModel,gap=1)=>a.x<b.x+b.width+gap-.01&&a.x+a.width>b.x-gap+.01&&a.y<b.y+b.height+gap-.01&&a.y+a.height>b.y-gap+.01;
/** Photo lettering may cover the image, but not another lettering frame. Keep
 * a dragged frame's size; a resize may stop at the nearest neighbouring edge.
 * No other component, photograph or body is moved to make room. */
export function safePhotoTextRegion(region:SemanticRegion,photo:ArticleBoxModel,others:PhotoTextOverlay[],resize=false):SemanticRegion|undefined {
 const r=resolvePhotoText({id:"probe",copy:"",referenceWidth:photo.width,referenceHeight:photo.height,region},photo),barriers=others.filter(o=>o.region.visible).map(o=>resolvePhotoText(o,photo));
 const clear=(b:ArticleBoxModel)=>b.x>=0&&b.y>=0&&b.x+b.width<=photo.width+.01&&b.y+b.height<=photo.height+.01&&!barriers.some(o=>touches(b,o));
 if(clear(r))return r;
 if(resize){
  const widths=[r.width,...barriers.map(o=>o.x-r.x-1)],heights=[r.height,...barriers.map(o=>o.y-r.y-1)];
  return widths.flatMap(width=>heights.map(height=>({...r,width,height,padding:Math.min(r.padding,width/2-.01,height/2-.01)}))).filter(b=>b.width>=Math.min(16,r.width)&&b.height>=Math.min(8,r.height)&&b.width<=r.width&&b.height<=r.height&&clear(b)).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
 }
 const xs=[r.x,0,photo.width-r.width,...barriers.flatMap(o=>[o.x-r.width-1,o.x+o.width+1])],ys=[r.y,0,photo.height-r.height,...barriers.flatMap(o=>[o.y-r.height-1,o.y+o.height+1])];
 return xs.flatMap(x=>ys.map(y=>({...r,x,y}))).filter(clear).sort((a,b)=>Math.hypot(a.x-r.x,a.y-r.y)-Math.hypot(b.x-r.x,b.y-r.y)||a.y-b.y||a.x-b.x)[0];
}
export function placePhotoText(overlay:PhotoTextOverlay,photo:ArticleBoxModel,others:PhotoTextOverlay[]):PhotoTextOverlay {
 const original=resolvePhotoText(overlay,photo);
 for(const scale of [1,.8,.6,.4,.25]){
  const r={...original,width:Math.max(Math.min(48,photo.width),original.width*scale),height:Math.max(Math.min(12,photo.height),original.height*scale)},region=safePhotoTextRegion(r,photo,others);
  if(region)return {...overlay,referenceWidth:photo.width,referenceHeight:photo.height,region};
 }
 throw Error("No clear space remains for another text layer. Resize the existing lettering or make the photo larger.");
}
export function validatePhotoText(overlays:PhotoTextOverlay[]|undefined){
 if(overlays===undefined)return;
 if(!Array.isArray(overlays)||overlays.length>12)throw Error("Use up to 12 text boxes over one photograph.");
 const ids=new Set<string>();
 for(const o of overlays){
  if(!o||typeof o.id!=="string"||!o.id||o.id.length>160||ids.has(o.id)||typeof o.copy!=="string"||o.copy.length>5000||![o.referenceWidth,o.referenceHeight].every(n=>Number.isFinite(n)&&n>=.01&&n<=10000)||(o.locked!==undefined&&typeof o.locked!=="boolean"))throw Error("Invalid text-over-image component.");
  ids.add(o.id);validateRegions({version:1,referenceWidth:o.referenceWidth,autoStack:false,pushBody:false,regions:{strap:o.region}});
 }
}
export function photoTextElement(overlay:PhotoTextOverlay,photo:ArticleBoxModel,ownerId:string):SandboxElement {
 const r=resolvePhotoText(overlay,photo);
 return {id:ownerId+":photo-text:"+overlay.id,kind:"text",name:"Text over image",bounds:{x:photo.x+r.x,y:photo.y+r.y,width:r.width,height:r.height},zIndex:0,locked:!!overlay.locked,sizeLocked:false,hidden:!r.visible,style:{fill:"#ffffff",border:"#111111",borderWidth:0,radius:0},text:{copy:overlay.copy,region:{...r,x:0,y:0}}};
}
export function composePhotoTextLayers(overlays:PhotoTextOverlay[]|undefined,photo:ArticleBoxModel,ownerId:string,compose:PlainComposer){
 const layers=(overlays??[]).filter(o=>o.region.visible).map(o=>{
  let element=photoTextElement(o,photo,ownerId),result=compose(element);
  if(o.region.autoFit&&result.overflow&&o.region.style.fontSize>6){
   let low=6,high=o.region.style.fontSize,best:typeof result|undefined,bestElement:typeof element|undefined,fallback:typeof result|undefined,fallbackElement:typeof element|undefined;
   for(let pass=0;pass<12;pass++){
    const size=pass===0?6:(low+high)/2,probe={...element,text:{...element.text!,region:{...element.text!.region,style:{...element.text!.region.style,fontSize:size}}}},next=compose(probe);
    if(pass===0){fallback=next;fallbackElement=probe;}
    if(next.overflow)high=size;else{low=size;best=next;bestElement=probe;}
    if(high-low<.02)break;
   }
   if(best&&bestElement){element=bestElement;result=best;}
   else if(fallback&&fallbackElement){element=fallbackElement;result=fallback;}
  }
  return {id:element.id,kind:"photoText",...result,element,clip:photo,overlayId:o.id,issues:result.overflow?["Text over image exceeds its box. Resize the text box, reduce its font or shorten the copy; the complete source is retained."]:[]};
 });
 for(const [i,a]of layers.entries())for(const b of layers.slice(i+1))if(touches(a.element.bounds,b.element.bounds,0))a.issues.push("Text over image overlaps another photo text layer. Move or resize the lettering; the original copy is retained.");
 return layers;
}
