import {isNewsLink} from "./newsLink";
import {compileLayout} from "./compiler";
import {composeCachedBoundArticle} from "./pageComposition";
import type {SandboxSampleCache} from "./sample";
import {composeSandboxText} from "./textBox";
import {normaliseTextBoxNews,updateTextBoxNews,textBoxColumnAvailable} from "./textBoxModel";
import {regionCopy,printRegionStyle} from "./regionComposition";
import {regionLinePositions} from "./regionInk";
import {measureParagraph} from "@/engines/TypographyEngine/TypographyEngine";
import {linkHeadlineBody,type SemanticRegion,type RegionKind} from "./regions";
import {contains,overlaps,resolveAuto,pt} from "./model";
import type {ArticleBoxModel} from "@/types/editor";
import type {SandboxDocument,SandboxElement} from "./types";

const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,Math.max(min,max)));
const bottom=(b:ArticleBoxModel)=>b.y+b.height;
// Worker animation frames depend on a rendering surface and may never fire.
const yieldFrame=()=>new Promise<void>(resolve=>typeof window!=="undefined"&&typeof requestAnimationFrame==="function"?requestAnimationFrame(()=>resolve()):setTimeout(resolve,0));
function requiredHeight(r:SemanticRegion,copy:string){const style=printRegionStyle(r.style),m=measureParagraph({text:copy,...style,width:Math.max(1,r.width-r.padding*2)/(r.style.textWidth/100),maxLines:10000});return Math.max(r.padding*2+1,regionLinePositions(m.wrappedLines,style).height+r.padding*2);}
export function nearestClearRect(area:ArticleBoxModel,b:ArticleBoxModel,obstacles:ArticleBoxModel[],gap=3):ArticleBoxModel|undefined{
 const xs=[clamp(b.x,area.x,area.x+area.width-b.width),area.x,area.x+area.width-b.width,...obstacles.flatMap(o=>[o.x+o.width+gap,o.x-b.width-gap])];
 const ys=[clamp(b.y,area.y,bottom(area)-b.height),area.y,bottom(area)-b.height,...obstacles.flatMap(o=>[bottom(o)+gap,o.y-b.height-gap])];
 return [...new Set(xs)].flatMap(x=>[...new Set(ys)].map(y=>({...b,x,y}))).filter(r=>contains(area,r)&&!obstacles.some(o=>overlaps({x:r.x-gap+.01,y:r.y-gap+.01,width:r.width+2*(gap-.01),height:r.height+2*(gap-.01)},o))).sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y))[0];
}
/** Repairs semantic regions, then asks the unchanged native compositor to wrap
 * the body around the repaired packages. No text or asset is discarded. */
export async function repairPageComposition(input:SandboxDocument){
 let d=input;const actions:string[]=[],originalFonts=new Map<string,number>(),cache:SandboxSampleCache=new Map();
 for(let pass=0;pass<5;pass++){
  let changed=false;let runtime;try{runtime=compileLayout(d,undefined,{allowLayoutErrors:true});}catch{break;}
  for(const slot of runtime.slots){
   const e=d.elements.find(e=>e.id===slot.id)!,binding=d.editorial?.assignments[e.id];if(!binding||e.locked||isNewsLink(e))continue;
   await yieldFrame();const item=composeCachedBoundArticle(slot,binding,cache),bad=item.regionIssues?.length||item.overset||item.quality.flags.some(f=>f!=="BODY_UNDERFILLED");if(!bad||!item.regions)continue;
   let model=structuredClone(item.regions),r=model.regions;const h=e.bounds.height,w=e.bounds.width,p=resolveAuto(e.article!.padding,pt(1.5));
   for(const key of ["headline","subheadline"] as const){const old=r[key];if(!old?.visible)continue;
    const tooLarge=key==="subheadline"&&!!r.headline?.visible&&old.style.fontSize>=r.headline.style.fontSize;
    const invalid=old.x<0||old.x+old.width>w+.1||old.y<0||old.y+old.height>h+.1||item.layout[key].overflow||tooLarge;
    if(invalid){const next={...old,x:clamp(old.x,0,w-10),y:clamp(old.y,0,Math.max(0,h-20)),width:Math.max(10,Math.min(old.width,w-clamp(old.x,0,w-10))),anchor:"TOP" as const};
     if(tooLarge)next.style={...next.style,fontSize:Math.max(6,Math.min(next.style.fontSize,r.headline!.style.fontSize*.72))};
     if(item.layout[key].overflow||old.y<0||old.y+old.height>h+.1||tooLarge){next.heightMode="AUTO";next.autoFit=true;if(key==="headline")next.maxLines="auto";else next.maxLines=next.preferredLines=1;next.height=requiredHeight(next,regionCopy(binding,key));}
     const previous=model;model=linkHeadlineBody({...model,regions:{...r,[key]:next}},previous);r=model.regions;
    }
   }
   const upper=Math.max(0,...[r.headline,r.subheadline].filter((a):a is SemanticRegion=>!!a?.visible).map(bottom));
   const body=r.body;if(body){const y=body.yMode==="AUTO"||body.y<upper?upper+1.5:Math.min(body.y,h-12);r.body={...body,x:clamp(body.x,0,w-20),y,width:Math.min(body.width,w-clamp(body.x,0,w-20)),height:Math.max(body.padding*2+1,h-y-Math.min(p,3))};}
   const photo=d.elements.find(p=>p.image?.ownerArticleId===e.id&&!p.hidden),image=item.layout.image;
   if(photo&&!photo.locked&&item.quality.flags.includes("IMAGE_COLLISION")){
    const clearance={...photo.image!.clearance};for(const key of ["top","right","bottom","left"] as const)clearance[key]=Math.min(12,Math.max(6,resolveAuto(clearance[key],pt(1.2))+2));
    if(!equal(clearance,photo.image!.clearance)){d={...d,elements:d.elements.map(p=>p.id===photo.id?{...p,image:{...p.image!,clearance}}:p)};changed=true;actions.push(`${e.name}: cleared body text from the photo edges.`);}
   }
   const captionIssue=(item.regionIssues??[]).some(i=>[i.region,i.other].some(k=>["caption","photoCredit","source","byline"].includes(k??"")));
   if(photo&&image&&captionIssue&&!photo.locked){
    const minY=upper+1.5,byline=r.byline?.visible?r.byline.height+2:0,bodySpace=Math.min(24,(r.body?.style.fontSize??10)*2),gap=resolveAuto(photo.image!.captionGap,pt(.5));
    let width=Math.min(image.width,w-p*2),height=image.height;
    const labels=(["caption","photoCredit","source"] as const).filter(k=>r[k]?.visible&&regionCopy(binding,k));
    const labelHeight=()=>labels.reduce((sum,k)=>sum+requiredHeight({...r[k]!,width},regionCopy(binding,k))+1,0)+(labels.length?gap:0);
    const available=Math.max(0,h-Math.min(p,3)-byline-bodySpace-minY-labelHeight());
    if(!photo.sizeLocked)height=Math.min(height,available);
    if(height>=16&&height<=available+.1){
     const local={x:clamp(image.x,p,w-width-p),y:clamp(image.y,minY,h-Math.min(p,3)-byline-bodySpace-labelHeight()-height),width,height};
     const bounds={...local,x:e.bounds.x+local.x,y:e.bounds.y+local.y};
     if(!equal(photo.bounds,bounds)){d={...d,elements:d.elements.map(p=>p.id===photo.id?{...p,bounds}:p)};changed=true;}
     let y=local.y+height+gap;for(const k of labels){const old=r[k]!,next={...old,x:local.x,y,width,height:requiredHeight({...old,width},regionCopy(binding,k)),xMode:"AUTO" as const,yMode:"AUTO" as const,widthMode:"AUTO" as const,heightMode:"AUTO" as const,maxLines:"auto" as const,preferredLines:"auto" as const,anchor:"TOP" as const};r[k]=next;y+=next.height+1;}
     model.referenceImage=local;
     if(r.byline?.visible)r.byline={...r.byline,yMode:"AUTO",heightMode:"AUTO"};
    }
   }
   for(const key of ["byline","kicker","strap","bulletin"] as RegionKind[]){let v=r[key];if(!v?.visible)continue;
    const badRegion=(item.regionIssues??[]).some(i=>i.region===key||i.other===key);if(!badRegion)continue;
    v={...v,x:clamp(v.x,0,w-10),width:Math.min(v.width,w-clamp(v.x,0,w-10)),anchor:"TOP"};
    if(key!=="bulletin")v={...v,height:requiredHeight(v,regionCopy(binding,key)),heightMode:"AUTO"};
    if(key==="byline"){v.yMode="AUTO";v.heightMode="AUTO";v.y=r.body?.y??upper+2;}
    else {const area={x:0,y:upper+2,width:w,height:Math.max(1,h-upper-2)},obstacles=[item.layout.image,item.layout.caption?.textBlock,item.layout.byline.text?item.layout.byline:null].filter((v):v is NonNullable<typeof v>=>!!v);const free=nearestClearRect(area,v,obstacles);if(free)v={...v,...free};}
    r[key]=v;
   }
   if(item.overset&&r.body){const b=r.body,initial=originalFonts.get(e.id)??b.style.fontSize;originalFonts.set(e.id,initial);const size=Math.max(Math.min(initial,8),initial*.85,b.style.fontSize*.95);if(size<b.style.fontSize-.01)r.body={...b,style:{...b.style,fontSize:size}};}
   const next={...e,article:{...e.article!,regions:model}};
   if(!equal(e.article!.regions,model)){d={...d,elements:d.elements.map(p=>p.id===e.id?next:p)};changed=true;actions.push(`${e.name}: fitted its text, caption and photo package.`);}
  }
  // Manual text components use their measured dimensions. Attached captions
  // follow their photo; movable facts/photos choose the nearest free rectangle.
  for(const e of [...d.elements])if(e.text&&!e.semantic&&!e.hidden&&!e.locked){
   await yieldFrame();let next=e,result=composeSandboxText(next);if(!result.overflow)continue;
   if(e.text.news){
    let n=normaliseTextBoxNews(next);const locked=n.parts.filter(p=>p.locked).map(p=>p.id);let columns=n.columns;while(columns>1&&!textBoxColumnAvailable(next,columns,n.gutter))columns--;n={...n,columns};
    for(const p of n.parts)if(!p.locked&&["headline","subheadline","fact"].includes(p.kind)&&result.issues.some(i=>i.startsWith(p.kind+":")))p.region={...p.region,heightMode:"AUTO",anchor:"TOP"};
    next=updateTextBoxNews(next,n);result=composeSandboxText(next);const padding=next.text!.region.padding,area={x:padding,y:result.bodyTop,width:next.bounds.width-2*padding,height:next.bounds.height-result.bodyTop-padding},occupied:ArticleBoxModel[]=[];
    for(const p of n.parts.filter(p=>["image","fact"].includes(p.kind))){
     const actual=result.resolved.find(r=>r.id===p.id);if(!actual)continue;let b={...actual.region};
     let caption=result.resolved.find(r=>r.id===p.id+":caption")?.region;
     if(!p.locked&&p.image?.captionEnabled&&p.image.caption){p.image={...p.image,captionRegion:{...p.image.captionRegion,heightMode:"AUTO",maxLines:"auto",anchor:"TOP"}};next=updateTextBoxNews(next,n);result=composeSandboxText(next);caption=result.resolved.find(r=>r.id===p.id+":caption")?.region;}
     const captionHeight=caption?caption.height+1.5:0;
     if(!p.locked&&p.image&&b.height+captionHeight>area.height&&area.height-captionHeight>=16){p.region={...p.region,height:area.height-captionHeight,heightMode:"MANUAL"};b.height=p.region.height;}
     const packageBox={...b,height:b.height+captionHeight};const valid=contains(area,packageBox)&&!occupied.some(o=>overlaps(packageBox,o));
     if(!valid&&!locked.includes(p.id)){const obstacles=[...occupied,...n.parts.filter(a=>a.locked&&a.id!==p.id).flatMap(a=>{const r=result.resolved.find(r=>r.id===a.id);return r?[r.region]:[];})],free=nearestClearRect(area,packageBox,obstacles);if(free){p.region={...p.region,x:free.x,y:free.y-result.bodyTop,xMode:"MANUAL",yMode:"MANUAL"};packageBox.x=free.x;packageBox.y=free.y;}}
     occupied.push(packageBox);
    }
    next=updateTextBoxNews(next,n);
   }
   result=composeSandboxText(next);
   if(result.overflow&&result.issues.some(i=>i.startsWith("Body text exceeds"))||!e.text.news&&result.overflow){
    const initial=originalFonts.get(e.id)??e.text.region.style.fontSize;originalFonts.set(e.id,initial);const r=next.text!.region,size=Math.max(Math.min(initial,8),initial*.85,r.style.fontSize*.95);if(size<r.style.fontSize-.01)next={...next,text:{...next.text!,region:{...r,style:{...r.style,fontSize:size}}}};
   }
   if(!equal(e,next)){d={...d,elements:d.elements.map(p=>p.id===e.id?next:p)};changed=true;actions.push(`${e.name}: fitted its manual text and attached components.`);}
  }
  if(!changed)break;
 }
 const issues:string[]=[];
 try{for(const slot of compileLayout(d,undefined,{allowLayoutErrors:true}).slots){const binding=d.editorial?.assignments[slot.id];if(!binding)continue;await yieldFrame();const item=composeCachedBoundArticle(slot,binding,cache);issues.push(...(item.regionIssues??[]).map(i=>`${item.story.name}: ${i.message}`));const flags=item.quality.flags.filter(f=>f!=="BODY_UNDERFILLED");if(item.overset||flags.length)issues.push(`${item.story.name}: ${flags.join(", ")||"body overflow"}. More article space or a shorter page copy is needed; all source text is retained.`);}
 for(const e of d.elements)if(e.text&&!e.semantic&&!e.hidden){const result=composeSandboxText(e);if(result.overflow)issues.push(...(result.issues.length?result.issues:["Body text exceeds this box. More space or a shorter page copy is needed; all source text is retained."]).map(i=>`${e.name}: ${i}`));}}
 catch(error){issues.push((error as Error).message);}
 return {document:d,actions:[...new Set(actions)],issues:[...new Set(issues)]};
}
