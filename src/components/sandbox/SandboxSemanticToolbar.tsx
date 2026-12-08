"use client";
import {useRef} from "react";
import SandboxFloatingToolbar,{type ToolbarAnchor} from "./SandboxFloatingToolbar";
import SandboxRegionToolbar from "./SandboxRegionToolbar";
import type {SandboxElement} from "@/lib/sandbox/types";
import type {ArticleRegions,RegionKind,SemanticRegion} from "@/lib/sandbox/regions";

/** Semantic palette text shares the native region toolbar and print styles. */
export default function SandboxSemanticToolbar({element,change,onClose,anchor,onEdit}:{element:SandboxElement;change:(patch:Partial<SandboxElement>)=>void;onClose:()=>void;anchor:()=>ToolbarAnchor|null;onEdit?:()=>void}){
 const initial=useRef(element);
 if(!element.semantic||!element.text)return null;
 const role=element.semantic.role,kind:RegionKind=role==="insideArticle"?"body":role==="inlineSubheading"?"strap":role as RegionKind;
 const r:SemanticRegion={...element.text.region,...element.bounds,borderWidth:element.style.borderWidth,borderColor:element.style.border,cornerRadius:element.style.radius};
 const model:ArticleRegions={version:1,referenceWidth:r.width,autoStack:false,pushBody:false,semanticIndependent:true,regions:{[kind]:r}};
 const update=(patch:Partial<SemanticRegion>)=>{
  const next={...r,...patch,style:{...r.style,...patch.style}};
  change({style:{...element.style,borderWidth:next.borderWidth??element.style.borderWidth,border:next.borderColor??element.style.border,radius:next.cornerRadius??element.style.radius},bounds:{x:next.x,y:next.y,width:next.width,height:next.height},text:{...element.text!,region:{...next,x:0,y:0,xMode:"MANUAL",yMode:"MANUAL",widthMode:"MANUAL",heightMode:"MANUAL"}}});
 };
 return <SandboxFloatingToolbar placement={kind==="caption"?"below":"auto"} anchor={anchor} label={`${role} formatting`}>
  <SandboxRegionToolbar kind={kind} region={r} model={model} change={update}
   changeModel={next=>{const region=next.regions[kind];if(region)update(region);}}
   reset={part=>{const old=initial.current;if(!old.text)return;update(part==="position"?{x:old.bounds.x,y:old.bounds.y}:part==="size"?{width:old.bounds.width,height:old.bounds.height}:part==="typography"?{style:old.text.region.style}:{...old.text.region,...old.bounds});}}
   edit={()=>onEdit?.()}
   close={onClose}/>
 </SandboxFloatingToolbar>;
}
