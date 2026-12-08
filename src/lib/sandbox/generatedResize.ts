import type {ArticleBoxModel} from "@/types/editor";
import type {SandboxDocument,SandboxElement} from "./types";
import type {ArticleRegions,SemanticRegion} from "./regions";

/** A captured Wizard frame has independent, linked child rectangles. Resizing
 * its parent changes their local geometry together, without changing copy,
 * typography, crop, IDs, ownership or any unselected neighbouring article. */
export function isGeneratedFrame(document:SandboxDocument,element:SandboxElement):boolean {
 return !!element.article&&element.article.newsLink?.role!=="NEWS_LINK_GROUP"&&!!document.editorial?.assignments[element.id]?.generatedSnapshot;
}
export function frameSizeChanged(before:ArticleBoxModel,after:ArticleBoxModel):boolean {
 return Math.abs(before.width-after.width)>.00001||Math.abs(before.height-after.height)>.00001;
}
export function scaleGeneratedBounds(bounds:ArticleBoxModel,before:ArticleBoxModel,after:ArticleBoxModel):ArticleBoxModel {
 const sx=after.width/before.width,sy=after.height/before.height;
 return {x:after.x+(bounds.x-before.x)*sx,y:after.y+(bounds.y-before.y)*sy,width:bounds.width*sx,height:bounds.height*sy};
}
export function resizeGeneratedElement(element:SandboxElement,bounds:ArticleBoxModel):SandboxElement {
 const sx=bounds.width/element.bounds.width,sy=bounds.height/element.bounds.height;
 const scaleBounds=<T extends ArticleBoxModel>(b:T):T=>({...b,x:b.x*sx,y:b.y*sy,width:b.width*sx,height:b.height*sy});
 const autoHeight=(role:string)=>["headline","subheadline","kicker","strap","caption","photoCredit","source","byline"].includes(role);
 const scaleRegion=(r:SemanticRegion,key:string):SemanticRegion=>({...scaleBounds(r),...(autoHeight(key)?{heightMode:"AUTO" as const}:{})});
 const scaleRegions=(regions:ArticleRegions['regions'])=>Object.fromEntries(Object.entries(regions).map(([key,r])=>[key,scaleRegion(r,key)]));
 const model=element.article?.regions;
 return {...element,bounds,
  ...(model?{article:{...element.article!,regions:{...model,referenceWidth:bounds.width,regions:scaleRegions(model.regions),defaults:model.defaults?scaleRegions(model.defaults):undefined,referenceImage:model.referenceImage?scaleBounds(model.referenceImage):undefined}}}:{}),
  ...(element.semantic&&element.text?{text:{...element.text,region:{...element.text.region,width:bounds.width,height:bounds.height,...(autoHeight(element.semantic.role)?{heightMode:"AUTO" as const}:{})}}}:{})};
}

/** Imported body fields keep their own editing identity. Article-scope corner
 * handles target the owner so a body click cannot accidentally leave its
 * headline and photograph at their old widths. Element scope stays explicit. */
export function generatedBodyResizeOwner(document:SandboxDocument,selected:readonly string[]):SandboxElement|undefined {
 if(selected.length!==1)return;
 const child=document.elements.find(e=>e.id===selected[0]);
 if(child?.semantic?.role!=="body"||!child.text)return;
 return document.elements.find(e=>e.id===child.ownerArticleId&&!e.hidden&&isGeneratedFrame(document,e));
}
export function generatedResizeSelection(document:SandboxDocument,selected:string[],scope:"article"|"element"):string[] {
 const child=document.elements.find(e=>e.id===selected[0]),parent=generatedBodyResizeOwner(document,selected);
 return scope==="article"&&parent&&!parent.hidden&&!parent.locked&&!parent.sizeLocked&&!child?.locked&&!child?.sizeLocked?[parent.id]:selected;
}
