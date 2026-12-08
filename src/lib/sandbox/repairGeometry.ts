import {isNewsLink} from "./newsLink";
import {contentBounds,contains,overlaps,pt,resolveAuto} from "./model";
import {applyElementBounds} from "./commands";
import {resolveRegions} from "./regions";
import {fitLayoutGaps} from "./fitGaps";
import {parseSandboxDocument,validateLayout} from "./validator";
import type {SandboxDocument,SandboxElement} from "./types";
import type {ArticleBoxModel} from "@/types/editor";

const right=(b:ArticleBoxModel)=>b.x+b.width,bottom=(b:ArticleBoxModel)=>b.y+b.height;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const owner=(e:SandboxElement)=>e.article?.parentArticleId??(e.article?undefined:e.image?.ownerArticleId??e.ownerArticleId);
function minimum(e:SandboxElement){const p=e.article?resolveAuto(e.article.padding,pt(1.5)):0;return {width:e.article?Math.max(pt(40)+2*p,(e.article.columns)*(pt(15))+(e.article.columns-1)*6+2*p):pt(5),height:e.article?pt(20)+2*p:pt(4)};}
/** Geometry repairs keep all IDs, owners, story assignments, copy, fonts and
 * photo bytes. An exact overlap or a locked design is left for the user rather
 * than inventing a new page arrangement or hiding an element. */
export function repairLayoutGeometry(input:SandboxDocument){
 let d=parseSandboxDocument(input);const actions:string[]=[];
 const set=(id:string,b:ArticleBoxModel)=>{const e=d.elements.find(e=>e.id===id)!;if(e.locked||same(e.bounds,b))return false;const old=e.bounds;d=applyElementBounds(d,new Map([[id,b]]));const next=d.elements.find(e=>e.id===id)!;
  if(next.article?.regions){const m=resolveRegions(next.article.regions,b.width),r=m.regions.body;if(r&&r.y+r.height>=old.height-pt(12))m.regions.body={...r,height:Math.max(8,b.height-r.y)};next.article={...next.article,regions:m};}
  return true;
 };
 const area=contentBounds(d);
 // A valid frame can still have an impossible gutter/padding/column choice.
 // Correct only invalid settings; preserve every already usable design.
 for(const e of [...d.elements])if(e.article&&!isNewsLink(e)&&!e.hidden&&!e.locked){
  const a=e.article,p=resolveAuto(a.padding,pt(1.5)),g=resolveAuto(a.gutter,d.pageMaster.gutter*72),cw=(e.bounds.width-2*p-(a.columns-1)*g)/a.columns;
  if(cw<pt(15)||e.bounds.height-2*p<pt(20)){
   const padding=Math.max(0,Math.min(p,(e.bounds.width-pt(40))/2,(e.bounds.height-pt(20))/2));let columns=a.columns;
   while(columns>1&&(e.bounds.width-2*padding-(columns-1)*g)/columns<pt(40))columns--;
   const gutter=columns>1?Math.min(g,Math.max(0,(e.bounds.width-2*padding-columns*pt(40))/(columns-1))):g;
   d={...d,elements:d.elements.map(v=>v.id===e.id?{...v,article:{...a,padding,gutter,columns}}:v)};actions.push(`${e.name}: restored usable padding and text columns.`);
  }
  if(a.imagePreference==="required"&&!d.elements.some(p=>p.image?.ownerArticleId===e.id&&!p.hidden)){
   const binding=d.editorial?.assignments[e.id],source=binding?.source,localized=source?.localized?.[binding!.language];
   if(!binding||!(binding.imageOverride?.dataUrl||localized?.imageUrl||source?.imageUrl)){d={...d,elements:d.elements.map(v=>v.id===e.id?{...v,article:{...v.article!,imagePreference:"optional"}}:v)};actions.push(`${e.name}: flowed text without an unavailable photo.`);}
  }
 }
 for(const e of [...d.elements])if(!e.hidden&&!e.locked&&!isNewsLink(e)&&(e.article||e.text)){
  const parentElement=d.elements.find(p=>p.id===owner(e)),parent=parentElement&&!isNewsLink(parentElement)?parentElement.bounds:area,b=e.bounds,min=minimum(e);
  const width=e.sizeLocked?b.width:Math.min(Math.max(min.width,Math.abs(b.width)),parent.width),height=e.sizeLocked?b.height:Math.min(Math.max(min.height,Math.abs(b.height)),parent.height);
  if(width<min.width||height<min.height||width>parent.width||height>parent.height)continue;
  const next={width,height,x:Math.max(parent.x,Math.min(b.x,right(parent)-width)),y:Math.max(parent.y,Math.min(b.y,bottom(parent)-height))};
  if((!contains(parent,b)||b.width<=0||b.height<=0)&&set(e.id,next))actions.push(`${e.name}: fitted inside the printable area.`);
 }
 const paper={x:0,y:0,width:d.pageMaster.width*72,height:d.pageMaster.height*72};
 for(const e of [...d.elements])if(!e.hidden&&!e.locked&&!e.article&&!e.text&&!e.image){
  const parent=d.elements.find(p=>p.id===owner(e))?.bounds??paper,b=e.bounds,width=e.sizeLocked?b.width:Math.min(Math.max(.5,Math.abs(b.width)),parent.width),height=e.sizeLocked?b.height:Math.min(Math.max(.5,Math.abs(b.height)),parent.height);
  if(width<=0||height<=0||width>parent.width||height>parent.height)continue;
  const next={width,height,x:Math.max(parent.x,Math.min(b.x,right(parent)-width)),y:Math.max(parent.y,Math.min(b.y,bottom(parent)-height))};
  if((!contains(parent,b)||b.width<=0||b.height<=0)&&set(e.id,next))actions.push(`${e.name}: fitted its artwork inside the page.`);
 }
 // Resolve small seams on their existing axis by sharing the correction.
 // Neither story jumps into another column or exchanges its reading order.
 for(let pass=0;pass<4;pass++){
  let changed=false;const articles=d.elements.filter(e=>e.article&&!isNewsLink(e)&&!e.hidden);
  const ancestor=(a:string,b:SandboxElement)=>{const visited=new Set<string>();let id=owner(b);while(id&&!visited.has(id)){if(id===a)return true;visited.add(id);const p=d.elements.find(e=>e.id===id);id=p?owner(p):undefined;}return false;};
  for(let i=0;i<articles.length;i++)for(const b of articles.slice(i+1)){
   const a=d.elements.find(e=>e.id===articles[i].id)!,other=d.elements.find(e=>e.id===b.id)!;
   if(!overlaps(a.bounds,other.bounds)||ancestor(a.id,other)||ancestor(other.id,a))continue;
   const dx=Math.min(right(a.bounds),right(other.bounds))-Math.max(a.bounds.x,other.bounds.x),dy=Math.min(bottom(a.bounds),bottom(other.bounds))-Math.max(a.bounds.y,other.bounds.y),axis=dx<dy?"x":"y";
   const [first,last]=a.bounds[axis]<=other.bounds[axis]?[a,other]:[other,a],key=axis==="x"?"width":"height",end=axis==="x"?right:bottom;
   const overlap=end(first.bounds)-last.bounds[axis],gap=d.pageMaster.gutter*72;
   if(overlap>pt(12)||overlap>Math.min(first.bounds[key],last.bounds[key])*.3)continue;
   const canFirst=!first.locked&&!first.sizeLocked,canLast=!last.locked&&!last.sizeLocked;if(!canFirst&&!canLast)continue;
   const cut=(overlap+gap)*(canFirst&&canLast ? .5 : canFirst ? 1 : 0),shift=overlap+gap-cut;
   const f={...first.bounds,[key]:first.bounds[key]-cut},l={...last.bounds,[axis]:last.bounds[axis]+shift,[key]:last.bounds[key]-shift};
   if(f[key]<minimum(first)[key]||l[key]<minimum(last)[key])continue;
   if(canFirst)set(first.id,f);if(canLast)set(last.id,l);changed=true;actions.push(`${last.name}: closed an accidental frame collision.`);
  }
  if(!changed)break;
 }
 // Leave the caption's minimum safety strip below each photo. Actual measured
 // caption/byline heights are resolved by the composition repair that follows.
 for(const photo of [...d.elements])if(photo.image&&!photo.hidden&&!photo.locked){
  const p=d.elements.find(e=>e.id===photo.image!.ownerArticleId);if(!p||isNewsLink(p))continue;const a=p.bounds,b=photo.bounds,reserve=photo.image.caption?pt(5):0;
  let width=photo.sizeLocked?b.width:Math.min(b.width,a.width-2),height=photo.sizeLocked?b.height:Math.min(b.height,a.height-reserve-2);
  if(width<8||height<8||width>a.width||height+reserve>a.height)continue;
  const next={width,height,x:Math.max(a.x,Math.min(b.x,right(a)-width)),y:Math.max(a.y,Math.min(b.y,bottom(a)-reserve-height))};
  if(set(photo.id,next))actions.push(`${p.name}: kept the photo and caption inside their article.`);
 }
 // Text/photo overlap can arise from a few points of manual dragging. Choose
 // the nearest clear neighbouring position, keeping the text box's dimensions.
 for(const e of [...d.elements])if(e.text&&!e.semantic&&!e.hidden&&!e.locked){
  const photos=d.elements.filter(p=>p.image&&!p.hidden),hits=photos.filter(p=>overlaps(e.bounds,p.bounds));if(!hits.length)continue;
  const candidates=hits.flatMap(p=>[{...e.bounds,x:right(p.bounds)+3},{...e.bounds,x:p.bounds.x-e.bounds.width-3},{...e.bounds,y:bottom(p.bounds)+3},{...e.bounds,y:p.bounds.y-e.bounds.height-3}]);
  const b=candidates.filter(b=>contains(area,b)&&Math.hypot(b.x-e.bounds.x,b.y-e.bounds.y)<=pt(12)&&!photos.some(p=>overlaps(b,p.bounds))).sort((a,b)=>Math.hypot(a.x-e.bounds.x,a.y-e.bounds.y)-Math.hypot(b.x-e.bounds.x,b.y-e.bounds.y))[0];
  if(b&&set(e.id,b))actions.push(`${e.name}: moved clear of the photograph.`);
 }
 if(validateLayout(d).valid){const fitted=fitLayoutGaps(d);if(fitted.changed){d=fitted.document;actions.push(`Closed small unused strips around ${fitted.adjustments} article frames.`);}}
 const changed=!same(d.elements,input.elements);return {document:changed?d:input,changed,actions:changed?[...new Set(actions)]:[],issues:validateLayout(d).issues.filter(i=>i.severity==="error").map(i=>i.message)};
}
