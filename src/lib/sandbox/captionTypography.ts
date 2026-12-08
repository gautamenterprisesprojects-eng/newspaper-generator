import {regionContent} from "./regionContent";
import type {SandboxDocument,SandboxElement} from "./types";
import type {SandboxSample} from "./sample";
import {regionStyle,type SemanticRegion} from "./regions";
import {semanticOwner} from "./semanticChildren";

const metrics=["fontFamily","fontSize","fontWeight","bold","italic","underline","lineSpacing","letterSpacing","wordSpacing","textWidth","alignment"] as const;
const signature=(r:SemanticRegion|undefined)=>JSON.stringify(r&&metrics.map(k=>r.style[k]));
const child=(d:SandboxDocument,id:string,role:string)=>d.elements.find(e=>e.semantic?.role===role&&semanticOwner(e)===id&&!e.hidden);
const region=(d:SandboxDocument,p:SandboxElement,role:"body"|"caption")=>child(d,p.id,role)?.text?.region??p.article?.regions?.regions[role];
const geometry=(d:SandboxDocument,p:SandboxElement,r:SemanticRegion|undefined)=>{const b=child(d,p.id,"body")?.bounds;return JSON.stringify([p.bounds.width,p.bounds.height,r&&[b?[b.x-p.bounds.x,b.y-p.bounds.y,b.width,b.height]:[r.x,r.y,r.width,r.height],r.columns,r.gutter,r.padding,r.contentInsets],d.elements.filter(e=>e.image?.ownerArticleId===p.id&&!e.hidden).map(e=>({...e.bounds,x:e.bounds.x-p.bounds.x,y:e.bounds.y-p.bounds.y}))]);};
/** A caption edit owns its type, not the body's copyfit settings. Capture the
 * body type already visible before the edit, atomically with that edit, so
 * preview, draft, undo and PDF all use the same fixed metrics. A later body
 * edit or article/image resize returns to the existing fitting behaviour. */
export function preserveCaptionBodyTypography(before:SandboxDocument,next:SandboxDocument,articles:SandboxSample[]):SandboxDocument{
 const updates=new Map<string,SemanticRegion>(),autoCaptions=new Set<string>();
 for(const parent of next.elements.filter(e=>e.article&&!e.hidden)){
  const old=before.elements.find(e=>e.id===parent.id);if(!old?.article)continue;
  const body=region(next,parent,"body"),prior=region(before,old,"body");if(!body||!prior)continue;
  const sample=articles.find(a=>a.story.id===parent.id),line=sample?.layout.body.columns.flatMap(c=>c.lines).find(l=>l.text.trim());
  const rendered=line?{...regionStyle(line.style),lineSpacing:line.height>0?line.height/line.style.fontSize:line.style.lineHeight,fontWeight:Number(line.style.fontStyle?.match(/\b([1-9]\d{2})\b/)?.[1]??regionStyle(line.style).fontWeight)}:undefined;
  const visible=line?{...prior,style:{...prior.style,...Object.fromEntries(metrics.filter(k=>k!=="textWidth").map(k=>[k,rendered![k]]))}}:undefined;
  const unchangedType=signature(body)===signature(prior)||!!visible&&signature(body)===signature(visible);
  const sameGeometry=geometry(before,old,prior)===geometry(next,parent,body);
  const bodyCopy=(d:SandboxDocument,p:SandboxElement)=>JSON.stringify([child(d,p.id,"body")?.semantic?.override,d.editorial?.assignments[p.id]?.edits?.body,d.editorial?.assignments[p.id]?.canonicalStoryId]);
  const sameBody=unchangedType&&sameGeometry&&bodyCopy(before,old)===bodyCopy(next,parent);
  const caption=region(next,parent,"caption"),oldCaption=region(before,old,"caption");
  const captionMetricsChanged=!!caption&&!!oldCaption&&signature(caption)!==signature(oldCaption);
  const captionBounds=(d:SandboxDocument,p:SandboxElement,r:SemanticRegion|undefined)=>{const c=child(d,p.id,"caption");return c?[c.bounds.x-p.bounds.x,c.bounds.y-p.bounds.y,c.bounds.width,c.bounds.height]:r&&[r.x,r.y,r.width,r.height];};
  const changedCaption=captionMetricsChanged||!!caption&&!!oldCaption&&JSON.stringify(captionBounds(before,old,oldCaption))!==JSON.stringify(captionBounds(next,parent,caption));
  if(captionMetricsChanged)autoCaptions.add(parent.id);
  const columns=body.columns??parent.article!.columns,maxWidth=Math.max(0,...(sample?.layout.body.columns??[]).map(c=>c.width)),gap=(regionContent(sample?.regions?.regions.body??body).width-columns*maxWidth)/Math.max(1,columns-1);
  const measuredGutter=columns>1&&maxWidth>0&&Number.isFinite(gap)&&gap>=-.001&&gap<=100?Math.max(0,gap):undefined;
  if(sameBody&&changedCaption&&visible){
   updates.set(parent.id,{...body,preserveTypography:true,preservedGutter:prior.preserveTypography?prior.preservedGutter:measuredGutter,captionTypographyOrigin:prior.captionTypographyOrigin??{...prior.style},style:{...body.style,...Object.fromEntries(metrics.map(k=>[k,(prior.preserveTypography?prior:visible).style[k]]))}});
  }else if(body.preserveTypography&&!sameBody){const r={...body,style:unchangedType&&prior.captionTypographyOrigin?{...body.style,...Object.fromEntries(metrics.map(k=>[k,prior.captionTypographyOrigin![k]]))}:body.style};delete r.preserveTypography;delete r.preservedGutter;delete r.captionTypographyOrigin;updates.set(parent.id,r);}
 }
 if(!updates.size&&!autoCaptions.size)return next;
 return {...next,elements:next.elements.map(e=>{
  const r=updates.get(e.id),autoCaption=autoCaptions.has(e.id);
  if((r||autoCaption)&&e.article?.regions){const regions={...e.article.regions.regions};if(r)regions.body={...(regions.body??r),preserveTypography:r.preserveTypography,preservedGutter:r.preservedGutter,captionTypographyOrigin:r.captionTypographyOrigin,style:r.style};if(autoCaption&&regions.caption)regions.caption={...regions.caption,heightMode:"AUTO"};return {...e,article:{...e.article,regions:{...e.article.regions,regions}}};}
  const owner=semanticOwner(e)??"",body=e.semantic?.role==="body"&&e.text?updates.get(owner):undefined;
  if(body)return {...e,text:{...e.text!,region:{...e.text!.region,preserveTypography:body.preserveTypography,preservedGutter:body.preservedGutter,captionTypographyOrigin:body.captionTypographyOrigin,style:{...body.style}}}};
  if(e.semantic?.role==="caption"&&e.text&&autoCaptions.has(owner))return {...e,text:{...e.text,region:{...e.text.region,heightMode:"AUTO"}}};
  return e;
 })};
}
