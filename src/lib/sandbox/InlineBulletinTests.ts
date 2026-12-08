import {test} from "node:test";
import assert from "node:assert/strict";
import {createSandboxDocument,createElement} from "./model";
import {createSemanticChild} from "./semanticChildren";
import {followLinkedLabels} from "./linkedLabels";
import {inlineBulletMetrics,recoverPhotoBulletStack} from "./inlineBulletins";
import type {ArticleLayoutTextBlock} from "@/types/editor";
import {emptyHistory,recordLayout,stepHistory} from "./history";
import type {SandboxDocument} from "./types";

// Deliberately deterministic widths; browser QA separately uses installed
// newspaper fonts and the genuine Wizard capture for preview/PDF parity.
Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>({measureText:(s:string)=>({width:s.length*5,actualBoundingBoxAscent:0,actualBoundingBoxDescent:10})})})}});
function fixture(){
 const d=createSandboxDocument(),parent=createElement("article",{x:20,y:50,width:630,height:500});parent.article!.columns=5;parent.article!.gutter=5;
 const body=createSemanticChild("body",{x:25,y:100,width:620,height:440});body.ownerArticleId=parent.id;body.text!.region.columns=5;
 const byline=createSemanticChild("byline",{x:25,y:220,width:120,height:12});byline.ownerArticleId=parent.id;
 const points=[0,1,2].map((i)=>{const p=createSemanticChild("inlineSubheading",{x:25,y:100+i*35,width:120,height:32});p.ownerArticleId=parent.id;p.semantic!.sourceIndex=i;p.text!.copy="A long summary point with several words that wraps into multiple lines.";p.text!.region.style.fontSize=10;return p;});
 const dot={x:5,y:50,width:4.5,height:12,text:"\u2022",role:"byline-dot",style:{fontSize:10,fontFamily:"Arial",lineHeight:1.2,fill:"#111"}};
 const snap={baselineSlot:{width:630,height:500,article:{columns:5,regions:{regions:{body:{columns:5},byline:{x:5,y:170,width:120}}}},settings:{sandbox:{semanticFrame:{children:points.map(p=>({id:p.id,bounds:{...p.bounds,x:p.bounds.x-20,y:p.bounds.y-50}}))}}}},layout:{inlineSubheadline:points.map(p=>({text:p.text!.copy,lineBoxes:[{segments:[dot]}]}))}};
 d.elements=[parent,body,byline,...points];d.editorial={assignments:{[parent.id]:{generatedSnapshot:snap}}} as never;
 return {d,parent,body,byline,points};
}
function columns(d:SandboxDocument,n:number){const p=d.elements.find(e=>e.article)!;return followLinkedLabels(d,{...d,elements:d.elements.map(e=>e.id===p.id?{...e,article:{...e.article!,columns:n}}:e.semantic?.role==="body"?{...e,text:{...e.text!,region:{...e.text!.region,columns:n}}}:e)});}
test("imported bullet groups follow the first column, stack full wrapped points, and keep the byline below",()=>{
 let {d,parent,points,byline}=fixture();const source=JSON.stringify(d.editorial),styles=points.map(p=>p.text!.region.style);
 for(const n of [3,1,6,5]){
  d=columns(d,n);const group=points.map(p=>d.elements.find(e=>e.id===p.id)!),label=d.elements.find(e=>e.id===byline.id)!;
  for(let i=0;i<group.length;i++){assert.equal(group[i].bounds.width,(620-(n-1)*5)/n);assert.deepEqual(group[i].text!.region.style,styles[i]);if(i)assert.ok(group[i].bounds.y>=group[i-1].bounds.y+group[i-1].bounds.height+2);}
  assert.equal(label.bounds.y,group.at(-1)!.bounds.y+group.at(-1)!.bounds.height+3);assert.equal(JSON.stringify(d.editorial),source);
 }
});
test("custom widths, off-column points, and locked points do not get adopted into the automatic group",()=>{
 for(const edit of [(p:ReturnType<typeof fixture>["points"][number])=>p.bounds.width=90,(p:ReturnType<typeof fixture>["points"][number])=>p.bounds.x+=20,(p:ReturnType<typeof fixture>["points"][number])=>p.locked=true]){
  const {d,points}=fixture();edit(points[1]);const before=structuredClone(points),next=columns(d,3);assert.deepEqual(next.elements.filter(e=>e.semantic?.role==="inlineSubheading"),before);
 }
});
test("changing columns shares one undo operation and preserves the original source document",()=>{
 const {d}=fixture(),before=JSON.stringify(d),next=columns(d,3),history=recordLayout(emptyHistory(),d,next);assert.equal(JSON.stringify(d),before);assert.deepEqual(stepHistory(next,history).document,d);
});
test("a locked byline keeps its preceding point group in its authored positions",()=>{
 const {d,points,byline}=fixture();byline.locked=true;const next=columns(d,8);assert.deepEqual(next.elements.filter(e=>e.semantic?.role==="inlineSubheading"),points);assert.deepEqual(next.elements.find(e=>e.id===byline.id),byline);
});
test("bullet width measurement reserves a hanging indent and grows for narrow multi-line points",()=>{
 const {d,points,parent}=fixture(),dot=d.editorial!.assignments[parent.id].generatedSnapshot!.layout.inlineSubheadline![0].lineBoxes[0].segments![0],r=points[0].text!.region;
 const wide=inlineBulletMetrics({...r,width:300},points[0].text!.copy,dot),narrow=inlineBulletMetrics({...r,width:80},points[0].text!.copy,dot);assert.ok(wide.indent>dot.width);assert.ok(narrow.height>wide.height);
});
test("points and the byline use the free first-column strip beside a photo and follow back to narrower columns",()=>{
 const seed=fixture(),photo=createSemanticChild("image",{x:245,y:100,width:220,height:200});photo.image!.ownerArticleId=seed.parent.id;seed.d.elements.push(photo);
 let d=columns(seed.d,2);
 for(const e of d.elements.filter(e=>e.semantic?.role==="inlineSubheading"||e.semantic?.role==="byline"))assert.equal(e.bounds.width,218);
 d=columns(d,5);for(const e of d.elements.filter(e=>e.semantic?.role==="inlineSubheading"||e.semantic?.role==="byline"))assert.equal(e.bounds.width,120);
});
test("a proportional article resize rewraps and restacks the point group instead of scaling its row spacing",()=>{
 const {d,parent,points,byline}=fixture(),next={...d,elements:d.elements.map(e=>({...e,bounds:{x:20+(e.bounds.x-20)*.8,y:50+(e.bounds.y-50)*.6,width:e.bounds.width*.8,height:e.bounds.height*.6}}))};
 const out=followLinkedLabels(d,next),group=points.map(p=>out.elements.find(e=>e.id===p.id)!);
 for(let i=1;i<group.length;i++)assert.ok(group[i].bounds.y>=group[i-1].bounds.y+group[i-1].bounds.height+2);
 const label=out.elements.find(e=>e.id===byline.id)!;assert.equal(label.bounds.y,group.at(-1)!.bounds.y+group.at(-1)!.bounds.height+3);assert.equal(label.bounds.width,(620*.8-4*5)/5);
 assert.equal(out.elements.find(e=>e.id===parent.id)!.bounds.height,300);
});
function renderedPoints(){
 const style={fontFamily:"Arial",fontSize:10,lineHeight:1.2,fill:"#111"};return [130,157].map(y=>({x:5,y,width:120,height:24,text:"A complete wrapped point",style,wrappedLines:["A complete","wrapped point"],lineCount:2,overflow:false,lineBoxes:[{x:12,y,width:110,height:12,text:"A complete",style,segments:[{x:5,y,width:4.5,height:12,text:"\u2022",role:"byline-dot",style},{x:12,y,width:110,height:12,text:"A complete",style}]},{x:12,y:y+12,width:110,height:12,text:"wrapped point",style}]} as ArticleLayoutTextBlock));
}
test("headline reflow cannot move an authored below-photo bullet group into the photo or caption",()=>{
 const blocks=renderedPoints(),before=JSON.stringify(blocks),photo={x:5,y:100,width:200,height:100},out=recoverPhotoBulletStack(blocks,photo,photo,210,220)!;
 assert.equal(out.blocks[0].y,223);assert.equal(out.blocks[1].y,250);assert.equal(out.bylineY,277);assert.equal(out.blocks[0].lineBoxes[0].segments![0].y,223);assert.equal(out.blocks[0].lineBoxes[1].y,235);assert.equal(JSON.stringify(blocks),before);
});
test("intentional point overlays and photos in another column retain their authored arrangement",()=>{
 const blocks=renderedPoints(),photo={x:5,y:100,width:200,height:100};assert.equal(recoverPhotoBulletStack(blocks,photo,photo,140),undefined);assert.equal(recoverPhotoBulletStack(blocks,{...photo,x:200},photo,210),undefined);
});
test("directly positioning an automatic point preserves the manual position and opts out of automatic stacking",()=>{
 const seed=fixture(),d=columns(seed.d,3),p=d.elements.find(e=>e.id===seed.points[0].id)!,next={...d,elements:d.elements.map(e=>e.id===p.id?{...e,bounds:{...e.bounds,y:e.bounds.y+10}}:e)},out=followLinkedLabels(d,next),point=out.elements.find(e=>e.id===p.id)!;
 assert.equal(point.bounds.y,p.bounds.y+10);assert.equal(point.text!.region.heightMode,"MANUAL");
});


test("an attached below-photo group closes a header-induced gap and keeps the byline after its complete measured points",()=>{
 const blocks=renderedPoints().map((b,i)=>({...b,y:260+i*27,lineBoxes:b.lineBoxes.map(l=>({...l,y:l.y+130}))})),original=JSON.stringify(blocks),photo={x:5,y:100,width:200,height:100};
 const out=recoverPhotoBulletStack(blocks,photo,photo,210,220,true)!;
 assert.equal(out.blocks[0].y,223);assert.equal(out.blocks[1].y,250);assert.equal(out.bylineY,277);
 assert.equal(out.bylineY-out.blocks.at(-1)!.y-out.blocks.at(-1)!.height,3);assert.equal(JSON.stringify(blocks),original);
 for(let i=0;i<blocks.length;i++){assert.equal(out.blocks[i].text,blocks[i].text);assert.deepEqual(out.blocks[i].style,blocks[i].style);assert.equal(out.blocks[i].height,blocks[i].height);assert.equal(out.blocks[i].width,blocks[i].width);}
});

test("gap compaction does not adopt manual below-photo gaps, intentional overlays, or a photo in another column",()=>{
 const blocks=renderedPoints().map(b=>({...b,y:b.y+150})),photo={x:5,y:100,width:200,height:100};
 assert.equal(recoverPhotoBulletStack(blocks,photo,photo,210,220),undefined);
 assert.equal(recoverPhotoBulletStack(blocks,photo,photo,140,220,true),undefined);
 assert.equal(recoverPhotoBulletStack(blocks,{...photo,x:200},photo,210,220,true),undefined);
});


test("directly positioning an automatic byline opts out of photo-stack recovery without changing its points",()=>{
 const seed=fixture(),d=columns(seed.d,3),prior=d.elements.find(e=>e.id===seed.byline.id)!;
 prior.text!.region.heightMode="AUTO";
 const next={...d,elements:d.elements.map(e=>e.id===prior.id?{...e,bounds:{...e.bounds,y:e.bounds.y+15}}:e)},out=followLinkedLabels(d,next),label=out.elements.find(e=>e.id===prior.id)!;
 assert.equal(label.bounds.y,prior.bounds.y+15);assert.equal(label.text!.region.heightMode,"MANUAL");
 assert.deepEqual(out.elements.filter(e=>e.semantic?.role==="inlineSubheading"),d.elements.filter(e=>e.semantic?.role==="inlineSubheading"));
});
