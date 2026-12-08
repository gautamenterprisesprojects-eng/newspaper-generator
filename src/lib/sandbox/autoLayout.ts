import type { ArticleBoxModel } from "@/types/editor";
import type { SandboxDocument, SandboxElement } from "./types";
import { contentBounds, contains, createElement, geometry, overlaps, pt, resolveAuto } from "./model";

const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const finite=(n:number,fallback:number)=>Number.isFinite(n)?n:fallback;
// A portable neutral artwork swatch. It is a layout placeholder, never a news photograph.
export const PLACEHOLDER_PNG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADklEQVR4AWL6////fwAAAAD//w7I1cwAAAAGSURBVAMACgUD/9k79a8AAAAASUVORK5CYII=";
export function supplyArtwork(doc:SandboxDocument,element:SandboxElement) {
 if(element.kind!=="artwork"||element.assetId&&doc.assets[element.assetId])return;
 const id="sandbox-placeholder";
 doc.assets[id]={id,name:"Sample artwork — replace with your PNG/JPEG",mimeType:"image/png",dataUrl:PLACEHOLDER_PNG};element.assetId=id;
}
function fitColumns(e:SandboxElement,gap:number) {
 if(!e.article)return;
 const a=e.article;a.columns=clamp(Math.round(finite(a.columns,1)),1,8);
 const padding=clamp(resolveAuto(a.padding,pt(1.5)),0,Math.max(0,(e.bounds.width-pt(16))/2)),gutter=clamp(resolveAuto(a.gutter,gap),0,pt(6));
 if(a.padding!=="auto"||padding!==pt(1.5))a.padding=padding;
 if(a.gutter!=="auto"||gutter!==gap)a.gutter=gutter;
 while(a.columns>1&&(e.bounds.width-2*padding-(a.columns-1)*gutter)/a.columns<pt(20))a.columns--;
 while(a.columns<8&&(e.bounds.width-2*padding-(a.columns-1)*gutter)/a.columns>pt(80))a.columns++;
 a.headlineMaxLines=clamp(Math.round(finite(a.headlineMaxLines,3)),1,6);
}
function inside(bounds:ArticleBoxModel,area:ArticleBoxModel,margin=0):ArticleBoxModel {
 const width=clamp(finite(bounds.width,pt(45)),pt(1),Math.max(pt(1),area.width-margin*2));
 const height=clamp(finite(bounds.height,pt(30)),pt(.3),Math.max(pt(.3),area.height-margin*2));
 return {x:clamp(finite(bounds.x,area.x),area.x+margin,area.x+area.width-margin-width),y:clamp(finite(bounds.y,area.y),area.y+margin,area.y+area.height-margin-height),width,height};
}
/** Balanced newspaper bands tile the available rectangle; only gutters remain empty. */
function partition(area:ArticleBoxModel,count:number,gap:number,random?:()=>number):ArticleBoxModel[] {
 if(!count)return [];
 const rows=clamp(Math.round(Math.sqrt(count*area.height/area.width*.65)),1,count);
 const counts=Array.from({length:rows},(_,i)=>Math.floor(count/rows)+(i<count%rows?1:0));
 // A shorter top row creates room for a lead package.
 counts.sort((a,b)=>a-b);
 const weights=counts.map((_,i)=>random?(.9+random()*.25+(i===0?.1:0)):1),total=weights.reduce((a,b)=>a+b,0);
 const result:ArticleBoxModel[]=[];let y=area.y;
 counts.forEach((n,row)=>{const h=(area.height-gap*(rows-1))*weights[row]/total;const widths=Array.from({length:n},(_,i)=>random?(.9+random()*.3+(row===0&&i===0?.35:0)):1),sum=widths.reduce((a,b)=>a+b,0);let x=area.x;
  widths.forEach(w=>{const width=(area.width-gap*(n-1))*w/sum;result.push({x,y,width,height:h});x+=width+gap;});y+=h+gap;
 });return result;
}
function subtract(area:ArticleBoxModel,obstacle:ArticleBoxModel):ArticleBoxModel[] {
 if(!overlaps(area,obstacle))return [area];
 const x=Math.max(area.x,obstacle.x),y=Math.max(area.y,obstacle.y),right=Math.min(area.x+area.width,obstacle.x+obstacle.width),bottom=Math.min(area.y+area.height,obstacle.y+obstacle.height);
 return [{x:area.x,y:area.y,width:area.width,height:y-area.y},{x:area.x,y:bottom,width:area.width,height:area.y+area.height-bottom},{x:area.x,y,width:x-area.x,height:bottom-y},{x:right,y,width:area.x+area.width-right,height:bottom-y}].filter(r=>r.width>=pt(22)&&r.height>=pt(25));
}
export type AutoFitResult={document:SandboxDocument;changed:boolean;adjustments:number};
/** Repairs authoring geometry, not the server's trust checks. Locked frames are never moved. */
export function autoFitLayout(input:SandboxDocument,fillPage=true):AutoFitResult {
 const d=structuredClone(input),m=d.pageMaster;
 m.width=clamp(finite(m.width,13),4,60);m.height=clamp(finite(m.height,21),4,80);
 m.headerHeight=clamp(finite(m.headerHeight,.8),0,m.height/3);m.footerHeight=clamp(finite(m.footerHeight,.25),0,m.height/4);
 m.contentX=clamp(finite(m.contentX,.3),0,m.width-1);m.contentY=clamp(finite(m.contentY,m.headerHeight),m.headerHeight,m.height-m.footerHeight-1);
 m.contentWidth=clamp(finite(m.contentWidth,m.width-m.contentX-.3),1,m.width-m.contentX);
 m.contentHeight=clamp(finite(m.contentHeight,m.height-m.footerHeight-m.contentY),1,m.height-m.footerHeight-m.contentY);
 m.columns=clamp(Math.round(finite(m.columns,8)),1,8);m.gutter=clamp(finite(m.gutter,.12),0,Math.min(.25,m.contentWidth/(m.columns*3)));
 const area=contentBounds(d),page={x:0,y:0,width:m.width*72,height:m.height*72},gap=m.gutter*72;
 for(const e of d.elements)e.bounds=geometry(e.bounds);
 let articles=d.elements.filter(e=>e.article&&!e.hidden);
 if(!articles.length){const a=createElement("article",area,"lead");d.elements.unshift(a);articles=[a];}
 const byId=new Map(articles.map(e=>[e.id,e]));
 for(const e of articles){if(!e.article!.parentArticleId&&!e.locked)delete e.ownerArticleId;const seen=new Set([e.id]);let parent=e.article!.parentArticleId;while(parent){if(seen.has(parent)||!byId.has(parent)){if(!e.locked){delete e.article!.parentArticleId;delete e.article!.insetMode;delete e.ownerArticleId;}break;}seen.add(parent);parent=byId.get(parent)!.article!.parentArticleId;}}
 const roots=articles.filter(e=>!e.article!.parentArticleId).sort((a,b)=>a.article!.readingOrder-b.article!.readingOrder||a.bounds.y-b.bounds.y||a.bounds.x-b.bounds.x);
 for(const e of d.elements)if(e.image&&!byId.has(e.image.ownerArticleId)&&!e.locked){e.image.ownerArticleId=roots[0].id;e.ownerArticleId=roots[0].id;}
 const unlocked=roots.filter(e=>!e.locked&&!e.sizeLocked),locked=roots.filter(e=>e.locked||e.sizeLocked);
 const broken=roots.some(e=>!contains(area,e.bounds)||e.bounds.width<pt(22)||e.bounds.height<pt(25))||roots.some((e,i)=>roots.slice(i+1).some(x=>overlaps(e.bounds,x.bounds)));
 const before=new Map(d.elements.map(e=>[e.id,geometry(e.bounds)]));
 if(fillPage||broken){
  let spaces=[area];for(const e of locked)spaces=spaces.flatMap(s=>subtract(s,e.bounds));spaces.sort((a,b)=>b.width*b.height-a.width*a.height);
  if(spaces.length){
   const assignments=spaces.map(()=>0);for(let i=0;i<unlocked.length;i++){const index=spaces.reduce((best,s,j)=>s.width*s.height/(assignments[j]+1)>spaces[best].width*spaces[best].height/(assignments[best]+1)?j:best,0);assignments[index]++;}
   const cells=spaces.flatMap((s,i)=>partition(s,assignments[i],gap)).sort((a,b)=>a.y-b.y||a.x-b.x);unlocked.forEach((e,i)=>{if(cells[i])e.bounds=cells[i];});
  }
 }
 const placed=new Set<string>();
 const descendants=(parent:SandboxElement)=>{
  if(placed.has(parent.id))return;placed.add(parent.id);
  const children=articles.filter(e=>e.article!.parentArticleId===parent.id),b=parent.bounds;
  const childHeight=Math.min(pt(72),b.height*.55/Math.max(1,children.length));
  children.forEach((e,i)=>{if(!e.locked&&!e.sizeLocked){e.bounds={x:b.x+b.width*.38,y:b.y+b.height-pt(2)-(children.length-i)*(childHeight+pt(1)),width:b.width*.60,height:childHeight};delete e.ownerArticleId;}fitColumns(e,gap);descendants(e);});
  const ownBefore=before.get(parent.id)??b;
  for(const e of d.elements){if(e.article)continue;const owner=e.image?.ownerArticleId??e.ownerArticleId;if(owner!==parent.id)continue;
   if(!e.locked&&!e.sizeLocked){const old=before.get(e.id)??e.bounds;e.bounds=inside({x:b.x+(old.x-ownBefore.x)*b.width/Math.max(1,ownBefore.width),y:b.y+(old.y-ownBefore.y)*b.height/Math.max(1,ownBefore.height),width:old.width*b.width/Math.max(1,ownBefore.width),height:old.height*b.height/Math.max(1,ownBefore.height)},b,pt(2));
    if(e.image){const insetTop=children.length?Math.min(...children.map(c=>c.bounds.y)):b.y+b.height;const maxBottom=Math.min(b.y+b.height-pt(7),insetTop-pt(7));const top=b.y+Math.min(pt(30),b.height*.28);const h=Math.max(pt(3),Math.min(e.bounds.height,b.height*.3,maxBottom-top));e.bounds={x:b.x+b.width*.53,y:top,width:b.width*.44,height:h};e.image.captionGap=clamp(resolveAuto(e.image.captionGap,pt(.5)),0,pt(1));}
   }
  }
 };
 roots.forEach(e=>{fitColumns(e,gap);descendants(e);});
 for(const e of d.elements){
  if(!e.article&&!e.locked&&!e.sizeLocked){const owner=e.image?.ownerArticleId??e.ownerArticleId;if(owner&&!byId.has(owner)||e.image&&!owner){const root=roots[0];if(e.image)e.image.ownerArticleId=root.id;e.ownerArticleId=root.id;e.bounds=inside(e.bounds,root.bounds,pt(2));}else if(!owner)e.bounds=inside(e.bounds,page);}
  supplyArtwork(d,e);
 }
 const changed=JSON.stringify(d)!==JSON.stringify(input);return {document:d,changed,adjustments:d.elements.filter(e=>JSON.stringify(e.bounds)!==JSON.stringify(before.get(e.id))).length};
}
export function randomSandboxLayout(input:SandboxDocument,count:number,seed=Math.floor(Math.random()*0xffffffff)):SandboxDocument {
 if(!Number.isInteger(count)||count<8||count>16)throw new Error("Choose between 8 and 16 stories.");
 let state=seed>>>0;const random=()=>{state+=0x6d2b79f5;let n=state;n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296;};
 const d=autoFitLayout({...structuredClone(input),elements:[],assets:{}},false).document;d.elements=[];d.assets={};
 const area=contentBounds(d),gap=d.pageMaster.gutter*72,cells=partition(area,count-1,gap,random);
 const roots=cells.map((b,i)=>{const e=createElement("article",b,i===0?"lead":i%4===0?"feature":i%3===0?"brief":"standard");e.article!.readingOrder=i;e.article!.columns=clamp(Math.floor(b.width/pt(45)),1,3);e.article!.subheadline=i<3;e.article!.typography={headlineFontSize:i===0?25:19,bodyFontSize:10,bodyLineHeight:1.2};fitColumns(e,gap);return e;});
 d.elements.push(...roots);
 const parent=roots[0],b=parent.bounds,inset=createElement("article",{x:b.x+b.width*.53,y:b.y+b.height*.65,width:b.width*.44,height:b.height*.31},"inset");inset.article!.parentArticleId=parent.id;inset.article!.insetMode="cutIn";inset.article!.readingOrder=.5;inset.article!.columns=1;inset.article!.byline=false;inset.article!.typography={headlineFontSize:15,bodyFontSize:9,bodyLineHeight:1.2};d.elements.push(inset);
 roots.forEach((e,i)=>{if(i%3===2)return;const p=e.bounds,image=createElement("image",{x:p.x+p.width*.54,y:p.y+pt(28),width:p.width*.43,height:Math.min(pt(30),p.height*.25)},"standard",e.id);d.elements.push(image);});
 const panel=createElement("panel",geometry(b));panel.ownerArticleId=parent.id;panel.style.fill=random()>.5?"#f1eee5":"#eaf3f3";panel.zIndex=-1;d.elements.push(panel);
 const exclusion=createElement("exclusion",{x:b.x+pt(2),y:b.y+b.height-pt(9),width:pt(15),height:pt(5)},"standard",parent.id);d.elements.push(exclusion);
 const rule=createElement("rule",{x:area.x,y:area.y+area.height+pt(.5),width:area.width,height:pt(.3)});rule.style.borderWidth=pt(.2);d.elements.push(rule);
 const art=createElement("artwork",{x:area.x,y:Math.max(0,area.y-pt(9)),width:pt(18),height:pt(6)});supplyArtwork(d,art);d.elements.push(art);
 return autoFitLayout(d,false).document;
}
