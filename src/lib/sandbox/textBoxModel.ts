import type {ArticleBoxModel} from "@/types/editor";
import type {SandboxElement} from "./types";
import {createRegion,validateRegions,type SemanticRegion} from "./regions";
import {newId,pt} from "./model";
import {findFrameSpace} from "./placement";
import {validatePhotoText,type PhotoTextOverlay} from "./photoText";

export type TextBoxPartKind="headline"|"subheadline"|"byline"|"fact"|"image";
export type TextBoxPart={id:string;kind:TextBoxPartKind;copy:string;region:SemanticRegion;locked?:boolean;
 image?:{dataUrl:string;name:string;captionEnabled:boolean;caption:string;captionRegion:SemanticRegion;textOverlays?:PhotoTextOverlay[]}};
export type TextBoxNews={version:1;referenceWidth:number;columns:number;gutter:number;backgroundColor:string|"none";parts:TextBoxPart[]};
export const textBoxPartName=(p:TextBoxPart)=>({headline:"Headline",subheadline:"Subheadline",byline:"Byline",fact:"Fact / text",image:"Image"})[p.kind];
export function textBoxColumnAvailable(e:SandboxElement,n:number,gutter=e.text?.news?.gutter??6){
 const width=e.bounds.width-2*(e.text?.region.padding??3);
 return n>=1&&n<=8&&Number.isInteger(n)&&(n===1||((width-(n-1)*gutter)/n>=pt(40)));
}
export function enableTextBoxNews(e:SandboxElement):SandboxElement {
 if(!e.text||e.text.news)return e;
 const w=e.bounds.width-2*e.text.region.padding;
 let columns=w<pt(80)?1:w<=pt(140)?2:Math.ceil(w/pt(70));
 while(columns>1&&!textBoxColumnAvailable(e,columns))columns--;
 return {...e,style:{...e.style,borderWidth:Math.max(.5,e.style.borderWidth)},text:{...e.text,news:{version:1,referenceWidth:e.bounds.width,columns,gutter:6,backgroundColor:"none",parts:[]}}};
}
/** Parent movement leaves local geometry untouched; resizing scales widths only.
 * Heading/body heights, type sizes and the image aspect authored by the user
 * are independent. Normalise once before committing a component edit. */
export function normaliseTextBoxNews(e:SandboxElement):TextBoxNews {
 const n=e.text?.news;if(!n)throw Error("Choose a text box with news components.");
 const scale=e.bounds.width/Math.max(1,n.referenceWidth);
 return {...n,referenceWidth:e.bounds.width,parts:n.parts.map(p=>({...p,region:{...p.region,x:p.region.x*scale,width:p.region.width*scale},image:p.image?{...p.image,captionRegion:{...p.image.captionRegion}}:undefined}))};
}
export function updateTextBoxNews(e:SandboxElement,patch:Partial<TextBoxNews>):SandboxElement {
 const base=enableTextBoxNews(e);return {...base,text:{...base.text!,news:{...normaliseTextBoxNews(base),...patch}}};
}
export function updateTextBoxPart(e:SandboxElement,id:string,patch:Partial<TextBoxPart>,caption=false):SandboxElement {
 const news=normaliseTextBoxNews(e);
 return updateTextBoxNews(e,{parts:news.parts.map(p=>p.id!==id||p.locked?p:caption&&p.image?{...p,image:{...p.image,...(patch.copy!==undefined?{caption:patch.copy}:{}),...(patch.region?{captionRegion:patch.region}:{})}}:{...p,...patch})});
}
export function addTextBoxPart(e:SandboxElement,kind:TextBoxPartKind,bodyTop:number,image?:{dataUrl:string;name:string},occupiedBounds?:ArticleBoxModel[]):{element:SandboxElement;id:string} {
 const base=enableTextBoxNews(e),news=normaliseTextBoxNews(base),padding=base.text!.region.padding,width=Math.max(1,base.bounds.width-padding*2);
 if(news.parts.length>=30)throw Error("This text box already has 30 components.");
 if(!["fact","image"].includes(kind)&&news.parts.some(p=>p.kind===kind))return {element:base,id:news.parts.find(p=>p.kind===kind)!.id};
 if(kind==="image"&&(!image||news.parts.filter(p=>p.kind==="image").length>=12))throw Error("Choose a PNG/JPEG photograph. Up to 12 images fit in one text box.");
 const size=kind==="headline"?24:kind==="subheadline"?14:kind==="byline"?10:11;
 const region=createRegion({x:padding,y:0,width,height:kind==="headline"?40:kind==="subheadline"?24:kind==="byline"?18:90});
 region.style={...base.text!.region.style,fontSize:size,bold:["headline","subheadline","byline"].includes(kind),fontWeight:["headline","subheadline","byline"].includes(kind)?700:400,backgroundColor:kind==="fact"?"#fff3dd":"none",alignment:kind==="headline"||kind==="subheadline"?"center":"left"};
 region.padding=2.5;region.autoFit=kind==="headline"||kind==="subheadline";region.preferredLines=kind==="subheadline"?1:"auto";region.maxLines=kind==="subheadline"?1:kind==="headline"?3:"auto";
 if(kind==="fact"||kind==="image"){
  const col=(width-(news.columns-1)*news.gutter)/news.columns,desired={width:Math.min(width,kind==="image"?col:Math.max(col,width*.38)),height:Math.min(100,Math.max(32,(base.bounds.height-bodyTop-padding)*.28))};
  // Room for a real caption is included in placement, even before it is typed.
  const space={x:padding,y:0,width,height:Math.max(1,base.bounds.height-bodyTop-padding)};
  const occupied=occupiedBounds??news.parts.filter(p=>["fact","image"].includes(p.kind)).map(p=>({...p.region,height:p.region.height+(p.image?.captionEnabled?32:0)}));
  const at=findFrameSpace(space,occupied,{width:desired.width,height:desired.height+(kind==="image"?32:0)},Math.max(3,news.gutter),{width:20,height:kind==="image"?52:20});
  if(!at)throw Error("Make this text box taller or smaller components before adding another box.");
  const height=Math.min(desired.height,at.height-(kind==="image"?32:0));if(height<20)throw Error("Make this text box taller before adding another component.");
  Object.assign(region,{x:at.x,y:at.y,width:at.width,height,xMode:"MANUAL",yMode:"AUTO",widthMode:"MANUAL",heightMode:kind==="fact"?"AUTO":"MANUAL",autoFit:false});
 }
 const id=newId(),part:TextBoxPart={id,kind,copy:"",region};
 if(image&&kind==="image"){
  const captionRegion=createRegion({x:0,y:0,width:region.width,height:28});captionRegion.padding=2.5;captionRegion.style={...region.style,fontSize:9,bold:false,fontWeight:400,backgroundColor:"#edf3f8",textColor:"#52677d"};
  part.image={...image,captionEnabled:true,caption:"",captionRegion};
 }
 return {element:updateTextBoxNews(base,{parts:[...news.parts,part]}),id};
}
export function validateTextBoxNews(e:SandboxElement){
 const n=e.text?.news;if(!n)return;
 if(n.version!==1||!Number.isFinite(n.referenceWidth)||n.referenceWidth<=0||n.referenceWidth>10000||!Number.isInteger(n.columns)||n.columns<1||n.columns>8||!Number.isFinite(n.gutter)||n.gutter<0||n.gutter>30||!(n.backgroundColor==="none"||/^#[0-9a-f]{6}$/i.test(n.backgroundColor))||!Array.isArray(n.parts)||n.parts.length>30)throw Error("Invalid text box news components.");
 const ids=new Set<string>(),single=new Set<string>();let images=0,bytes=0;
 for(const p of n.parts){
  if(!p||typeof p.id!=="string"||!p.id||ids.has(p.id)||!["headline","subheadline","byline","fact","image"].includes(p.kind)||typeof p.copy!=="string"||p.copy.length>50000||(p.locked!==undefined&&typeof p.locked!=="boolean"))throw Error("Invalid text box component.");
  ids.add(p.id);if(!["fact","image"].includes(p.kind)){if(single.has(p.kind))throw Error("Duplicate text box heading/byline.");single.add(p.kind);}
  validateRegions({version:1,referenceWidth:n.referenceWidth,autoStack:false,pushBody:false,regions:{strap:p.region}});
  const scale=e.bounds.width/Math.max(1,n.referenceWidth);if(Math.max(Math.abs(p.region.x*scale),p.region.width*scale)>10000)throw Error("Invalid scaled text box component geometry.");
  if(p.kind==="image"){
   images++;const i=p.image;if(!i||typeof i.name!=="string"||i.name.length>250||typeof i.dataUrl!=="string"||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(i.dataUrl)||i.dataUrl.length>3_500_000||typeof i.caption!=="string"||i.caption.length>5000||typeof i.captionEnabled!=="boolean")throw Error("Text box images must be portable PNG/JPEG photographs.");
   validatePhotoText(i.textOverlays);
   bytes+=i.dataUrl.length;validateRegions({version:1,referenceWidth:n.referenceWidth,autoStack:false,pushBody:false,regions:{caption:i.captionRegion}});
  }else if(p.image)throw Error("Unexpected text box photograph.");
 }
 if(images>12||bytes>32_000_000)throw Error("This text box has too many image bytes.");
}
export function textBoxRectUnion(a:ArticleBoxModel,b:ArticleBoxModel):ArticleBoxModel {const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,width:Math.max(a.x+a.width,b.x+b.width)-x,height:Math.max(a.y+a.height,b.y+b.height)-y};}
