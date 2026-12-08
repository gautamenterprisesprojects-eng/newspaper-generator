import {isGeneratedFrame,frameSizeChanged,scaleGeneratedBounds,resizeGeneratedElement} from "./generatedResize";
import {isNewsLink} from "./newsLink";
import type { ArticleBoxModel } from "@/types/editor";
import { contains, contentBounds, geometry, newId, overlaps, pt, resolveAuto } from "./model";
import type { SandboxDocument, SandboxElement } from "./types";

/** Guard only the frame being edited; never repack its neighbours or resize its contents. */
export function constrainElementBounds(doc:SandboxDocument,e:SandboxElement,input:ArticleBoxModel):ArticleBoxModel {
 const owner=e.semantic?undefined:e.article?.parentArticleId??(e.article?undefined:e.image?.ownerArticleId??e.ownerArticleId);
 const area=doc.elements.find(p=>p.id===owner&&p.article)?.bounds??(e.article||e.text?contentBounds(doc):{x:0,y:0,width:doc.pageMaster.width*72,height:doc.pageMaster.height*72});
 const number=(v:number,fallback:number)=>Number.isFinite(v)?v:fallback;
 const padding=e.article?resolveAuto(e.article.padding,pt(1.5)):0;
 let minWidth=isNewsLink(e)?pt(1):e.article?pt(15)+padding*2:pt(1),minHeight=isNewsLink(e)?pt(1):e.article?pt(20)+padding*2:pt(.3);
 if(e.article&&!isNewsLink(e))for(const child of doc.elements){if((child.article?.parentArticleId??child.image?.ownerArticleId??child.ownerArticleId)===e.id&&!child.hidden&&(!isGeneratedFrame(doc,e)||child.locked||child.sizeLocked)){minWidth=Math.max(minWidth,child.bounds.x+child.bounds.width-e.bounds.x);minHeight=Math.max(minHeight,child.bounds.y+child.bounds.height-e.bounds.y+(child.image?.caption?pt(5):0));}}
 const caption=e.image?.caption?pt(5):0,usableHeight=Math.max(pt(.3),area.height-caption);
 const width=Math.min(area.width,Math.max(Math.min(minWidth,area.width),number(e.sizeLocked?e.bounds.width:input.width,e.bounds.width)));
 const height=Math.min(usableHeight,Math.max(Math.min(minHeight,usableHeight),number(e.sizeLocked?e.bounds.height:input.height,e.bounds.height)));
 return {x:Math.max(area.x,Math.min(number(input.x,e.bounds.x),area.x+area.width-width)),y:Math.max(area.y,Math.min(number(input.y,e.bounds.y),area.y+usableHeight-height)),width,height};
}

export function linkedElementIds(doc:SandboxDocument,selected:string[],includeGroups=false){
 const ids=new Set(selected);let changed=true;
 while(changed){changed=false;const groups=new Set(includeGroups?doc.elements.filter(e=>ids.has(e.id)&&e.groupId).map(e=>e.groupId):[]);
 for(const e of doc.elements){const owner=e.article?e.article.parentArticleId:e.image?.ownerArticleId??e.ownerArticleId;if((owner&&ids.has(owner)||e.groupId&&groups.has(e.groupId))&&!ids.has(e.id)){ids.add(e.id);changed=true;}}}
 return ids;
}
/** Batch alignment preserves attached image and independent inset ownership. */
export function applyElementBounds(doc:SandboxDocument,changes:Map<string,ArticleBoxModel>):SandboxDocument {
 const descendants=new Map([...changes.keys()].map(id=>{const e=doc.elements.find(e=>e.id===id);return [id,isNewsLink(e)&&!e?.article?.newsLink?.moveTogether?new Set([id]):linkedElementIds(doc,[id])] as const;}));
 return {...doc,elements:doc.elements.map(e=>{
  if(e.locked)return e;
  const own=changes.get(e.id);if(own){const bounds=geometry(own);return isGeneratedFrame(doc,e)&&frameSizeChanged(e.bounds,bounds)?resizeGeneratedElement(e,bounds):{...e,bounds};}
  for(const [id,ids]of descendants)if(ids.has(e.id)){
   const before=doc.elements.find(x=>x.id===id)!,after=geometry(changes.get(id)!);
   if(isGeneratedFrame(doc,before)&&frameSizeChanged(before.bounds,after)&&!e.sizeLocked)return resizeGeneratedElement(e,scaleGeneratedBounds(e.bounds,before.bounds,after));
   return {...e,bounds:{...e.bounds,x:e.bounds.x+after.x-before.bounds.x,y:e.bounds.y+after.y-before.bounds.y}};
  }
  return e;
 })};
}
export function mergeArticles(doc:SandboxDocument,selected:string[]):SandboxDocument {
 const frames=doc.elements.filter(e=>selected.includes(e.id));
 if(frames.length<2||frames.some(e=>!e.article||e.locked||e.article.parentArticleId))throw new Error("Select at least two unlocked independent articles.");
 if(doc.elements.some(e=>{const owner=e.image?.ownerArticleId??e.ownerArticleId??e.article?.parentArticleId;return owner&&selected.includes(owner);}))throw new Error("Remove or detach photos and insets before merging articles.");
 const bounds={x:Math.min(...frames.map(e=>e.bounds.x)),y:Math.min(...frames.map(e=>e.bounds.y)),width:0,height:0};
 bounds.width=Math.max(...frames.map(e=>e.bounds.x+e.bounds.width))-bounds.x;bounds.height=Math.max(...frames.map(e=>e.bounds.y+e.bounds.height))-bounds.y;
 if(doc.elements.some(e=>e.article&&!e.hidden&&!selected.includes(e.id)&&overlaps(bounds,e.bounds)))throw new Error("The merged frame would cover another article.");
 const gap=doc.pageMaster.gutter*72+pt(1),connected=new Set([frames[0].id]);let changed=true;
 while(changed){changed=false;for(const a of frames)if(connected.has(a.id))for(const b of frames)if(!connected.has(b.id)&&overlaps({x:a.bounds.x-gap,y:a.bounds.y-gap,width:a.bounds.width+2*gap,height:a.bounds.height+2*gap},b.bounds)){connected.add(b.id);changed=true;}}
 if(connected.size!==frames.length)throw new Error("Choose adjacent article frames to merge.");
 const merged={...structuredClone(frames[0]),id:newId(),name:"Merged article",bounds};
 return {...doc,elements:[...doc.elements.filter(e=>!selected.includes(e.id)),merged]};
}
