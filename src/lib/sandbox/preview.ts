import { compileLayout } from "./compiler";
import { parseSandboxDocument, validateLayout } from "./validator";
import type { RuntimeLayout, SandboxDocument } from "./types";

/** Editing may temporarily invalidate one frame. Publishing still uses strict compileLayout. */
export function compileSandboxPreview(input:SandboxDocument):{runtime:RuntimeLayout|null;omittedIds:string[]} {
 const omitted=new Set<string>();
 let d:SandboxDocument;
 try{d=parseSandboxDocument(input);}catch{
  try{d=parseSandboxDocument({...input,elements:[]});}catch{return {runtime:null,omittedIds:[]};}
  const seen=new Set<string>();
  for(const e of input.elements){try{const parsed=parseSandboxDocument({...input,elements:[e]}).elements[0];if(seen.has(parsed.id))throw new Error("duplicate");seen.add(parsed.id);d.elements.push(parsed);}catch{if(typeof e?.id==="string")omitted.add(e.id);}}
 }
 for(let pass=0;pass<=input.elements.length;pass++){
  const report=validateLayout(d);
  // Geometry diagnostics remain visible, but do not hide otherwise renderable copy.
  const recoverable=report.issues.every(i=>i.severity!=="error"||["collision","page-bounds","text-photo","text-content-bounds","content-bounds","column-width","body-height","inset-bounds","owner-bounds","caption-bounds"].includes(i.code));
  if(report.valid||recoverable){
   const runtime=compileLayout(d,undefined,{allowLayoutErrors:recoverable});
   if(omitted.size){
    // A temporary collision must not renumber/recompose every unaffected
    // story while the user is moving one frame.
    const originals=input.elements.filter(e=>e.article&&!e.hidden).sort((a,b)=>a.article!.readingOrder-b.article!.readingOrder||a.bounds.y-b.bounds.y||a.bounds.x-b.bounds.x||a.id.localeCompare(b.id));
    const numbers=new Map(originals.map((e,i)=>[e.id,i+1]));
    runtime.slots=runtime.slots.map(slot=>({...slot,storyNumber:numbers.get(slot.id)??slot.storyNumber,
     ...(slot.article.parentArticleId?{insetParentStoryNumber:numbers.get(slot.article.parentArticleId)}:{})}));
   }
   return {runtime,omittedIds:[...omitted]};
  }
  const blocked=new Set(report.issues.filter(i=>i.severity==="error"&&i.elementId).map(i=>i.elementId!));
  if(report.issues.some(i=>i.severity==="error"&&!i.elementId))return {runtime:null,omittedIds:[...omitted]};
  let changed=true;
  while(changed){changed=false;for(const e of d.elements){const owner=e.article?e.article.parentArticleId:e.image?.ownerArticleId??e.ownerArticleId;if(owner&&blocked.has(owner)&&!blocked.has(e.id)){blocked.add(e.id);changed=true;}}}
  if(!blocked.size)return {runtime:null,omittedIds:[...omitted]};
  for(const id of blocked)omitted.add(id);
  d={...d,elements:d.elements.filter(e=>!blocked.has(e.id))};
 }
 return {runtime:null,omittedIds:[...omitted]};
}
