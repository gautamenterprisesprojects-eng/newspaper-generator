import type {ArticleBoxModel} from "@/types/editor";
import type {SandboxDocument,SandboxElement} from "./types";
import type {ArticleRegions} from "./regions";
import {pt,resolveAuto} from "./model";
export function sandboxBodyColumns(owner:SandboxElement,pageGutter:number,model?:ArticleRegions){
 const a=owner.article;if(!a)return[];const r=(model??a.regions)?.regions.body,scale=(r?.style.textWidth??100)/100,count=r?.columns??a.columns,padding=(r?.padding??resolveAuto(a.padding,pt(1.5)))*scale,gutter=resolveAuto(r?.gutter??a.gutter,pageGutter),x=owner.bounds.x+(r?.x??0)+padding,width=r?.width??owner.bounds.width,cell=(width-padding*2-(count-1)*gutter)/count;
 return Array.from({length:count},(_,i)=>({x:x+i*(cell+gutter),width:cell}));
}
export function snapSandboxPhoto(document:SandboxDocument,element:SandboxElement,bounds:ArticleBoxModel,tolerance:number,resize=false,model?:ArticleRegions,anchor?:string){
 if((!element.image&&element.kind!=="artwork")||tolerance<=0)return bounds;const ownerId=element.image?.ownerArticleId??element.ownerArticleId,owner=document.elements.find(e=>e.id===ownerId&&e.article)??document.elements.find(e=>e.article&&!e.hidden&&bounds.x+bounds.width/2>=e.bounds.x&&bounds.x+bounds.width/2<=e.bounds.x+e.bounds.width&&bounds.y+bounds.height/2>=e.bounds.y&&bounds.y+bounds.height/2<=e.bounds.y+e.bounds.height);if(!owner)return bounds;const columns=sandboxBodyColumns(owner,document.pageMaster.gutter*72,model),edges=columns.flatMap(c=>[c.x,c.x+c.width]);
 const nearest=(v:number)=>edges.reduce((best,x)=>Math.abs(x-v)<Math.abs(best-v)?x:best,Infinity),left=nearest(bounds.x),right=nearest(bounds.x+bounds.width);
 if(!resize){const dl=left-bounds.x,dr=right-bounds.x-bounds.width,dx=Math.abs(dl)<=Math.abs(dr)?dl:dr;return Math.abs(dx)<=tolerance?{...bounds,x:bounds.x+dx}:bounds;}
 const movingLeft=anchor?anchor.includes("left"):Math.abs(bounds.x-element.bounds.x)>.01;let x=bounds.x,width=bounds.width;
 if(anchor?.includes("right")){x=element.bounds.x;width=bounds.x+bounds.width-x;}
 if(anchor?.includes("left"))width=element.bounds.x+element.bounds.width-x;
 if(movingLeft&&Math.abs(left-x)<=tolerance){width+=x-left;x=left;}
 if(!movingLeft&&Math.abs(right-x-width)<=tolerance)width=right-x;
 return width>=pt(2)?{...bounds,x,width}:bounds;
}
export function initialSandboxPhoto(owner:SandboxElement,pageGutter:number,at?:{x:number;y:number},model?:ArticleRegions):ArticleBoxModel{
 const cols=sandboxBodyColumns(owner,pageGutter,model),column=at?cols.reduce((best,c)=>Math.abs(c.x-at.x)<Math.abs(best.x-at.x)?c:best,cols[0]):cols[0],body=(model??owner.article?.regions)?.regions.body;
 return {x:column?.x??owner.bounds.x,y:at?.y??owner.bounds.y+(body?.y??Math.min(pt(30),owner.bounds.height*.28)),width:column?.width??owner.bounds.width,height:Math.min(pt(30),owner.bounds.height*.25)};
}
