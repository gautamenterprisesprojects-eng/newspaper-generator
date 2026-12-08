import {imageShapeBounds} from "./shapeGeometry";
import {analyseForeground} from "./foregroundContour";
import {sandboxPhotoSource} from "./liveNews";
import type {SandboxDocument} from "./types";
/** Prepare once when a story/photo/rule is committed. Composition remains pure. */
export async function prepareShapeContours(document:SandboxDocument,options:{autoAlpha?:boolean}={}):Promise<SandboxDocument>{
 if(typeof window==="undefined")return document;
 let changed=false;
 const elements=await Promise.all(document.elements.map(async e=>{
  if(e.hidden||!e.image||e.shape?.mode!=="object"&&(options.autoAlpha===false||e.image.wrap!=="newspaper"))return e;
  const b=document.editorial?.assignments[e.image.ownerArticleId],source=b?.imageOverride?.dataUrl||(b?b.source.localized?.[b.language]?.imageUrl:undefined)||b?.source.imageUrl;
  if(!source){if(!e.shape?.contour)return e;changed=true;return{...e,shape:{...e.shape,mode:e.shape?.mode??"rectangle",contour:undefined}};}
  const bounds=imageShapeBounds(e.bounds,e.shape),contour=await analyseForeground(sandboxPhotoSource(source),bounds.width/bounds.height,e.shape?.whiteTolerance??20,e.shape?.mode!=="object");
  if(contour===e.shape?.contour||JSON.stringify(contour)===JSON.stringify(e.shape?.contour))return e;
  changed=true;return{...e,shape:{...e.shape,mode:e.shape?.mode??"rectangle",contour}};
 }));return changed?{...document,elements}:document;
}
/** Merge asynchronous derived masks only; unrelated edits made during image
 * decoding must never be replaced by an older document snapshot. */
export function mergePreparedContours(current:SandboxDocument,prepared:SandboxDocument):SandboxDocument{
 let changed=false;const elements=current.elements.map(e=>{
  const candidate=prepared.elements.find(p=>p.id===e.id);if(!e.image||!candidate?.image||(e.shape?.mode??"rectangle")!==candidate.shape?.mode||e.bounds.width!==candidate.bounds.width||e.bounds.height!==candidate.bounds.height||e.shape?.whiteTolerance!==candidate.shape?.whiteTolerance)return e;
  const before=current.editorial?.assignments[e.image.ownerArticleId],after=prepared.editorial?.assignments[candidate.image.ownerArticleId];
  if((before?.imageOverride?.dataUrl||(before?before.source.localized?.[before.language]?.imageUrl:undefined)||before?.source.imageUrl)!==(after?.imageOverride?.dataUrl||(after?after.source.localized?.[after.language]?.imageUrl:undefined)||after?.source.imageUrl)||e.shape?.contour===candidate.shape?.contour)return e;
  changed=true;return{...e,shape:{...e.shape,mode:e.shape?.mode??"rectangle",contour:candidate.shape?.contour}};
 });return changed?{...current,elements}:current;
}

/** Prepare assigned Wizard shapes once, after story selection and before the
 * synchronous native import. Reusable layout masks never refer to sample news. */
export async function prepareWizardContours(document:SandboxDocument,stories:import("@/lib/newswire").NewswireStory[],mode:import("@/lib/newswire").PageLanguageMode){
 const {compileLayout}=await import("./compiler"),{getSlotLanguage}=await import("@/lib/newswire");
 const runtime=compileLayout(document);
 if(!document.elements.some(e=>e.image&&e.shape?.mode==="object"))return runtime;
 const {ensurePageSession}=await import("./pageState");let page=ensurePageSession(document,"wizard-preparation");
 page={...page,editorial:{...page.editorial!,assignments:Object.fromEntries(runtime.slots.map((slot,i)=>[slot.id,{canonicalStoryId:stories[i].id,source:stories[i],language:getSlotLanguage(mode,i),variant:"auto" as const}]))}};
 return compileLayout(await prepareShapeContours(page,{autoAlpha:false}));
}
