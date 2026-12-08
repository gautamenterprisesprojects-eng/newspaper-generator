import {composeInlineWorker,afterInlinePaint} from "@/lib/editor/inlineWorker";
import {compileSandboxPreview} from "./preview";
import {composeBoundArticle} from "./pageComposition";
import type {SandboxDocument} from "./types";
import type {SandboxSample} from "./sample";
import {articleTextLines} from "@/lib/editor/composedText";
import {paintInlinePreview,finishInlinePreview,clearInlinePreview} from "@/lib/editor/inlinePreview";
import type {InlinePart} from "@/components/editor/ComposedInlineEditor";

/** Editor-only preview of one existing article; uses the same compiler and
 * composer as the committed document, without updating page state per key. */
const sessions=new Map<symbol,{slot:import("./types").RuntimeSlot;revision:number}>();
export async function articleInlinePreview(document:SandboxDocument,base:SandboxSample,kind:string,copy:string,owner:symbol,isCurrent=()=>true):Promise<InlinePart[]>{
 const previous=sessions.get(owner),slot=previous?.slot??compileSandboxPreview(document).runtime?.slots.find(s=>s.id===base.story.id),binding=document.editorial?.assignments[base.story.id];
 if(!slot||!binding)throw Error("The selected article is no longer available.");
 const session={slot,revision:(previous?.revision??0)+1};sessions.set(owner,session);
 const activeSlot={...slot,settings:{...slot.settings,sandbox:{...slot.settings.sandbox,semanticFrame:slot.settings.sandbox.semanticFrame?{...slot.settings.sandbox.semanticFrame,children:slot.settings.sandbox.semanticFrame.children.map(c=>(kind.startsWith("inlineSubheading:")?c.id===kind.slice(17):c.role===kind)?{...c,override:copy}:c)}:undefined}}};
 let item:SandboxSample;
 try{item=await composeInlineWorker({kind:"inline-sandbox",slot:activeSlot,binding});}catch(error){if((error as Error).name==="AbortError")throw error;await afterInlinePaint();if(sessions.get(owner)!==session||!isCurrent())throw new DOMException("Superseded preview.","AbortError");item=composeBoundArticle(activeSlot,binding);}
 if(sessions.get(owner)===session&&isCurrent())paintInlinePreview(base.story.id,{owner,base:base.layout,story:item.story,layout:item.layout});
 return [{id:"source",start:0,end:copy.length,x:0,y:0,width:item.story.width,height:item.story.height,lines:articleTextLines(item.layout,kind),body:kind==="body"}];
}
export function endArticleInlinePreview(id:string,owner:symbol,committed:boolean){sessions.delete(owner);if(committed)finishInlinePreview(id,owner);else clearInlinePreview(id,owner);}
