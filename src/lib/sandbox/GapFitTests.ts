import {test} from "node:test";
import assert from "node:assert/strict";
import {fitLayoutGaps} from "./fitGaps";
import {contentBounds,createArticleGrid,createElement,createSandboxDocument,overlaps,pt} from "./model";
import {createRegion} from "./regions";
import {validateLayout} from "./validator";
import {emptyHistory,recordLayout,stepHistory} from "./history";

function fixture(){const d=createSandboxDocument();d.elements=createArticleGrid(d,2,3);return d;}
test("Fit leaves an already fitted manual layout byte-for-byte unchanged",()=>{
 const d=fixture(),before=structuredClone(d),r=fitLayoutGaps(d);
 assert.equal(r.changed,false);assert.deepEqual(r.document,before);assert.deepEqual(d,before);
});
test("Fit closes horizontal, vertical and outer-edge mistakes without new rows or reordered stories",()=>{
 const d=fixture(),expected=structuredClone(d),gap=d.pageMaster.gutter*72;
 for(const e of d.elements){e.bounds.x+=3;e.bounds.y+=4;e.bounds.width-=8;e.bounds.height-=8;e.article!.columns=2;}
 d.guides=expected.elements.flatMap((e,i)=>[e.bounds.y,e.bounds.y+e.bounds.height].map((position,j)=>({id:`row-${i}-${j}`,axis:"y" as const,position})));
 const before=structuredClone(d),r=fitLayoutGaps(d);assert.equal(r.changed,true);assert.equal(r.adjustments,6);
 assert.ok(validateLayout(r.document).valid);assert.deepEqual(d,before);
 for(const [i,e]of r.document.elements.entries()){
  assert.equal(e.id,expected.elements[i].id);assert.deepEqual(e.article,before.elements[i].article);
  assert.ok(e.bounds.width>=before.elements[i].bounds.width&&e.bounds.height>=before.elements[i].bounds.height);
  assert.ok(e.bounds.x<=before.elements[i].bounds.x&&e.bounds.y<=before.elements[i].bounds.y);
 }
 const a=r.document.elements[0].bounds,b=r.document.elements[1].bounds,c=r.document.elements[2].bounds,area=contentBounds(d);
 assert.ok(Math.abs(b.x-a.x-a.width-gap)<.02);assert.ok(Math.abs(c.y-a.y-a.height-gap)<.02);
 assert.ok(Math.abs(a.x-area.x)<.02&&Math.abs(a.y-area.y)<.02);
 assert.ok(Math.abs(r.document.elements[5].bounds.y+r.document.elements[5].bounds.height-area.y-area.height)<.02);
 assert.equal(fitLayoutGaps(r.document).changed,false);
});
test("Fit preserves an asymmetric lead and stacked sidebar topology, colours and explicit columns",()=>{
 const d=fixture(),area=contentBounds(d),g=d.pageMaster.gutter*72;d.elements=[];
 const left=createElement("article",{x:area.x,y:area.y,width:area.width*.63-6,height:area.height},"lead");
 left.article!.columns=3;left.article!.appearance={backgroundColor:"#fff0dd",headlineColor:"#aa2233"};
 const x=area.x+area.width*.63+g;
 d.guides=[{id:"authored-lead-edge",axis:"x",position:area.x+area.width*.63}];
 d.elements=[left,...[0,1].map(i=>createElement("article",{x,y:area.y+i*(area.height+g)/2,width:area.x+area.width-x,height:(area.height-g)/2},"sidebar"))];
 const r=fitLayoutGaps(d);assert.ok(r.changed);assert.equal(r.document.elements.length,3);
 assert.equal(r.document.elements[0].bounds.height,area.height);assert.equal(r.document.elements[0].bounds.width,area.width*.63);
 assert.deepEqual(r.document.elements.map(e=>e.article),d.elements.map(e=>e.article));
 assert.deepEqual(r.document.elements.slice(1),d.elements.slice(1));assert.ok(validateLayout(r.document).valid);
});
test("Fit does not move or scale photographs, insets, artwork, text boxes, locks, header or other pages",()=>{
 const d=fixture(),p=d.elements[0];p.bounds.width-=7;p.bounds.height-=6;
 const child=createElement("article",{x:p.bounds.x+30,y:p.bounds.y+130,width:80,height:75},"inset");child.article!.columns=1;child.article!.parentArticleId=p.id;
 const image=createElement("image",{x:p.bounds.x+60,y:p.bounds.y+40,width:70,height:50},"standard",p.id);
 const text=createElement("text",{x:p.bounds.x+10,y:p.bounds.y+100,width:50,height:20});
 const art=createElement("panel",{...p.bounds});art.ownerArticleId=p.id;
 d.elements.push(child,image,text,art);d.elements[1].locked=true;d.elements[2].sizeLocked=true;
 const before=structuredClone(d),r=fitLayoutGaps(d);assert.ok(r.changed);
 for(const e of before.elements.filter(e=>!e.article||e.article.parentArticleId||e.locked||e.sizeLocked))assert.deepEqual(r.document.elements.find(x=>x.id===e.id),e);
 assert.deepEqual(r.document.pageMaster,before.pageMaster);assert.deepEqual(r.document.header,before.header);assert.deepEqual(r.document.editorial,before.editorial);
});
test("Fit retains large intentional vacant areas, and standalone text stops article expansion",()=>{
 const d=fixture();d.elements=d.elements.slice(0,1);d.elements[0].bounds.width-=pt(20);d.elements[0].bounds.height-=pt(20);
 assert.equal(fitLayoutGaps(d).changed,false);
 const e=d.elements[0],g=d.pageMaster.gutter*72;e.bounds.width=contentBounds(d).width-20;
 const text=createElement("text",{x:e.bounds.x+e.bounds.width+g,y:e.bounds.y,width:20-g,height:e.bounds.height});d.elements.push(text);
 const r=fitLayoutGaps(d);assert.equal(r.document.elements[0].bounds.width,e.bounds.width);assert.deepEqual(r.document.elements[1],text);
});
test("Fit keeps independent heading heights and manual formatting, while edge-aligned body takes added height",()=>{
 const d=fixture(),e=d.elements[0],before={...e.bounds};e.bounds.height-=8;e.bounds.width-=6;
 const headline={...createRegion({x:3,y:3,width:e.bounds.width-6,height:42}),heightMode:"MANUAL" as const};
 const body={...createRegion({x:3,y:50,width:e.bounds.width-6,height:e.bounds.height-53}),heightMode:"MANUAL" as const};
 const caption=createRegion({x:30,y:100,width:70,height:12});caption.xMode="MANUAL";caption.yMode="MANUAL";
 e.article!.regions={version:1,referenceWidth:e.bounds.width,autoStack:false,pushBody:false,regions:{headline,body,caption},defaults:structuredClone({headline,body,caption}),referenceImage:{x:30,y:60,width:70,height:40}};
 const r=fitLayoutGaps(d),next=r.document.elements[0];assert.equal(next.bounds.height,before.height);
 assert.equal(next.article!.regions!.regions.headline!.height,42);assert.equal(next.article!.regions!.regions.body!.height,body.height+8);
 assert.deepEqual(next.article!.regions!.regions.body!.style,body.style);assert.deepEqual(next.article!.regions!.regions.caption,caption);
 assert.deepEqual(next.article!.regions!.referenceImage,e.article!.regions!.referenceImage);
 assert.equal(fitLayoutGaps(r.document).changed,false);
 body.height-=60;e.article!.regions.regions.body=body;assert.equal(fitLayoutGaps(d).document.elements[0].article!.regions!.regions.body!.height,body.height);
});
test("Fit refuses invalid overlap instead of silently replacing the user's design; Undo restores a valid fit exactly",()=>{
 const d=fixture();d.elements[0].bounds.width-=5;const r=fitLayoutGaps(d),history=recordLayout(emptyHistory(),d,r.document);
 assert.deepEqual(stepHistory(r.document,history).document,d);
 d.elements[1].bounds={...d.elements[0].bounds};const invalid=fitLayoutGaps(d);assert.equal(invalid.blocked,true);assert.equal(invalid.changed,false);assert.deepEqual(invalid.document,d);
 const empty=createSandboxDocument();assert.equal(fitLayoutGaps(empty).blocked,true);assert.equal(empty.elements.length,0);
});
test("Fit is deterministic and collision-free across staggered and locked manual grids",()=>{
 for(let n=0;n<60;n++){
  const d=fixture();for(const [i,e]of d.elements.entries()){e.bounds.x+=(n+i)%4;e.bounds.y+=(n+2*i)%5;e.bounds.width-=6+(n+i)%3;e.bounds.height-=6+(n+i)%4;if((n+i)%7===0)e.locked=true;}
  const before=structuredClone(d),r=fitLayoutGaps(d);assert.deepEqual(fitLayoutGaps(d),r);assert.deepEqual(d,before);assert.ok(validateLayout(r.document).valid);
  assert.equal(fitLayoutGaps(r.document).changed,false);
  for(const [i,a]of r.document.elements.entries())for(const b of r.document.elements.slice(i+1))assert.equal(overlaps(a.bounds,b.bounds),false);
 }
});
