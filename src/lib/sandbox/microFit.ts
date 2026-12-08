import {fitLayoutGaps} from "./fitGaps";
import {fillFrameGaps} from "./fillFrameGaps";
import {composeSandboxText} from "./textBox";
import {compileLayout} from "./compiler";
import {composeCachedBoundArticle,relativeSandboxSlot} from "./pageComposition";
import {linkedElementIds} from "./commands";
import {validateLayout} from "./validator";
import type {SandboxDocument} from "./types";
import type {SandboxSample,SandboxSampleCache} from "./sample";
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const problems=(v:SandboxSample)=>new Set([...(v.regionIssues??[]).map(i=>`${i.kind}:${i.region}:${i.other??""}`),...v.quality.flags.filter(f=>f!=="BODY_UNDERFILLED"),...(v.overset?["OVERSET"]:[])]);
/** Settle coupled row/column guides and then consume their remaining slack.
 * Alignment can expose another small strip, so finish within one bounded
 * geometry transaction before asking any compositor to reflow its content. */
export function fitPageFrames(input:SandboxDocument){
 let document=input;const groups:string[][]=[];
 for(let pass=0;pass<3;pass++){
  const before=document,micro=fitLayoutGaps(document,{includeText:true}),fill=fillFrameGaps(micro.document),aligned=fitLayoutGaps(fill.document,{includeText:true});
  document=aligned.document;groups.push(...(micro.groups??[]),...fill.groups,...(aligned.groups??[]));
  if(equal(before.elements,document.elements))break;
 }
 const changed=!equal(input.elements,document.elements);return {document:changed?document:input,changed,groups,blocked:!validateLayout(input).valid};
}
/** Page Fit expands only available frame space and keeps authored typography.
 * It never reduces type to rescue a correction. Roll back its guide group
 * if the unchanged native compositor reports a new content/geometry problem. */
export async function fitArticleGeometry(input:SandboxDocument){
 const fit=fitPageFrames(input);if(!fit.changed)return {document:input,actions:[] as string[],issues:fit.blocked?validateLayout(input).issues.filter(i=>i.severity==="error").map(i=>i.message):[]};
 let document=fit.document;const rejected=new Set<string>(),cache:SandboxSampleCache=new Map(),before=compileLayout(input),after=compileLayout(document),old=new Map(before.slots.map(s=>[s.id,s]));
 for(const slot of after.slots){const binding=input.editorial?.assignments[slot.id],prior=old.get(slot.id)!;
  if(!binding||equal(relativeSandboxSlot(prior),relativeSandboxSlot(slot)))continue;
  await new Promise(resolve=>setTimeout(resolve,0));
  try{const original=composeCachedBoundArticle(prior,binding,cache),candidate=composeCachedBoundArticle(slot,binding,cache),known=problems(original);if([...problems(candidate)].some(p=>!known.has(p))||candidate.layout.metrics.hiddenLines>original.layout.metrics.hiddenLines)rejected.add(slot.id);}
  catch{rejected.add(slot.id);}
 }
 for(const e of document.elements)if(e.text&&!e.hidden){const prior=input.elements.find(p=>p.id===e.id)!;if(equal(prior.bounds,e.bounds))continue;await new Promise(resolve=>setTimeout(resolve,0));try{const a=composeSandboxText(prior),b=composeSandboxText(e);if(b.overflow&&!a.overflow||b.issues.some(issue=>!a.issues.includes(issue)))rejected.add(e.id);}catch{rejected.add(e.id);}}
 if(rejected.size){let grew=true;while(grew){grew=false;for(const group of fit.groups??[])if(group.some(id=>rejected.has(id)))for(const id of group)if(!rejected.has(id)){rejected.add(id);grew=true;}
   for(const e of input.elements)if(rejected.has(e.id)&&e.article?.parentArticleId){const id=e.article.parentArticleId;if(!rejected.has(id)&&!equal(input.elements.find(p=>p.id===id)?.bounds,document.elements.find(p=>p.id===id)?.bounds)){rejected.add(id);grew=true;}}
  }
  const restore=linkedElementIds(input,[...rejected]);document={...document,elements:document.elements.map(e=>restore.has(e.id)?input.elements.find(p=>p.id===e.id)!:e)};
  if(!validateLayout(document).valid)document=input;
 }
 const count=document.elements.filter(e=>(e.article||e.text)&&!equal(e.bounds,input.elements.find(p=>p.id===e.id)!.bounds)).length;
 return {document:count?document:input,actions:count?[`Fitted ${count} article/text frames into unused space, retaining the page gutter.`]:[],issues:rejected.size?["Some edge corrections were left unchanged to keep their article content safely fitted."]:[]};
}
