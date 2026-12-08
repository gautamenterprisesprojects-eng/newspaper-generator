import {isNewsLink} from "./newsLink";
import type {ArticleBoxModel} from "@/types/editor";
import type {SandboxDocument,SandboxElement} from "./types";
import {contentBounds,contains,overlaps,pt} from "./model";
import {applyElementBounds} from "./commands";
import {resolveRegions} from "./regions";
import {normaliseTextBoxNews} from "./textBoxModel";
import {validateLayout} from "./validator";

type Axis="x"|"y";
type Constraint={edges:number[];space:number};
const eps=.01;
const end=(b:ArticleBoxModel,a:Axis)=>b[a]+b[a==="x"?"width":"height"];
const owner=(e:SandboxElement)=>e.article?.parentArticleId??e.image?.ownerArticleId??e.ownerArticleId;
const frame=(e:SandboxElement)=>!!(e.article||e.text)&&!isNewsLink(e)&&!owner(e)&&!e.hidden;
/** Max-min fair outward growth: each free edge advances at the same rate until
 * its page limit or a shared neighbour gutter is reached. Freeze only blocked
 * edges, then spend the remaining space on edges that still have room. There
 * are at most two events per frame on each axis, with no repeated-click creep.
 * Existing boxes are contained by their result; boxes never swap or translate.
 */
function grow(edges:number,limits:number[],constraints:Constraint[]){
 const values=Array(edges).fill(0),active=new Set(limits.flatMap((n,i)=>n>eps?[i]:[]));
 for(let event=0;active.size&&event<=edges;event++){
  let step=Math.min(...[...active].map(i=>limits[i]-values[i]));
  for(const c of constraints){const count=c.edges.filter(i=>active.has(i)).length;if(count)step=Math.min(step,Math.max(0,c.space-c.edges.reduce((s,i)=>s+values[i],0))/count);}
  for(const i of active)values[i]+=step;
  const frozen=new Set<number>();for(const i of active)if(limits[i]-values[i]<=eps)frozen.add(i);
  for(const c of constraints)if(c.space-c.edges.reduce((s,i)=>s+values[i],0)<=eps)for(const i of c.edges)if(active.has(i))frozen.add(i);
  if(!frozen.size)break;for(const i of frozen)active.delete(i);
 }return values;
}
/** Fill unused rectangular strips around independent news/text frames. Nested
 * insets, component photos/facts and background panels are not page-fill boxes.
 * Explicit guides, locked frames and other visible objects remain barriers.
 * The page's existing gutter is retained; a narrower existing gap is untouched.
 */
export function fillFrameGaps(input:SandboxDocument){
 if(!validateLayout(input).valid)return {document:input,changed:false,groups:[] as string[][]};
 let d=input;const area=contentBounds(input),gap=Math.max(0,input.pageMaster.gutter*72),groups:string[][]=[];
 for(const axis of ["x","y"] as Axis[]){
  const frames=d.elements.filter(frame).filter(e=>!e.text||!d.elements.some(p=>p.id!==e.id&&!p.hidden&&((p.article&&!isNewsLink(p))||p.text)&&overlaps(p.bounds,e.bounds))),indices=new Map(frames.map((e,i)=>[e.id,i])),cross=axis==="x"?"y":"x",dimension=axis==="x"?"width":"height";
  const barriers=d.elements.filter(e=>!e.hidden&&!isNewsLink(e)&&!owner(e)&&e.kind!=="panel");
  const limits=frames.flatMap(e=>{
   const fixed=e.locked||e.sizeLocked,guide=(v:number)=>d.guides.some(g=>g.axis===axis&&Math.abs(g.position-v)<eps);
   return [fixed||guide(e.bounds[axis])?0:Math.max(0,e.bounds[axis]-area[axis]),fixed||guide(end(e.bounds,axis))?0:Math.max(0,end(area,axis)-end(e.bounds,axis))];
  });
  const constraints:Constraint[]=[];
  for(let i=0;i<barriers.length;i++)for(const b of barriers.slice(i+1)){
   const a=barriers[i],ai=indices.get(a.id),bi=indices.get(b.id);if(ai===undefined&&bi===undefined)continue;
   if(Math.min(end(a.bounds,cross),end(b.bounds,cross))-Math.max(a.bounds[cross],b.bounds[cross])<=eps)continue;
   let first:SandboxElement,last:SandboxElement,fi:number|undefined,li:number|undefined;
   if(end(a.bounds,axis)<=b.bounds[axis]+eps){first=a;last=b;fi=ai;li=bi;}
   else if(end(b.bounds,axis)<=a.bounds[axis]+eps){first=b;last=a;fi=bi;li=ai;}
   else continue; // Existing intentional overlays remain unchanged.
   const distance=last.bounds[axis]-end(first.bounds,axis),members=[...(fi===undefined?[]:[fi*2+1]),...(li===undefined?[]:[li*2])];
   constraints.push({edges:members,space:Math.max(0,distance-gap)});
   if(fi!==undefined&&li!==undefined)groups.push([first.id,last.id]);
  }
  const growth=grow(frames.length*2,limits,constraints),changes=new Map<string,ArticleBoxModel>();
  frames.forEach((e,i)=>{const low=growth[i*2],high=growth[i*2+1];if(low+high>eps)changes.set(e.id,{...e.bounds,[axis]:e.bounds[axis]-low,[dimension]:e.bounds[dimension]+low+high});});
  if(!changes.size)continue;
  const candidate=applyElementBounds(d,changes),old=new Map(d.elements.map(e=>[e.id,e]));
  candidate.elements=candidate.elements.map(e=>{
   const before=old.get(e.id)!;if(!changes.has(e.id))return e;
   if(e.text?.news){const news=normaliseTextBoxNews(before);return {...e,text:{...e.text,news:{...news,referenceWidth:e.bounds.width}}};}
   if(!e.article?.regions)return e;
   const prior=resolveRegions(before.article!.regions!,before.bounds.width),model=resolveRegions(before.article!.regions!,e.bounds.width),height=e.bounds.height-before.bounds.height;
   for(const [target,source]of [[model.regions,prior.regions],[model.defaults,prior.defaults]] as const)if(target)for(const [kind,r]of Object.entries(target)){
    const was=source?.[kind as keyof typeof source];
    if(kind==="body"&&was&&before.bounds.height-was.y-was.height>=-eps&&before.bounds.height-was.y-was.height<=pt(12))r.height+=height;
    if(["caption","photoCredit","source"].includes(kind)&&was)Object.assign(r,{x:was.x,y:was.y,width:was.width,height:was.height});
   }
   model.referenceImage=prior.referenceImage;
   return {...e,article:{...e.article,regions:model}};
  });
  const finalFrames=candidate.elements.filter(frame);
  const safe=validateLayout(candidate).valid&&finalFrames.every(e=>contains(area,e.bounds))&&finalFrames.every((a,i)=>finalFrames.slice(i+1).every(b=>overlaps(old.get(a.id)!.bounds,old.get(b.id)!.bounds)||!overlaps(a.bounds,b.bounds)));
  if(safe)d=candidate;
 }
 return {document:d,changed:d!==input,groups};
}
