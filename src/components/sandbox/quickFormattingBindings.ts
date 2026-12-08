import type {QuickTarget,QuickNumber} from "@/components/editor/quickFormatting";
import {NEWSPAPER_FONT_DEFINITIONS} from "@/engines/FontManager/FontManagerEngine";
import type {SemanticRegion,RegionStyle,RegionKind} from "@/lib/sandbox/regions";
import type {SandboxDocument,SandboxElement} from "@/lib/sandbox/types";
import {pt,mm} from "@/lib/sandbox/model";
import {normaliseTextBoxNews,updateTextBoxPart,enableTextBoxNews,updateTextBoxNews,textBoxColumnAvailable} from "@/lib/sandbox/textBoxModel";
import {resolvePhotoText,updatePhotoText} from "@/lib/sandbox/photoText";
import {articleForProperties,syncArticleRegionControls} from "@/lib/sandbox/regions";
import {bodyColumnAvailable} from "@/lib/sandbox/appearance";
import {semanticOwner} from "@/lib/sandbox/semanticChildren";

const fonts=[...new Set(NEWSPAPER_FONT_DEFINITIONS.map(f=>f.family))];
const number=(value:number,min:number,max:number,set:(n:number)=>void,unit="pt",step=.1):QuickNumber=>({value,min,max,set,unit,step});
/** Same region patch path used by SandboxRegionToolbar. No geometry projection
 * or composition is performed to show shortcut values. */
export function regionQuickTarget(id:string,label:string,r:SemanticRegion,change:(patch:Partial<SemanticRegion>)=>void,kind:RegionKind="body",minimum?:number,maximum=144):QuickTarget{
 const s=r.style,style=(patch:Partial<RegionStyle>)=>change({style:{...s,...patch}}),min=minimum??(kind==="body"||kind==="subheadline"?8:6);
 return {id,label,scope:`${kind} field`,
  ...(kind==="body"?{columns:{value:String(r.columns??1),options:[1,2,3,4,5,6,7,8].map(String),set:(value:string)=>{const columns=Number(value);if(Number.isInteger(columns)&&columns>=1&&columns<=8)change({columns});}}}:{}),
  shape:{value:(r.cornerRadius??0)>0?"rounded":"square",options:["square","rounded"],set:value=>change({cornerRadius:value==="rounded"?6:0}),radius:number(r.cornerRadius??0,0,100,cornerRadius=>change({cornerRadius})),borderWidth:number(r.borderWidth??0,0,5,borderWidth=>change({borderWidth})),borderColour:{value:r.borderColor??"#263e46",set:borderColor=>change({borderColor})}},
  background:{value:s.backgroundColor,set:backgroundColor=>style({backgroundColor}),clear:()=>style({backgroundColor:"none"}),opacity:number(s.backgroundOpacity,0,100,backgroundOpacity=>style({backgroundOpacity}),"%",1)},
  textColour:{value:s.textColor,set:textColor=>style({textColor}),opacity:number(s.textOpacity,0,100,textOpacity=>style({textOpacity}),"%",1)},
  fontSize:number(s.fontSize,min,maximum,fontSize=>style({fontSize})),font:{value:s.fontFamily,options:fonts,set:fontFamily=>style({fontFamily})},
  spacing:{...number(s.letterSpacing,-.2,2,letterSpacing=>style({letterSpacing})),reset:()=>style({letterSpacing:0})},leading:number(s.lineSpacing,.9,3,lineSpacing=>style({lineSpacing}),"ratio",.05),horizontalScale:number(s.textWidth,kind==="body"?96:85,kind==="body"?104:115,textWidth=>style({textWidth}),"%",1),
  toggles:{bold:{value:s.bold,set:bold=>style({bold,fontWeight:bold?700:400})},italic:{value:s.italic,set:italic=>style({italic})},underline:{value:s.underline,set:underline=>style({underline})}}};
}

/** References the selected element and Workbench.update, including semantic
 * children and manually typed text-box parts. Never selects a parent implicitly. */
export function sandboxQuickTarget(d:SandboxDocument,e:SandboxElement|undefined,partId:string,photoTextId:string,change:(patch:Partial<SandboxElement>)=>void):QuickTarget|null{
 if(!e)return null;
 const owner=d.elements.find(v=>v.id===semanticOwner(e)),disabled=e.locked||!!owner?.locked;
 const shape:NonNullable<QuickTarget["shape"]>={value:e.shape?.mode??(e.style.radius>0?"rounded":"square"),options:e.image||e.kind==="exclusion"?["rectangle","rounded","circle"]:["square","rounded"],set:value=>{
  if(e.image||e.kind==="exclusion")change({shape:{...e.shape,mode:value as "rectangle"|"rounded"|"circle",contour:undefined}});
  else change({style:{...e.style,radius:value==="rounded"?pt(2):0}});
 },radius:number(mm(e.shape?.mode==="rounded"?(e.shape.radius??pt(2)):e.style.radius),0,36,value=>change({style:{...e.style,radius:pt(value)},...((e.image||e.kind==="exclusion")&&(!e.shape||["rectangle","rounded"].includes(e.shape.mode))?{shape:{...e.shape,mode:value?"rounded":"rectangle",radius:pt(value)}}:{})}),"mm",.25),borderWidth:number(e.style.borderWidth,0,5,borderWidth=>change({style:{...e.style,borderWidth}})),borderColour:{value:e.style.border,set:border=>change({style:{...e.style,border}})}};
 let target:QuickTarget={id:e.id,label:e.name,disabled,shape};
 // Unsupported existing modes are displayed faithfully, never coerced.
 if(e.article?.newsLink)delete target.shape;
 if(e.article&&!e.article.newsLink){const a=articleForProperties(e.article),options=[1,2,3,4,5,6,7,8].filter(n=>bodyColumnAvailable(a,e.bounds.width,n,d.pageMaster.gutter*72)).map(String);target.columns={value:String(a.columns),options,set:value=>{if(!disabled&&options.includes(value))change({article:syncArticleRegionControls(e.article!,{columns:Number(value)})});}};}

 if(e.image&&e.shape&&!["rectangle","rounded"].includes(e.shape.mode))delete shape.radius;
 if(e.article&&!e.article.newsLink)target.background={value:e.article.appearance?.backgroundColor??e.style.fill,set:backgroundColor=>change({style:{...e.style,fill:backgroundColor},article:{...e.article!,appearance:{...e.article!.appearance,backgroundColor}}})};
 else if(e.kind==="panel"||e.kind==="artwork"||e.kind==="rule")target.background={value:e.style.fill,set:fill=>change({style:{...e.style,fill}})};
 if(e.text){
  const text=e.text,n=text.news?normaliseTextBoxNews(e):null,caption=partId.endsWith(":caption"),id=caption?partId.slice(0,-8):partId,part=n?.parts.find(p=>p.id===id);
  const r=part?(caption?part.image?.captionRegion:part.region):text.region;
  if(r&&(!part?.image||caption)){
   const role=e.semantic?.role,kind:RegionKind=role==="insideArticle"?"body":role==="inlineSubheading"?"strap":role&&role!=="image"&&role!=="exclusion"?role as RegionKind:part?.kind==="fact"?"bulletin":caption?"caption":part?.kind as RegionKind??"body";
   const patch=(v:Partial<SemanticRegion>)=>{
    const region={...r,...v};
    if(e.semantic){change({style:{...e.style,borderWidth:region.borderWidth??e.style.borderWidth,border:region.borderColor??e.style.border,radius:region.cornerRadius??e.style.radius},text:{...text,region:{...region,x:0,y:0}}});}
    else if(part)change(updateTextBoxPart(e,part.id,{region},caption));else change({text:{...text,region}});
   };
   target={...regionQuickTarget(`${e.id}:${part?.id??role??"body"}${caption?":caption":""}`,part?`${e.name} / ${caption?"caption":part.kind}`:e.name,r,patch,kind,6,e.semantic||text.news?144:120),disabled:disabled||!!part?.locked,...(!part?{shape}:{}),scope:part?`${caption?"caption":part.kind} in text box`:e.semantic?`${kind} field`:"text box body"};
  }else if(part?.image){target={id:e.id+":"+part.id,label:`${e.name} / image`,disabled:disabled||!!part.locked};}
 }
 if(e.text&&!e.semantic&&!photoTextId&&(!e.text.news||partId==="body")){
  const options=[1,2,3,4,5,6,7,8].filter(n=>textBoxColumnAvailable(e,n)).map(String);
  target.columns={value:String(e.text.news?.columns??1),options,set:value=>{if(!disabled&&options.includes(value))change(updateTextBoxNews(enableTextBoxNews(e),{columns:Number(value)}));}};
 }
 // Photo lettering remains a separate selection, including nested text-box photos.
 const part=e.text?.news?normaliseTextBoxNews(e).parts.find(p=>p.id===partId&&p.image):undefined;
 const overlays=e.image?.textOverlays??part?.image?.textOverlays,overlay=photoTextId?overlays?.find(o=>o.id===photoTextId):undefined;
 if(overlay){const bounds=part?.region??e.bounds,r=resolvePhotoText(overlay,bounds),patch=(v:Partial<SemanticRegion>)=>{const next=updatePhotoText(overlays!,overlay.id,bounds,{region:{...r,...v}});if(e.image)change({image:{...e.image,textOverlays:next}});else if(part?.image)change(updateTextBoxPart(e,part.id,{image:{...part.image,textOverlays:next}}));};target={...regionQuickTarget(`${e.id}:photo-text:${overlay.id}`,"Text over image",r,patch,"headline",6),disabled:disabled||!!overlay.locked};}
 return target;
}
