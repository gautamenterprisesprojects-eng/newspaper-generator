import {semanticFlowReservations} from "./semanticFlowReservations";
import type {ArticleLayout} from "@/types/editor";
import {reusableLayout} from "./client";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createElement,createSandboxDocument} from "./model";
import {createSemanticChild,reconcileSemanticParents,semanticRoles,semanticOwner,canonicalSummary} from "./semanticChildren";
import {compileLayout} from "./compiler";
import {parseSandboxDocument} from "./validator";
import {emptyHistory,recordLayout,stepHistory} from "./history";
import {applyElementBounds,linkedElementIds} from "./commands";
import {shapeExclusionBands,shapeFlowBands,shapeCommands,validateSandboxShape,croppedObjectShape} from "./shapeGeometry";
import {foregroundContour} from "./foregroundContour";
import type {LibraryStory} from "./newsLibrary";
const frame=()=>createElement("article",{x:30,y:80,width:450,height:600});
const doc=()=>({...createSandboxDocument(),elements:[]});
test("all semantic tools adopt one enclosing article without adding story slots",()=>{
 const d=doc(),parent=frame();const children=semanticRoles.map((role,i)=>createSemanticChild(role,{x:40,y:90+i*35,width:190,height:40}));
 const grouped=reconcileSemanticParents({...d,elements:[parent,...children]});
 assert.ok(grouped.elements.slice(1).every(e=>semanticOwner(e)===parent.id));
 const runtime=compileLayout(grouped);assert.equal(runtime.slots.length,1);
 assert.deepEqual(runtime.slots[0].settings.sandbox.semanticFrame!.children.map(c=>c.role),[...semanticRoles]);
 assert.deepEqual(runtime.slots[0].article.regions?.regions.headline&&{width:runtime.slots[0].article.regions.regions.headline.width,height:runtime.slots[0].article.regions.regions.headline.height},{width:190,height:40});
});
test("frame created around existing children adopts them in one reversible commit",()=>{
 const child=createSemanticChild("headline",{x:40,y:90,width:250,height:45}),before={...doc(),elements:[child]},parent=frame();
 const after=reconcileSemanticParents({...before,elements:[child,parent]},new Set([parent.id]));
 assert.equal(semanticOwner(after.elements[0]),parent.id);
 const history=recordLayout(emptyHistory(),before,after),undo=stepHistory(after,history);assert.deepEqual(undo.document,before);assert.deepEqual(stepHistory(undo.document,undo.history,true).document,after);
});
test("border contact and ambiguous frames do not capture unrelated boxes",()=>{
 const a=frame(),b={...frame(),bounds:{...a.bounds,x:400}},child=createSemanticChild("body",{x:450,y:100,width:25,height:40});
 let d=reconcileSemanticParents({...doc(),elements:[a,b,child]});assert.equal(semanticOwner(d.elements[2]),undefined);
 child.ownerArticleId=a.id;d=reconcileSemanticParents({...doc(),elements:[a,b,child]});assert.equal(semanticOwner(d.elements[2]),a.id);
 const touching=createSemanticChild("headline",{x:480,y:80,width:80,height:40});assert.equal(semanticOwner(reconcileSemanticParents({...doc(),elements:[a,touching]}).elements[1]),undefined);
});
test("a committed move re-parents and a group move translates linked children",()=>{
 const a=frame(),b={...frame(),bounds:{...a.bounds,x:510,width:350}},child=createSemanticChild("headline",{x:45,y:95,width:240,height:45});child.ownerArticleId=a.id;
 const d={...doc(),elements:[a,b,child]},moved=applyElementBounds(d,new Map([[child.id,{...child.bounds,x:530}]]));
 assert.equal(semanticOwner(moved.elements[2]),a.id);assert.equal(semanticOwner(reconcileSemanticParents(moved,new Set([child.id])).elements[2]),b.id);
 assert.ok(linkedElementIds(d,[a.id]).has(child.id));const translated=applyElementBounds(d,new Map([[a.id,{...a.bounds,x:a.bounds.x+10,y:a.bounds.y+15}]]));assert.equal(translated.elements[2].bounds.x,child.bounds.x+10);assert.equal(translated.elements[2].bounds.y,child.bounds.y+15);
});
test("roles, independent geometry and ownership survive JSON and layout compilation",()=>{
 const parent=frame(),head=createSemanticChild("headline",{x:38,y:90,width:330,height:36}),body=createSemanticChild("body",{x:45,y:180,width:400,height:450});
 const d=reconcileSemanticParents({...doc(),elements:[parent,head,body]});const parsed=parseSandboxDocument(JSON.parse(JSON.stringify(d)));
 const r=compileLayout(parsed).slots[0].article.regions!;assert.equal(r.semanticIndependent,true);assert.equal(r.regions.headline!.width,330);assert.equal(r.regions.body!.width,400);assert.equal(r.regions.body!.height,450);assert.equal(r.regions.headline!.height,36);
});
test("canonical summary prioritises human copy and reuses stored generated tiers",()=>{
 const s={id:"same-story",language:"english",headline:"Title",body:"Full body.",shortBody:"Stored concise canonical summary.",summary:["First verified highlight.","Second verified highlight."],editorSummary:"Human summary."} as LibraryStory&{editorSummary?:string};
 assert.equal(canonicalSummary(s,"english"),"Human summary.");delete s.editorSummary;assert.equal(canonicalSummary(s,"english"),"First verified highlight. Second verified highlight.");s.summary=[];assert.equal(canonicalSummary(s,"english"),s.shortBody);
});
test("circular and rounded exclusions have curved scanline extents and shared curved paths",()=>{
 const b={x:20,y:30,width:120,height:120},circle=shapeExclusionBands(b,{mode:"circle",padding:0});
 assert.ok(circle[0].width<circle[Math.floor(circle.length/2)].width/2);assert.ok(circle.length>20);assert.equal(shapeCommands(b,{mode:"circle"}).filter(p=>p.op==="C").length,4);
 const round=shapeExclusionBands(b,{mode:"rounded",radius:20,padding:0});assert.ok(round[0].x>b.x);assert.equal(round[Math.floor(round.length/2)].width,120);
});
for(const transparent of [true,false])test(`${transparent?"transparent":"white-background"} object contour avoids noise and follows the object`,()=>{
 const w=80,h=80,data=new Uint8ClampedArray(w*h*4);for(let p=0;p<w*h;p++){data[p*4]=255;data[p*4+1]=255;data[p*4+2]=255;data[p*4+3]=transparent?0:255;}
 for(let y=8;y<72;y++)for(let x=0;x<w;x++)if(Math.abs(x-40)<8+y/5){const i=(y*w+x)*4;data[i]=40;data[i+1]=70;data[i+2]=140;data[i+3]=255;}
 data[0]=0;data[1]=0;data[2]=0;data[3]=255;
 const c=foregroundContour(data,w,h,"a".repeat(64),20);assert.ok(c);assert.ok(c.points.length<160);validateSandboxShape({mode:"object",contour:c});
 const bands=shapeExclusionBands({x:0,y:0,width:200,height:200},{mode:"object",padding:4,contour:c});assert.ok(bands[0].width<bands.at(-1)!.width);assert.ok(bands[0].x>4);
});
test("undetectable masks fail safely to rectangular flow",()=>{
 const rgba=new Uint8ClampedArray(40*40*4).fill(255);assert.equal(foregroundContour(rgba,40,40,"a".repeat(64)),undefined);
 assert.deepEqual(shapeExclusionBands({x:0,y:0,width:100,height:50},{mode:"object",padding:2}),[{x:-2,y:-2,width:104,height:54}]);
 assert.throws(()=>validateSandboxShape({mode:"circle",padding:Infinity}),/Invalid/);
});

test("cached object geometry follows committed picture crop without changing its source mask",()=>{
 const c={version:1 as const,sourceHash:"a".repeat(64),width:80,height:80,confidence:.98,points:[{x:.4,y:.2},{x:.6,y:.2},{x:.6,y:.8},{x:.4,y:.8}],bands:[{y:.2,height:.6,left:.4,right:.6}]};
 const shape={mode:"object" as const,contour:c},b={x:0,y:0,width:200,height:200},next=croppedObjectShape(shape,b,{zoom:2,x:30,y:0});
 assert.equal(croppedObjectShape(shape,b,{zoom:1,x:0,y:0}),shape);assert.ok(Math.abs(next.contour!.points[0].x-.45)<.00001);assert.equal(shape.contour.points[0].x,.4);validateSandboxShape(next);
});
test("a shaped legacy story photograph opts into shared Wizard geometry",()=>{
 const parent=frame(),photo=createElement("image",{x:250,y:250,width:120,height:120});photo.image={ownerArticleId:parent.id,purpose:"story",wrap:"newspaper",clearance:{top:0,left:0,right:0,bottom:0},caption:false,captionGap:0};photo.shape={mode:"circle"};
 const slot=compileLayout({...doc(),elements:[parent,photo]}).slots[0];assert.equal(slot.settings.sandbox.semanticFrame!.children.length,0);assert.equal(slot.settings.sandbox.imageShape!.mode,"circle");
});

test("My Layouts templates retain roles but omit page-specific field copy and photo masks",()=>{
 const parent=frame(),head=createSemanticChild("headline",{x:40,y:90,width:200,height:40});head.ownerArticleId=parent.id;head.semantic!.override="Private edited story";head.text!.copy="Private edited story";
 const page={...doc(),elements:[parent,head]},template=reusableLayout(page);
 assert.equal(template.elements[1].text!.copy,"");assert.equal(template.elements[1].semantic!.override,undefined);assert.equal(page.elements[1].semantic!.override,"Private edited story");assert.equal(template.elements[1].ownerArticleId,parent.id);
});


test("curved flow reserves complete non-overlapping line rows instead of unusable scan slivers",()=>{
 const bounds={x:80,y:235,width:120,height:120},shape={mode:"circle" as const,padding:4};
 const rows=shapeFlowBands(bounds,shape,13.2,92),scan=shapeExclusionBands(bounds,shape);
 assert.ok(rows.length>4);assert.ok(rows.every(r=>r.height===14));
 assert.ok(rows[0].width<rows[Math.floor(rows.length/2)].width);
 for(let i=1;i<rows.length;i++)assert.equal(rows[i-1].y+rows[i-1].height,rows[i].y);
 for(const band of scan)for(const row of rows)if(band.y<row.y+row.height&&band.y+band.height>row.y){assert.ok(row.x<=band.x+.00001);assert.ok(row.x+row.width>=band.x+band.width-.00001);}
 const parent=frame(),body=createSemanticChild("body",{x:40,y:160,width:400,height:450}),photo=createSemanticChild("image",{x:110,y:250,width:120,height:120});
 body.text!.region.style.fontSize=13;body.text!.region.style.lineSpacing=1.2;photo.shape=shape;
 const slot=compileLayout(reconcileSemanticParents({...doc(),elements:[parent,body,photo]})).slots[0];
 assert.ok(slot.settings.reservedRegions!.every(r=>r.height===16));
});


test("shape flow follows native Indic leading and retains unrelated reserved rectangles",()=>{
 const parent=frame(),body=createSemanticChild("body",{x:40,y:160,width:400,height:450}),photo=createSemanticChild("image",{x:110,y:250,width:120,height:120}),ex=createSemanticChild("exclusion",{x:300,y:380,width:80,height:80});photo.shape={mode:"circle",padding:4};ex.shape={mode:"rounded",radius:16};
 const slot=compileLayout(reconcileSemanticParents({...doc(),elements:[parent,body,photo,ex]})).slots[0];
 const unaffected={x:45,y:500,width:20,height:45};slot.settings.reservedRegions!.push(unaffected);
 const base={body:{columns:[{lines:[{height:17,style:{fontSize:11}}]}]}} as unknown as ArticleLayout;
 const rows=semanticFlowReservations(slot,slot.article.regions!.regions.body!,base,"Stored Hindi body.");
 assert.ok(rows.includes(unaffected));assert.ok(rows.filter(r=>r!==unaffected).every(r=>r.height===17));
 assert.equal(slot.settings.sandbox.semanticFrame!.children.find(c=>c.role==="exclusion")!.shape!.mode,"rounded");
});


test("automatic transparent-space detection never removes an opaque white background",()=>{
 const width=40,height=40,pixels=new Uint8ClampedArray(width*height*4).fill(255);
 for(let y=8;y<32;y++)for(let x=12;x<28;x++){const i=(y*width+x)*4;pixels[i]=20;pixels[i+1]=70;pixels[i+2]=140;}
 assert.ok(foregroundContour(pixels,width,height,"a".repeat(64),20));
 assert.equal(foregroundContour(pixels,width,height,"a".repeat(64),20,true),undefined);
 for(let p=0;p<width*height;p++)if(pixels[p*4]===255)pixels[p*4+3]=0;
 assert.ok(foregroundContour(pixels,width,height,"a".repeat(64),20,true));
});

test("transparent masks reclaim frame whitespace and remain intersected with rounded and circular clipping",()=>{
 const contour={version:1 as const,sourceHash:"a".repeat(64),width:80,height:80,confidence:.98,points:[{x:0,y:0},{x:.8,y:0},{x:.8,y:.2},{x:0,y:.2}],bands:[{y:0,height:.1,left:0,right:.8},{y:.1,height:.1,left:0,right:.8}]};
 const b={x:0,y:0,width:100,height:100},rect=shapeExclusionBands(b,{mode:"rectangle",contour,padding:0}),round=shapeExclusionBands(b,{mode:"rounded",radius:40,contour,padding:0}),circle=shapeExclusionBands(b,{mode:"circle",contour,padding:0});
 assert.equal(rect[0].width,80);assert.ok(round[0].x>0);assert.ok(circle[0].x>round[0].x);assert.ok(round[0].x+round[0].width<=80);assert.ok(circle[0].x+circle[0].width<=80);
 const rows=shapeFlowBands(b,{mode:"rectangle",contour,padding:0},12,0);assert.ok(rows.length>1);assert.ok(rows.every(r=>r.width===80));
});

test("transparent rectangle runaround opts into contour bands while a visible border or explicit rectangle wrap stays a boundary",()=>{
 const parent=frame(),photo=createSemanticChild("image",{x:100,y:200,width:120,height:140});photo.image!.ownerArticleId=parent.id;photo.shape={mode:"rectangle",contour:{version:1,sourceHash:"a".repeat(64),width:80,height:80,confidence:.98,points:[{x:.4,y:.2},{x:.6,y:.2},{x:.6,y:.8},{x:.4,y:.8}],bands:[{y:.2,height:.6,left:.4,right:.6}]}};
 const d={...doc(),elements:[parent,photo]};let slot=compileLayout(d).slots[0];assert.equal(slot.settings.sandbox.imageFlowBands,true);assert.equal(slot.settings.sandbox.wrap,"none");assert.ok(slot.settings.reservedRegions!.length>0);
 photo.style.borderWidth=.5;slot=compileLayout(d).slots[0];assert.equal(slot.settings.sandbox.imageFlowBands,false);assert.equal(slot.settings.sandbox.imageShape!.contour,undefined);
 photo.style.borderWidth=0;photo.image!.wrap="rectangular";slot=compileLayout(d).slots[0];assert.equal(slot.settings.sandbox.imageFlowBands,false);
 photo.image!.wrap="none";slot=compileLayout(d).slots[0];assert.equal(slot.settings.sandbox.imageFlowBands,false);assert.equal(slot.settings.sandbox.wrap,"none");
});

test("automatic alpha contours retain their crop transform and JSON identity without changing the selected rounded shape",()=>{
 const contour={version:1 as const,sourceHash:"a".repeat(64),width:80,height:80,confidence:.98,points:[{x:.4,y:.2},{x:.6,y:.2},{x:.6,y:.8},{x:.4,y:.8}],bands:[{y:.2,height:.6,left:.4,right:.6}]},shape={mode:"rounded" as const,radius:20,contour},b={x:0,y:0,width:200,height:200};
 const next=croppedObjectShape(shape,b,{zoom:2,x:30,y:0});assert.equal(next.mode,"rounded");assert.equal(next.radius,20);assert.ok(Math.abs(next.contour!.points[0].x-.45)<.00001);assert.equal(shape.contour.points[0].x,.4);validateSandboxShape(JSON.parse(JSON.stringify(next)));
});


test("Sandbox shape validation accepts reclaimed transparent space but still catches actual image collisions",async()=>{
 const {inspectArticleQuality}=await import("@/engines/EditorialLayoutQuality/LayoutQualityValidator");
 const contour={version:1 as const,sourceHash:"a".repeat(64),width:80,height:80,confidence:.98,points:[{x:.4,y:.2},{x:.6,y:.2},{x:.6,y:.8},{x:.4,y:.8}],bands:[{y:.2,height:.6,left:.4,right:.6}]};
 const shape={mode:"rounded" as const,radius:20,contour},line={x:10,y:30,width:25,height:12,text:"Safe."},layout={headline:{lineBoxes:[],height:10},image:{x:0,y:0,width:100,height:100,sandboxShape:shape},body:{columns:[{x:0,y:0,lines:[line]}],remainingLineCount:0,overflow:false}} as unknown as ArticleLayout,data={body:"Safe."} as any,box={x:0,y:0,width:200,height:300};
 const settings={sandbox:{imageFlowBands:true}} as any;
 assert.equal(inspectArticleQuality(layout,box,data,settings).imageCollision,false);
 assert.equal(inspectArticleQuality(layout,box,data).imageCollision,true);
 line.x=45;assert.equal(inspectArticleQuality(layout,box,data,settings).imageCollision,true);
});
