import {isNewsLink} from "./newsLink";
import type {ArticleBoxModel} from "@/types/editor";
import {createColumnGrid} from "@/engines/PageMaster/ColumnGridEngine";
import {contentBounds,contains,overlaps,pt,mm,resolveAuto} from "./model";
import {resolveRegions} from "./regions";
import {normaliseTextBoxNews} from "./textBoxModel";
import type {SandboxDocument,SandboxElement} from "./types";
import {validateLayout} from "./validator";

export const MICRO_FIT_LIMITS={edge:pt(3),translation:pt(3),dimension:pt(3),passes:3};
const eps=.01,near=(a:number,b:number)=>Math.abs(a-b)<=eps;
type Axis="x"|"y";
type Edge={element:SandboxElement;end:boolean;value:number};
type Pair={a:SandboxElement;b:SandboxElement;axis:Axis;gap:number};
export type FitDebug={kind:string;axis?:Axis;ids:string[];targetMm?:number;correctionMm?:number;cost?:number;reason?:string};
export type GapFitResult={document:SandboxDocument;changed:boolean;adjustments:number;blocked:boolean;debug?:FitDebug[];groups?:string[][]};
const end=(b:ArticleBoxModel,axis:Axis)=>b[axis]+b[axis==="x"?"width":"height"];
const owner=(e:SandboxElement)=>e.article?.parentArticleId??e.image?.ownerArticleId??e.ownerArticleId;
const median=(v:number[])=>[...v].sort((a,b)=>a-b)[Math.floor((v.length-1)/2)];
const modes=(values:number[])=>{
 const groups:number[][]=[];
 for(const v of [...values].sort((a,b)=>a-b)){const g=groups.at(-1);if(g&&v-g[0]<=pt(.15))g.push(v);else groups.push([v]);}
 return groups.sort((a,b)=>b.length-a.length||a[0]-b[0]);
};
/** Offset union: edge[b] = edge[a] + offset. Build guides before movement,
 * keeping every member together throughout a bounded fit transaction. */
class Guides{
 parent:number[];offset:number[];
 constructor(n:number){this.parent=Array.from({length:n},(_,i)=>i);this.offset=Array(n).fill(0);}
 find(i:number):{root:number;offset:number}{const p=this.parent[i];if(p===i)return {root:i,offset:0};const f=this.find(p);this.offset[i]+=f.offset;this.parent[i]=f.root;return {root:f.root,offset:this.offset[i]};}
 join(a:number,b:number,delta:number){const x=this.find(a),y=this.find(b);if(x.root===y.root)return near(y.offset-x.offset,delta);this.parent[y.root]=x.root;this.offset[y.root]=delta+x.offset-y.offset;return true;}
}
/** The bounded search is narrower than an intervening valid article. Partial
 * projections include spanning neighbours, without comparing distant boxes. */
function neighbours(elements:SandboxElement[],gap:number):Pair[]{
 const result:Pair[]=[];
 for(const axis of ["x","y"] as Axis[]){const cross=axis==="x"?"y":"x",dimension=axis==="x"?"height":"width",sorted=[...elements].sort((a,b)=>a.bounds[axis]-b.bounds[axis]||a.id.localeCompare(b.id)),range=Math.max(pt(12),gap+MICRO_FIT_LIMITS.edge);
  for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
   const a=sorted[i],b=sorted[j],distance=b.bounds[axis]-end(a.bounds,axis);if(distance>range)break;
   const projection=Math.min(end(a.bounds,cross),end(b.bounds,cross))-Math.max(a.bounds[cross],b.bounds[cross]);
   if(distance>=-eps&&projection>=Math.min(a.bounds[dimension],b.bounds[dimension])*.25)result.push({a,b,axis,gap:Math.max(0,distance)});
  }
 }return result;
}
/** Micro-correct actual document geometry. No article order, roles, copy,
 * fonts, column counts, photo dimensions or page structure are regenerated. */
export function fitLayoutGaps(input:SandboxDocument,options:{debug?:boolean;includeText?:boolean}={}):GapFitResult{
 const debug:FitDebug[]=[],log=(item:FitDebug)=>{if(options.debug)debug.push(item);};
 const unchanged=(blocked=false):GapFitResult=>({document:input,changed:false,adjustments:0,blocked,...(options.debug?{debug}:{})});
 if(!validateLayout(input).valid)return unchanged(true);
 let document=input;
 const originals=new Map(input.elements.map(e=>[e.id,e.bounds])),articleGroups=new Map<string,SandboxElement[]>();
 const textFrame=(e:SandboxElement)=>!!options.includeText&&!!e.text&&!owner(e)&&!input.elements.some(p=>p.id!==e.id&&!p.hidden&&((p.article&&!isNewsLink(p))||p.text)&&overlaps(p.bounds,e.bounds));
 for(const e of input.elements)if((e.article&&!isNewsLink(e)||textFrame(e))&&!e.hidden){const id=e.article?.parentArticleId??"",g=articleGroups.get(id)??[];g.push(e);articleGroups.set(id,g);}
 const affectedGroups:string[][]=[];
 const depth=(id:string)=>{let n=0;while(id&&n<300){n++;id=input.elements.find(e=>e.id===id)?.article?.parentArticleId??"";}return n;};
 for(const [parentId,authored]of [...articleGroups].sort((a,b)=>depth(a[0])-depth(b[0]))){
  const elements=authored.map(e=>({...document.elements.find(v=>v.id===e.id)!,bounds:{...document.elements.find(v=>v.id===e.id)!.bounds}})),area=parentId?document.elements.find(e=>e.id===parentId)!.bounds:contentBounds(document),gap=input.pageMaster.gutter*72;
  const pairs=neighbours(elements,gap);for(const p of pairs)log({kind:"neighbour",axis:p.axis,ids:[p.a.id,p.b.id],targetMm:mm(p.gap)});
  for(const axis of ["x","y"] as Axis[]){
   const dimension=axis==="x"?"width":"height",edges:Edge[]=elements.flatMap(e=>[{element:e,end:false,value:e.bounds[axis]},{element:e,end:true,value:end(e.bounds,axis)}]),index=new Map(elements.map((e,i)=>[e.id,i*2])),graph=new Guides(edges.length),related=new Set<number>(),anchors=new Map<number,number>();
   const add=(a:number,b:number,offset:number)=>{if(graph.join(a,b,offset)){related.add(a);related.add(b);}};
   const gridColumns=axis==="x"&&!parentId?createColumnGrid({pageWidth:input.pageMaster.width*72,columnCount:input.pageMaster.columns,gutter:gap,contentX:area.x,contentWidth:area.width}):[],gridStart=gridColumns.map(c=>c.x),gridEnd=gridColumns.map(c=>c.x+c.width),grid=[...gridStart,...gridEnd],edgeGrid=(e:Edge)=>options.includeText?(e.end?gridEnd:gridStart):grid;
   const explicit=input.guides.filter(g=>g.axis===axis).map(g=>g.position),pageEdges=[area[axis],end(area,axis)];
   for(const [i,e]of edges.entries()){
    if(e.element.locked)anchors.set(i,e.value);
    else if(Math.abs(e.value-pageEdges[e.end?1:0])<=MICRO_FIT_LIMITS.edge+eps)anchors.set(i,pageEdges[e.end?1:0]);
    else if([...explicit,...edgeGrid(e)].some(v=>near(v,e.value)))anchors.set(i,e.value);
   }
   for(const [i,e]of elements.entries())if(e.sizeLocked)add(i*2,i*2+1,e.bounds[dimension]);
   const clusters=edges.map((_,i)=>[i]),groupFor=(i:number)=>clusters.find(c=>c.includes(i))!;
   const candidates=pairs.flatMap(p=>[0,1].map(side=>({a:index.get(p.a.id)!+side,b:index.get(p.b.id)!+side}))).filter(p=>Math.abs(edges[p.a].value-edges[p.b].value)<=MICRO_FIT_LIMITS.edge+eps).sort((a,b)=>Math.abs(edges[a.a].value-edges[a.b].value)-Math.abs(edges[b.a].value-edges[b.b].value)||edges[a.a].element.id.localeCompare(edges[b.a].element.id));
   for(const p of candidates){const a=groupFor(p.a),b=groupFor(p.b);if(a===b)continue;const merged=[...a,...b],values=merged.map(i=>edges[i].value),fixed=merged.filter(i=>anchors.has(i)).map(i=>anchors.get(i)!);
    if(Math.max(...values)-Math.min(...values)>MICRO_FIT_LIMITS.edge+eps||fixed.some(v=>!near(v,fixed[0])))continue;
    a.push(...b);clusters.splice(clusters.indexOf(b),1);
   }
   for(const c of clusters){const values=c.map(i=>edges[i].value),dominant=modes(values)[0],fixed=c.filter(i=>anchors.has(i)).map(i=>anchors.get(i)!);let canonical=fixed[0]??(dominant.length>=2?median(dominant):median(values));
    // An established shared edge is intentional unless an explicit guide or
    // an already exact grid/page anchor says otherwise. Pulling a shared edge
    // toward a merely nearby implicit grid creates second-click drift.
    const established=dominant.length>=2&&dominant.every(v=>near(v,dominant[0]));
    const authored=[...explicit,...(established&&options.includeText?[]:edgeGrid(edges[c[0]]))].filter(v=>values.every(value=>Math.abs(v-value)<=MICRO_FIT_LIMITS.edge+eps)).sort((a,b)=>Math.abs(a-canonical)-Math.abs(b-canonical));
    if(!fixed.length&&authored.length)canonical=authored[0];
    if(c.length>1){for(const i of c.slice(1))add(c[0],i,0);log({kind:"guide",axis,ids:c.map(i=>edges[i].element.id),targetMm:mm(canonical)});}
    if(authored.length||dominant.length>=2&&dominant.every(v=>near(v,dominant[0])))for(const i of c)anchors.set(i,canonical);
    if(!fixed.length&&c.length===1){const e=edges[c[0]],nearby=[...explicit,...edgeGrid(e)].filter(v=>Math.abs(v-e.value)<=MICRO_FIT_LIMITS.edge+eps).sort((a,b)=>Math.abs(a-e.value)-Math.abs(b-e.value));if(nearby.length)anchors.set(c[0],nearby[0]);}
   }
   // Infer modes within connected local seams. Different repeated widths keep
   // their own guides; an isolated asymmetric gutter is not guessed globally.
   const seamGroups:Pair[][]=[];
   for(const p of pairs.filter(p=>p.axis===axis)){const hits=seamGroups.filter(g=>g.some(q=>[q.a.id,q.b.id].some(id=>id===p.a.id||id===p.b.id)));if(!hits.length)seamGroups.push([p]);else{hits[0].push(p,...hits.slice(1).flat());for(const g of hits.slice(1))seamGroups.splice(seamGroups.indexOf(g),1);}}
   for(const group of seamGroups){const targets=modes(group.map(p=>p.gap)).filter(g=>g.length>=2).map(median);
    if(!targets.length&&group.length>=3&&Math.max(...group.map(p=>p.gap))-Math.min(...group.map(p=>p.gap))<=MICRO_FIT_LIMITS.edge)targets.push(median(group.map(p=>p.gap)));
    for(const p of group){const l=index.get(p.a.id)!+1,r=index.get(p.b.id)!,nearGrid=(options.includeText?gridEnd:grid).some(v=>Math.abs(v-edges[l].value)<=MICRO_FIT_LIMITS.edge)&&(options.includeText?gridStart:grid).some(v=>Math.abs(v-edges[r].value)<=MICRO_FIT_LIMITS.edge);
     const eligible=(targets.length?targets:nearGrid?[gap]:[]).filter(v=>Math.abs(v-p.gap)<=MICRO_FIT_LIMITS.edge+eps).sort((a,b)=>Math.abs(a-p.gap)-Math.abs(b-p.gap));if(!eligible.length)continue;
     const target=eligible[0];if(anchors.has(l)&&anchors.has(r)&&!near(anchors.get(r)!-anchors.get(l)!,target))continue;
     add(l,r,target);log({kind:"gutter",axis,ids:[p.a.id,p.b.id],targetMm:mm(target)});
    }
   }
   const components=new Map<number,{i:number;offset:number}[]>();
   for(let i=0;i<edges.length;i++){const f=graph.find(i),c=components.get(f.root)??[];c.push({i,offset:f.offset});components.set(f.root,c);}
   const positions=edges.map(e=>e.value),initial=elements.map(e=>({...e.bounds})),componentId=edges.map((_,i)=>graph.find(i).root);
   const required=new Map<number,number>();
   for(const members of components.values()){const fixed=members.filter(m=>anchors.has(m.i)).map(m=>anchors.get(m.i)!-m.offset);if(fixed.length&&fixed.every(v=>near(v,fixed[0])))for(const m of members)required.set(m.i,fixed[0]+m.offset);}
   const clean=(value:number,old:number)=>near(value,old)?old:Number(value.toFixed(9));
   const bounds=(values:number[],i:number):ArticleBoxModel=>({...initial[i],[axis]:clean(values[i*2],initial[i][axis]),[dimension]:clean(values[i*2+1]-values[i*2],initial[i][dimension])});
   const cost=(values:number[],ids:Set<number>)=>[...ids].reduce((sum,i)=>{const a=bounds(values,i),b=initial[i];return sum+Math.abs(a[axis]-b[axis])+1.25*Math.abs(a[dimension]-b[dimension])+.05*(Math.abs(values[i*2]-b[axis])+Math.abs(values[i*2+1]-end(b,axis)));},0);
   const safe=(values:number[],changed:Set<number>)=>{
    for(const i of changed){const e=elements[i],b=bounds(values,i),start=originals.get(e.id)!,padding=e.article?resolveAuto(e.article.padding,pt(1.5)):0,gutter=e.article?resolveAuto(e.article.gutter,gap):0,columns=e.article?.columns??1;
     if(!contains(area,b)||Math.abs(b.x-start.x)>MICRO_FIT_LIMITS.translation+eps||Math.abs(b.y-start.y)>MICRO_FIT_LIMITS.translation+eps||Math.abs(b.width-start.width)>MICRO_FIT_LIMITS.dimension+eps||Math.abs(b.height-start.height)>MICRO_FIT_LIMITS.dimension+eps||["x","y"].some(a=>Math.abs(end(b,a as Axis)-end(start,a as Axis))>MICRO_FIT_LIMITS.edge+eps))return false;
     // Account for the opposite anchored edge before accepting a translation.
     // Otherwise an early row correction can spend a later page edge's budget.
     const futureStart=required.get(i*2)??b[axis],futureEnd=required.get(i*2+1)??end(b,axis);
     if(Math.abs(futureEnd-futureStart-start[dimension])>MICRO_FIT_LIMITS.dimension+eps)return false;
     // Do not turn an intentional distance outside the tolerance into a new
     // near-page candidate that would creep toward the boundary on each click.
     for(const last of [false,true]){const prior=last?end(start,axis):start[axis],value=last?end(b,axis):b[axis],boundary=last?end(area,axis):area[axis];if(Math.abs(prior-boundary)>MICRO_FIT_LIMITS.edge+eps&&Math.abs(value-boundary)<=MICRO_FIT_LIMITS.edge+eps&&!near(prior,value))return false;}
     if(e.locked&&(b[axis]!==initial[i][axis]||b[dimension]!==initial[i][dimension])||e.sizeLocked&&!near(b[dimension],initial[i][dimension])||(b.width-padding*2-(columns-1)*gutter)/columns<(e.article?pt(15):pt(.3))||b.height-padding*2<(e.article?pt(20):pt(.3)))return false;
     for(let j=0;j<elements.length;j++)if(i!==j){const other=bounds(values,j);if(overlaps(b,other))return false;const a=initial[i],o=initial[j];for(const direction of ["x","y"] as Axis[]){if(end(a,direction)<=o[direction]+eps){const priorGap=o[direction]-end(a,direction),nextGap=other[direction]-end(b,direction);if(nextGap<Math.min(Math.max(0,priorGap),pt(.5))-eps)return false;}if(end(o,direction)<=a[direction]+eps){const priorGap=a[direction]-end(o,direction),nextGap=b[direction]-end(other,direction);if(nextGap<Math.min(Math.max(0,priorGap),pt(.5))-eps)return false;}}}
     for(const child of document.elements){if(child.hidden||child.id===e.id)continue;const isChild=owner(child)===e.id;if(isChild){const moved=child.locked?child.bounds:{...child.bounds,[axis]:child.bounds[axis]+b[axis]-initial[i][axis]};if(!contains(b,moved)||(child.image?.caption&&end(moved,"y")+pt(5)>end(b,"y")+.1))return false;}
      else if(!child.article&&!owner(child)&&!index.has(child.id)&&["text","artwork","exclusion","rule"].includes(child.kind)&&!overlaps(initial[i],child.bounds)&&overlaps(b,child.bounds))return false;}
    }return true;
   };
   // A mixed page can require several coupled seams to move together. Applying
   // one anchored guide first can temporarily cross a diagonally staggered
   // neighbour, even though the complete anchored result is safe. Validate the
   // canonical anchor batch atomically before the usual local cost candidates.
   if(options.includeText&&required.size){const next=[...positions],ids=new Set<number>();for(const [i,value]of required){next[i]=value;if(!near(value,positions[i]))ids.add(Math.floor(i/2));}if(ids.size&&safe(next,ids)){next.forEach((v,i)=>positions[i]=v);affectedGroups.push([...ids].map(i=>elements[i].id));log({kind:"accepted",axis,ids:[...ids].map(i=>elements[i].id),cost:cost(next,ids),reason:"Coupled canonical guides applied together."});}}
   for(let pass=0;pass<MICRO_FIT_LIMITS.passes;pass++){let changed=false;
    for(const [root,members]of components){
     const fixed=members.filter(m=>anchors.has(m.i)).map(m=>anchors.get(m.i)!-m.offset);if(fixed.some(v=>!near(v,fixed[0])))continue;
     if(!members.some(m=>related.has(m.i))&&!fixed.length)continue;
     const weighted:number[]=[];for(const m of members){weighted.push(edges[m.i].value-m.offset);const other=m.i%2?m.i-1:m.i+1,sign=m.i%2?1:-1;weighted.push(positions[other]+sign*initial[Math.floor(m.i/2)][dimension]-m.offset);}
     const options=fixed.length?[fixed[0]]:[median(weighted),...modes(weighted).slice(0,4).map(median),...members.slice(0,2).map(m=>edges[m.i].value-m.offset)];
     let best:number[]|undefined,bestCost=Infinity;const direct=new Set(members.map(m=>Math.floor(m.i/2)));
     for(const target of [...new Set(options)])for(const translate of [false,true]){
      const next=[...positions],ids=new Set(direct);for(const m of members)next[m.i]=target+m.offset;
      if(translate)for(const i of direct){const start=i*2,finish=start+1,onlyStart=members.some(m=>m.i===start)&&!members.some(m=>m.i===finish),free=onlyStart?finish:start;if(componentId[free]!==root&&components.get(componentId[free])!.length===1&&!anchors.has(free)){next[free]=onlyStart?next[start]+initial[i][dimension]:next[finish]-initial[i][dimension];}}
      if(!safe(next,ids))continue;const score=cost(next,ids);if(score<bestCost-eps){best=next;bestCost=score;}
     }
     if(!best){log({kind:"rejected",axis,ids:[...direct].map(i=>elements[i].id),reason:"Tolerance, anchor, minimum size, ownership or topology constraint."});continue;}
     if(best.some((v,i)=>!near(v,positions[i]))){best.forEach((v,i)=>positions[i]=v);changed=true;affectedGroups.push([...direct].map(i=>elements[i].id));log({kind:"accepted",axis,ids:[...direct].map(i=>elements[i].id),correctionMm:Math.max(...members.map(m=>mm(Math.abs(best![m.i]-edges[m.i].value)))),cost:bestCost});}
    }if(!changed)break;
   }
   const changes=new Map(elements.map((e,i)=>[e.id,bounds(positions,i)])),previous=document;
   document={...document,elements:document.elements.map(e=>{
    const b=changes.get(e.id);if(b)return {...e,bounds:b};
    let id=owner(e);while(id){const parent=document.elements.find(p=>p.id===id),next=changes.get(id);if(next&&parent){if(e.locked)return e;return {...e,bounds:{...e.bounds,[axis]:e.bounds[axis]+next[axis]-parent.bounds[axis]}};}id=parent?owner(parent):undefined;}return e;
   })};
   if(!validateLayout(document).valid){document=previous;log({kind:"rejected",axis,ids:elements.map(e=>e.id),reason:"Final layout validation rejected this axis."});}
   for(const e of elements)e.bounds=document.elements.find(v=>v.id===e.id)!.bounds;
  }
 }
 let adjustments=0;
 document={...document,elements:document.elements.map(e=>{
  const before=originals.get(e.id)!;if(!(e.article||textFrame(e))||JSON.stringify(before)===JSON.stringify(e.bounds))return e;adjustments++;
  if(!e.article){if(e.text?.news&&!near(before.width,e.bounds.width)){const prior=input.elements.find(p=>p.id===e.id)!;return {...e,text:{...e.text,news:{...normaliseTextBoxNews(prior),referenceWidth:e.bounds.width}}};}return e;}
  if(!e.article.regions||near(before.width,e.bounds.width)&&near(before.height,e.bounds.height))return e;
  const prior=resolveRegions(e.article.regions,before.width),model=resolveRegions(e.article.regions,e.bounds.width),height=e.bounds.height-before.height;
  for(const collection of [model.regions,model.defaults])if(collection)for(const [kind,r]of Object.entries(collection)){
   const old=(collection===model.regions?prior.regions:prior.defaults)?.[kind as keyof typeof prior.regions];
   if(kind==="body"&&old&&before.height-old.y-old.height<=MICRO_FIT_LIMITS.edge&&before.height-old.y-old.height>=-eps)r.height+=height;
   if(["caption","photoCredit","source"].includes(kind)&&old)Object.assign(r,{x:old.x,y:old.y,width:old.width,height:old.height});
  }
  if(prior.referenceImage)model.referenceImage=prior.referenceImage;
  return {...e,article:{...e.article,regions:model}};
 })};
 if(!adjustments)return unchanged();if(!validateLayout(document).valid)return unchanged(true);
 return {document,changed:true,adjustments,blocked:false,groups:affectedGroups,...(options.debug?{debug}:{})};
}
