import {followLinkedLabels} from "./linkedLabels";
import {isNewsLink,reconcileNewsLinks} from "./newsLink";
import type { ArticleBoxModel } from "@/types/editor";
import type { SandboxDocument, SandboxElement, SandboxArticle } from "./types";
import type { SemanticRegion, ArticleRegions, RegionKind } from "./regions";
import { createElement, contains } from "./model";
import { storyContent, type LibraryStory } from "./newsLibrary";
import type {SandboxShape} from "./shapeGeometry";

export const semanticRoles = ["insideArticle", "headline", "subheadline", "byline", "caption", "body", "exclusion", "image", "kicker", "strap", "photoCredit", "source", "bulletin", "inlineSubheading"] as const;
export type SemanticRole = typeof semanticRoles[number];
export type SemanticChild = {version:1;role:SemanticRole;sourceIndex?:number;override?:string};
export type SemanticChildSpec = {id:string;role:SemanticRole;sourceIndex?:number;bounds:ArticleBoxModel;region?:SemanticRegion;shape?:SandboxShape;override?:string;style:SandboxElement["style"]};
export type SemanticFrameSpec = {version:1;article:SandboxArticle;children:SemanticChildSpec[]};
export const semanticName:Record<SemanticRole,string>={insideArticle:"Inside Article",headline:"Headline Box",subheadline:"Subheading Box",byline:"Byline Box",caption:"Image Caption Box",body:"Text Box",exclusion:"Text Exclusion Area",image:"Image Box",kicker:"Kicker Box",strap:"Secondary Heading Box",photoCredit:"Photo Credit Box",source:"Source Box",bulletin:"Bulletin Box",inlineSubheading:"Inline Subheading Box"};
export const semanticOwner=(e:SandboxElement)=>e.image?.ownerArticleId||e.ownerArticleId||undefined;
export function createSemanticChild(role:SemanticRole,bounds:ArticleBoxModel):SandboxElement {
 const e=createElement(role==="image"?"image":role==="exclusion"?"exclusion":"text",bounds);
 e.name=semanticName[role];e.semantic={version:1,role};
 if(role==="image")e.image={ownerArticleId:"",purpose:"story",wrap:"newspaper",clearance:{top:"auto",right:"auto",bottom:"auto",left:"auto"},caption:false,captionGap:"auto"};
 if(e.text){e.text.copy="";e.text.region={...e.text.region,padding:0,xMode:"MANUAL",yMode:"MANUAL",widthMode:"MANUAL",heightMode:"MANUAL",autoFit:role!=="body",sentenceFit:true,columns:1};
  e.text.region.style={...e.text.region.style,fontSize:role==="headline"?28:role==="subheadline"?16:role==="caption"||role==="byline"?9:11,bold:role==="headline"||role==="byline",fontWeight:role==="headline"||role==="byline"?700:400};}
 return e;
}
/** Border contact alone never adopts. Complete containment and a strict centre
 * test keep neighbouring/nested ambiguous frames from capturing a child. */
export function eligibleSemanticParent(parent:SandboxElement,child:SandboxElement){
 const p=parent.bounds,c=child.bounds,x=c.x+c.width/2,y=c.y+c.height/2;
 return !!parent.article&&!parent.hidden&&parent.id!==child.id&&x>p.x&&x<p.x+p.width&&y>p.y&&y<p.y+p.height&&contains(p,c,.25);
}
/** Called only for authored geometry commits, never during a drag or on load.
 * An ambiguous move keeps its existing link; explicit detach remains possible. */
export function reconcileSemanticParents(document:SandboxDocument,changed?:ReadonlySet<string>):SandboxDocument {
 const parents=document.elements.filter(e=>e.article&&!isNewsLink(e)&&!e.hidden);
 let dirty=false;
 const elements=document.elements.map(e=>{
  if(!e.semantic||e.locked||e.hidden||changed&&!changed.has(e.id)&&!parents.some(p=>changed.has(p.id)&&eligibleSemanticParent(p,e)))return e;
  const candidates=parents.filter(p=>eligibleSemanticParent(p,e)),current=semanticOwner(e);
  if(current&&document.elements.some(p=>p.id===current&&p.article&&!p.hidden)&&document.elements.some(isNewsLink))return e;
  if(candidates.length!==1)return e;
  const owner=candidates[0].id;if(owner===current)return e;dirty=true;
  return e.image?{...e,ownerArticleId:undefined,image:{...e.image,ownerArticleId:owner}}:{...e,ownerArticleId:owner};
 });
 return reconcileNewsLinks(dirty?{...document,elements}:document,changed);
}
/** Reusable templates carry geometry/roles only. Editorial overrides remain in
 * page drafts; callers can explicitly retain them for a manual page. */
export function semanticFrameChildren(document:SandboxDocument,parent:SandboxElement):SemanticChildSpec[]{
 return document.elements.filter(e=>e.semantic&&!e.hidden&&semanticOwner(e)===parent.id).map(e=>({id:e.id,role:e.semantic!.role,...(e.semantic!.sourceIndex!==undefined?{sourceIndex:e.semantic!.sourceIndex}:{}),...(e.shape?{shape:structuredClone(e.shape)}:{}),bounds:{...e.bounds,x:e.bounds.x-parent.bounds.x,y:e.bounds.y-parent.bounds.y},region:e.text?structuredClone({...e.text.region,x:e.bounds.x-parent.bounds.x,y:e.bounds.y-parent.bounds.y,width:e.bounds.width,height:e.bounds.height,borderWidth:e.style.borderWidth,borderColor:e.style.border,cornerRadius:e.style.radius}):undefined,override:e.semantic!.override,style:structuredClone(e.style)}));
}
export function semanticArticleRegions(article:SandboxArticle,children:SemanticChildSpec[],width:number):SandboxArticle {
 const regions:ArticleRegions["regions"]={...article.regions?.regions};let changed=false;
 for(const child of children){if(!child.region||!["headline","subheadline","byline","body","caption","kicker","strap","photoCredit","source","bulletin"].includes(child.role))continue;
  const key=child.role as RegionKind;if(children.find(c=>c.role===child.role)?.id!==child.id)continue;
  const initial=article.regions?.defaults?.[key],metricsChanged=initial&&["fontFamily","fontSize","fontWeight","bold","italic","lineSpacing","letterSpacing","textWidth"].some(k=>child.region!.style[k as keyof typeof child.region.style]!==initial.style[k as keyof typeof initial.style]);
  const followHeight=(key==="headline"||key==="subheadline")&&metricsChanged&&Math.abs(child.bounds.height-(initial?.height??0))<.01;
  regions[key]={...child.region,x:child.bounds.x,y:child.bounds.y,width:child.bounds.width,height:child.bounds.height,xMode:"MANUAL",yMode:"MANUAL",widthMode:"MANUAL",heightMode:followHeight||child.region.heightMode==="AUTO"?"AUTO":"MANUAL"};changed=true;
 }
 if(!changed)return article;
 return {...article,headline:children.some(c=>c.role==="headline")?true:article.headline,subheadline:children.some(c=>c.role==="subheadline")?true:article.subheadline,byline:children.some(c=>c.role==="byline")?true:article.byline,caption:children.some(c=>c.role==="caption")?true:article.caption,regions:{version:1,referenceWidth:width,autoStack:false,pushBody:false,...article.regions,...(children.some(c=>c.role==="byline")?{bylineExplicit:true}:{}),semanticIndependent:true,regions}};
}
export function canonicalSummary(story:LibraryStory,language:"hindi"|"english"){
 const content=storyContent(story,language),extra=content as unknown as {summary?:unknown;editorSummary?:unknown};
 const sameLanguage=(story.language??(/[\u0900-\u097f]/u.test(story.headline)?"hindi":"english"))===language;
 for(const value of [extra?.editorSummary,sameLanguage?(story as LibraryStory&{editorSummary?:unknown}).editorSummary:undefined,extra?.summary,(content as unknown as {subheadings?:unknown})?.subheadings,sameLanguage?story.summary:undefined]){
  if(typeof value==="string"&&value.trim())return value.trim();
  if(Array.isArray(value)){const lines=value.filter((v):v is string=>typeof v==="string"&&!!v.trim());if(lines.length)return lines.join(" ");}
 }
 // shortBody is already generated by the canonical rewriting pipeline. No AI
 // calls, source extraction or regeneration occur in the render loop.
 return content?.shortBody?.trim()||"";
}
export function validateSemanticChild(e:SandboxElement){
 const s=e.semantic;if(s===undefined)return;
 if(s?.sourceIndex!==undefined&&(!Number.isInteger(s.sourceIndex)||s.sourceIndex<0||s.sourceIndex>100))throw Error(`${e.name}: invalid semantic source index.`);
 if(!s||s.version!==1||!semanticRoles.includes(s.role)||Object.keys(s).some(k=>!["version","role","override","sourceIndex"].includes(k))||s.override!==undefined&&(typeof s.override!=="string"||s.override.length>50000)||
   (s.role==="image"?e.kind!=="image":s.role==="exclusion"?e.kind!=="exclusion":e.kind!=="text"))throw Error(`${e.name}: invalid semantic child.`);
}

/** Region handles and palette children edit the same authored field. Synchronize
 * a changed parent region only when that child was not independently edited. */
export function syncAuthoredSemanticRegions(before:SandboxDocument,next:SandboxDocument):SandboxDocument {
 const prior=new Map(before.elements.map(e=>[e.id,e])),parents=new Map(next.elements.filter(e=>e.article?.regions).map(e=>[e.id,e]));let changed=false;
 const elements=next.elements.map(e=>{
  if(!e.semantic)return e;
  const owner=semanticOwner(e),parent=owner?parents.get(owner):undefined,oldParent=owner?prior.get(owner):undefined,oldChild=prior.get(e.id);
  if(!parent?.article?.regions||!oldChild)return e;
  const snapshot=owner?next.editorial?.assignments[owner]?.generatedSnapshot:undefined;
  const resized=!!snapshot&&(Math.abs(parent.bounds.width-snapshot.baselineSlot.width)>.00001||Math.abs(parent.bounds.height-snapshot.baselineSlot.height)>.00001);
  const sameBounds=JSON.stringify(e.bounds)===JSON.stringify(oldChild.bounds);
  if(e.image){
   const image=parent.article.regions.referenceImage,old=oldParent?.article?.regions?.referenceImage;
   if(!resized||e.locked||e.shape&&e.shape.mode!=="rectangle"||!sameBounds||!image||next.elements.find(c=>c.image?.ownerArticleId===owner&&!c.hidden)?.id!==e.id||JSON.stringify(image)===JSON.stringify(old))return e;
   changed=true;return {...e,bounds:{x:parent.bounds.x+image.x,y:parent.bounds.y+image.y,width:image.width,height:image.height}};
  }
  if(!e.text||!oldChild.text||resized&&e.locked)return e;
  if(resized?!sameBounds:JSON.stringify(e)!==JSON.stringify(oldChild))return e;
  const role=e.semantic.role as RegionKind,r=parent.article.regions.regions[role],old=oldParent?.article?.regions?.regions[role];
  if(!r||JSON.stringify(r)===JSON.stringify(old))return e;
  // Copy/style edits do not opt a linked generated field out of geometry
  // synchronization. Explicitly edited bounds still remain independent.
  const edits=resized?Object.fromEntries(Object.entries(e.text.region).filter(([key,value])=>!["x","y","width","height","style"].includes(key)&&JSON.stringify(value)!==JSON.stringify(oldChild.text!.region[key as keyof SemanticRegion]))):{};
  const styleEdits=resized?Object.fromEntries(Object.entries(e.text.region.style).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify(oldChild.text!.region.style[key as keyof SemanticRegion["style"]]))):{};
  changed=true;
  return {...e,bounds:{x:parent.bounds.x+r.x,y:parent.bounds.y+r.y,width:r.width,height:r.height},text:{...e.text,region:{...structuredClone(r),...edits,style:{...r.style,...styleEdits},x:0,y:0}}};
 });
 return followLinkedLabels(before,changed?{...next,elements}:next);
}
