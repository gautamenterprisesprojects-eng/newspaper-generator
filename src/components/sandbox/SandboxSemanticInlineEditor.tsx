"use client";
import {useRef} from "react";
import SandboxInlineEditor,{type InlineTextAction} from "./SandboxInlineEditor";
import {printRegionStyle} from "@/lib/sandbox/regionComposition";
import {semanticText} from "@/lib/sandbox/semanticText";
import {semanticOwner} from "@/lib/sandbox/semanticChildren";
import {articleTextLines} from "@/lib/editor/composedText";
import {articleInlinePreview,endArticleInlinePreview} from "@/lib/sandbox/inlineComposition";
import {composeSandboxText} from "@/lib/sandbox/textBox";
import {composeInlineWorker,afterInlinePaint} from "@/lib/editor/inlineWorker";
import {paintInlinePreview,hideInlineInk} from "@/lib/editor/inlinePreview";
import type {SandboxSample} from "@/lib/sandbox/sample";
import type {SandboxDocument,SandboxElement} from "@/lib/sandbox/types";
export default function SandboxSemanticInlineEditor({document,element,item,zoom,change,exit,click,initialAction}:{document:SandboxDocument;element:SandboxElement;item?:SandboxSample;zoom:number;click?:{x:number;y:number;pointerId?:number};initialAction?:InlineTextAction;change:(patch:Partial<SandboxElement>)=>void;exit:()=>void}){
 const ownerToken=useRef(Symbol("semantic-inline")),r=element.text!.region,s=r.style,text=semanticText(document,element),owner=semanticOwner(element),language=owner?document.editorial?.assignments[owner]?.language:undefined,kind=element.semantic!.role==="inlineSubheading"?`inlineSubheading:${element.id}`:element.semantic!.role;
 const patch=(copy:string)=>({semantic:{...element.semantic!,override:copy},text:{...element.text!,copy}});
 const local=!item?composeSandboxText(element):null,base=item??local!;
 const lines=articleTextLines(base.layout,item?kind:"headline");
 return <SandboxInlineEditor text={text} zoom={zoom} origin={item?item.story:element.bounds} click={click??{x:-1,y:-1}} initialAction={initialAction} language={language} parts={[{id:"source",start:0,end:text.length,x:0,y:0,width:element.bounds.width,height:element.bounds.height,lines,body:kind==="body"}]} textStyle={printRegionStyle(s)} onExit={exit}
 beginPreview={()=>hideInlineInk(base.story.id,{owner:ownerToken.current,base:base.layout,story:base.story,layout:base.layout},item?kind:"headline")} reflow={async (copy,isCurrent)=>{const next={...element,...patch(copy)};if(item)return articleInlinePreview({...document,elements:document.elements.map(e=>e.id===element.id?next:e)},item,kind,copy,ownerToken.current,isCurrent);let result:ReturnType<typeof composeSandboxText>;try{result=await composeInlineWorker({kind:"inline-text",element:next});}catch(error){if((error as Error).name==="AbortError")throw error;await afterInlinePaint();result=composeSandboxText(next);}if(isCurrent())paintInlinePreview(base.story.id,{owner:ownerToken.current,base:base.layout,story:result.story,layout:result.layout});return [{id:"source",start:0,end:copy.length,x:0,y:0,width:element.bounds.width,height:element.bounds.height,lines:result.layout.headline.lineBoxes}];}}
 endPreview={committed=>endArticleInlinePreview(base.story.id,ownerToken.current,committed)} onCommit={copy=>change(patch(copy))}/>;
}
