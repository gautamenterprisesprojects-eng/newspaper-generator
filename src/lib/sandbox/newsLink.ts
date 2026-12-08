import type {ArticleBoxModel} from "@/types/editor";
import type {SandboxDocument,SandboxElement,SandboxArticle,RuntimeSlot} from "./types";
import {createElement} from "./model";
import {createRegion,type ArticleRegions} from "./regions";

export const isNewsLink=(e:SandboxElement|undefined)=>e?.article?.newsLink?.role==="NEWS_LINK_GROUP";
export const newsOwner=(e:SandboxElement)=>e.image?.ownerArticleId||e.ownerArticleId||undefined;
export const newsLinkChildren=(d:SandboxDocument,id:string)=>d.elements.filter(e=>e.semantic&&!e.hidden&&newsOwner(e)===id);
export function unionNewsBounds(elements:SandboxElement[],fallback:ArticleBoxModel):ArticleBoxModel {
 if(!elements.length)return {...fallback};const x=Math.min(...elements.map(e=>e.bounds.x)),y=Math.min(...elements.map(e=>e.bounds.y));
 return {x,y,width:Math.max(1,...elements.map(e=>e.bounds.x+e.bounds.width-x)),height:Math.max(1,...elements.map(e=>e.bounds.y+e.bounds.height-y))};
}
export function createNewsLink(bounds:ArticleBoxModel):SandboxElement {
 const e=createElement("article",bounds);e.name="Link Khabar";e.zIndex=-2;e.style={...e.style,borderWidth:0};
 e.article={...e.article!,newsLink:{version:1,role:"NEWS_LINK_GROUP"},border:false,columns:1,padding:0,endSpace:0,headline:false,subheadline:false,byline:false,caption:false,imagePreference:"optional"};return e;
}
export function containsNewsChild(parent:SandboxElement,child:SandboxElement){
 if(!isNewsLink(parent)||parent.hidden||!child.semantic||parent.id===child.id||child.hidden)return false;
 const p=parent.bounds,c=child.bounds,x=c.x+c.width/2,y=c.y+c.height/2;
 return x>p.x+.001&&x<p.x+p.width-.001&&y>p.y+.001&&y<p.y+p.height-.001;
}
const area=(e:SandboxElement)=>e.bounds.width*e.bounds.height;
function own(e:SandboxElement,id:string|undefined):SandboxElement{return e.image?{...e,ownerArticleId:undefined,image:{...e.image,ownerArticleId:id??""}}:{...e,ownerArticleId:id};}
/** Only committed additions/geometry changes run this. Existing explicit owners
 * are stable, and a normal Article Frame always wins automatic adoption. */
export function reconcileNewsLinks(d:SandboxDocument,changed?:ReadonlySet<string>):SandboxDocument {
 const byId=new Map(d.elements.map(e=>[e.id,e])),groups=d.elements.filter(e=>isNewsLink(e)&&!e.hidden);let dirty=false;
 const elements=d.elements.map(e=>{
  if(!e.semantic||e.locked||e.hidden)return e;const current=newsOwner(e),parent=current?byId.get(current):undefined;
  if(parent?.article&&!parent.hidden)return e;
  if(changed&&!changed.has(e.id)&&!groups.some(g=>changed.has(g.id)&&containsNewsChild(g,e)))return e;
  // Do not steal boxes that fit a native Article Frame even before its normal
  // reconciliation runs (for example, a newly inserted image).
  if(d.elements.some(p=>p.article&&!isNewsLink(p)&&!p.hidden&&p.id!==e.id&&p.bounds.x<=e.bounds.x&&p.bounds.y<=e.bounds.y&&p.bounds.x+p.bounds.width>=e.bounds.x+e.bounds.width&&p.bounds.y+p.bounds.height>=e.bounds.y+e.bounds.height))return e;
  const candidates=groups.filter(g=>!g.locked&&containsNewsChild(g,e)).sort((a,b)=>area(a)-area(b)||a.id.localeCompare(b.id));
  if(!candidates.length||candidates[1]&&Math.abs(area(candidates[0])-area(candidates[1]))<.01)return e;
  dirty=true;return own(e,candidates[0].id);
 });return dirty?{...d,elements}:d;
}
export function linkContainedNews(d:SandboxDocument,id:string,includeNative=false):SandboxDocument {
 const group=d.elements.find(e=>e.id===id);if(!isNewsLink(group)||group!.locked)return d;let dirty=false;
 const elements=d.elements.map(e=>{if(e.locked||!containsNewsChild(group!,e))return e;const current=newsOwner(e),parent=d.elements.find(p=>p.id===current);
  if(current===id||parent?.locked||parent?.article&&(!includeNative||isNewsLink(parent)))return e;
  dirty=true;return own(e,id);
 });return dirty?{...d,elements}:d;
}
export function unlinkNews(d:SandboxDocument,ids:ReadonlySet<string>,groupId?:string):SandboxDocument {
 let dirty=false;const elements=d.elements.map(e=>{const owner=newsOwner(e),parent=d.elements.find(p=>p.id===owner);if(!ids.has(e.id)||e.locked||parent?.locked||!isNewsLink(parent)||groupId&&owner!==groupId)return e;dirty=true;return own(e,undefined);});return dirty?{...d,elements}:d;
}
export function clearNewsLink(d:SandboxDocument,id:string){return unlinkNews(d,new Set(d.elements.filter(e=>e.semantic&&newsOwner(e)===id).map(e=>e.id)),id);}
export function removeNewsLinks(d:SandboxDocument,ids:ReadonlySet<string>){
 const removable=new Set([...ids].filter(id=>{const e=d.elements.find(e=>e.id===id);return !isNewsLink(e)||!e?.locked&&!d.elements.some(c=>newsOwner(c)===id&&c.locked);}));
 let next=d;for(const id of removable)if(isNewsLink(d.elements.find(e=>e.id===id)))next=clearNewsLink(next,id);
 return {...next,elements:next.elements.filter(e=>!removable.has(e.id))};
}
/** Compiler-only projection. The boundary is an editor guide; content geometry
 * comes from the linked children, so moving the boundary never moves text. */
export function newsLinkRuntimeElement(d:SandboxDocument,e:SandboxElement):SandboxElement {
 if(!isNewsLink(e))return e;const children=newsLinkChildren(d,e.id),bounds=unionNewsBounds(children,e.bounds),roles=new Set<string>(children.map(c=>c.semantic!.role));
 const article:SandboxArticle={...e.article!,border:false,headline:roles.has("headline"),subheadline:roles.has("subheadline"),byline:roles.has("byline"),caption:roles.has("caption"),imagePreference:roles.has("image")?e.article!.imagePreference:"none"};
 const regions:ArticleRegions["regions"]={...article.regions?.regions};
 for(const key of ["headline","subheadline","byline","body","caption","kicker","strap","photoCredit","source"] as const){if(!roles.has(key))regions[key]={...createRegion({x:0,y:0,width:bounds.width,height:1}),visible:false,xMode:"MANUAL",yMode:"MANUAL",widthMode:"MANUAL",heightMode:"MANUAL"};}
 article.regions={version:1,referenceWidth:bounds.width,autoStack:false,pushBody:false,semanticIndependent:true,...(roles.has("byline")?{bylineExplicit:true}:{}),regions};return {...e,bounds,article};
}
export function validateNewsLink(e:SandboxElement){const n=e.article?.newsLink;if(n!==undefined&&(!n||n.version!==1||n.role!=="NEWS_LINK_GROUP"||n.moveTogether!==undefined&&typeof n.moveTogether!=="boolean"||Object.keys(n).some(k=>!["version","role","moveTogether"].includes(k))))throw Error(`${e.name}: invalid news link metadata.`);}

/** Editor-only boundary/movement state never invalidates copy fitting or an
 * authoritative Wizard snapshot. Every printed field remains in the key. */
export function newsLinkPrintSlot(slot:RuntimeSlot):RuntimeSlot {
 if(!slot.article.newsLink)return slot;
 const article={...slot.article,newsLink:{version:1 as const,role:"NEWS_LINK_GROUP" as const}},s=slot.settings.sandbox;
 return {...slot,article,settings:{...slot.settings,sandbox:{...s,newsLinkBounds:undefined,...(s.semanticFrame?{semanticFrame:{...s.semanticFrame,article:{...s.semanticFrame.article,newsLink:article.newsLink}}}:{})}}};
}
