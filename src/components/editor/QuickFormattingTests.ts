import test from "node:test";
import assert from "node:assert/strict";
import {createQuickFormattingStore,type QuickTarget} from "./quickFormatting";
import {sandboxQuickTarget,regionQuickTarget} from "../sandbox/quickFormattingBindings";
import {createSandboxDocument,createElement} from "@/lib/sandbox/model";
import {createRegion} from "@/lib/sandbox/regions";
import {createSemanticChild} from "@/lib/sandbox/semanticChildren";
import {addTextBoxPart,enableTextBoxNews} from "@/lib/sandbox/textBoxModel";

test("toolbar registry notifies its subscriber, preserves target references and removes stale owners",()=>{
 const store=createQuickFormattingStore(),a=Symbol(),b=Symbol(),article:QuickTarget={id:"a",label:"Article"},child:QuickTarget={id:"b",label:"Headline"};let events=0;const stop=store.subscribe(()=>events++);
 store.publish(a,0,article);assert.equal(store.getSnapshot(),article);store.publish(a,0,article);assert.equal(events,1);store.publish(b,10,child);store.publish(a,0,{...article});assert.equal(store.getSnapshot(),child);store.remove(b);assert.equal(store.getSnapshot()?.id,"a");store.remove(a);assert.equal(store.getSnapshot(),null);stop();assert.equal(events,4);
});
test("selection projection does not mutate the document, measure text, or invoke a callback",()=>{
 const d=createSandboxDocument();for(const kind of ["article","text","image","panel","rule","exclusion","artwork"] as const)d.elements.push(createElement(kind,{x:10,y:10,width:400,height:600}));const before=JSON.stringify(d);let calls=0;for(const e of d.elements)sandboxQuickTarget(d,e,"body","",()=>calls++);assert.equal(calls,0);assert.equal(JSON.stringify(d),before);
});
test("region shortcuts forward the existing region patch with unchanged siblings and geometry",()=>{
 const r=createRegion({x:2,y:3,width:300,height:250});let patch:any;const q=regionQuickTarget("id","Headline",r,v=>patch=v,"headline");q.fontSize!.set(32);assert.deepEqual(patch,{style:{...r.style,fontSize:32}});q.background!.set("#fff1d6");assert.deepEqual(patch,{style:{...r.style,backgroundColor:"#fff1d6"}});q.spacing!.set(-.1);assert.equal(patch.style.letterSpacing,-.1);q.spacing!.reset!();assert.equal(patch.style.letterSpacing,0);assert.deepEqual([q.spacing!.min,q.spacing!.max],[-.2,2]);
});
test("article background edits its frame and leaves text formatting unavailable",()=>{
 const d=createSandboxDocument(),e=createElement("article",{x:0,y:0,width:400,height:500});let patch:any;const q=sandboxQuickTarget(d,e,"body","",p=>patch=p)!;q.background!.set("#dcebea");assert.equal(patch.article.appearance.backgroundColor,"#dcebea");assert.equal(patch.style.fill,"#dcebea");assert.equal(q.fontSize,undefined);assert.equal(q.textColour,undefined);
});
test("semantic headline uses only its own field and preserves its owner",()=>{
 const d=createSandboxDocument(),e=createSemanticChild("headline",{x:10,y:20,width:400,height:50});e.ownerArticleId="parent";d.elements=[e];let patch:any;const q=sandboxQuickTarget(d,e,"body","",v=>patch=v)!;q.textColour!.set("#b42318");assert.equal(patch.text.region.style.textColor,"#b42318");assert.equal(patch.article,undefined);assert.equal(e.ownerArticleId,"parent");assert.equal(q.fontSize!.max,144);assert.equal(e.text!.region.style.textColor,"#111111");
});
test("manual news selects nested headline/caption without changing its body",()=>{
 const d=createSandboxDocument();let e=enableTextBoxNews(createElement("text",{x:0,y:0,width:400,height:900}));let a=addTextBoxPart(e,"headline",80);e=a.element;const headline=a.id;a=addTextBoxPart(e,"image",100,{dataUrl:"data:image/png;base64,AA==",name:"test"});e=a.element;const image=a.id;let patch:any;
 const q=sandboxQuickTarget(d,e,headline,"",v=>patch=v)!;q.fontSize!.set(30);assert.equal(patch.text.news.parts.find((p:any)=>p.id===headline).region.style.fontSize,30);assert.deepEqual(patch.text.region,e.text!.region);
 sandboxQuickTarget(d,e,image+":caption","",v=>patch=v)!.background!.set("#fff1d6");assert.equal(patch.text.news.parts.find((p:any)=>p.id===image).image.captionRegion.style.backgroundColor,"#fff1d6");assert.deepEqual(patch.text.region,e.text!.region);assert.equal(sandboxQuickTarget(d,e,image,"",()=>{})!.fontSize,undefined);
});
test("locked fields and locked parents stay disabled",()=>{
 const d=createSandboxDocument(),parent=createElement("article",{x:0,y:0,width:400,height:600}),child=createSemanticChild("body",{x:0,y:50,width:400,height:500});parent.locked=true;child.ownerArticleId=parent.id;d.elements=[parent,child];assert.equal(sandboxQuickTarget(d,parent,"body","",()=>{})!.disabled,true);assert.equal(sandboxQuickTarget(d,child,"body","",()=>{})!.disabled,true);assert.equal(sandboxQuickTarget(d,undefined,"body","",()=>{}),null);
});
test("image shape retains crop, dimensions and wrapping settings",()=>{
 const d=createSandboxDocument(),e=createElement("image",{x:0,y:0,width:100,height:80},"standard","owner");let patch:any;const q=sandboxQuickTarget(d,e,"body","",v=>patch=v)!;q.shape!.set("circle");assert.deepEqual(patch,{shape:{mode:"circle",contour:undefined}});assert.equal(q.background,undefined);assert.equal(q.fontSize,undefined);q.shape!.radius!.set(3);assert.equal(patch.shape.mode,"rounded");assert.equal((patch as any).image,undefined);assert.equal((patch as any).bounds,undefined);
});

test("semantic field boundary shortcuts read the child's actual outer style after an edit",()=>{const d=createSandboxDocument(),child=createSemanticChild("headline",{x:10,y:20,width:400,height:50});child.ownerArticleId="owner";let next=child;const change=(patch:any)=>{next={...next,...patch};};sandboxQuickTarget(d,next,"body","",change)!.shape!.radius!.set(3);assert.equal(next.style.radius,3*72/25.4);assert.deepEqual(next.bounds,child.bounds);const q=sandboxQuickTarget(d,next,"body","",change)!;assert.equal(q.shape!.value,"rounded");assert.equal(q.shape!.radius!.value,3);assert.equal(q.shape!.radius!.unit,"mm");});


test("article columns use existing region synchronization and reject impossible choices",async()=>{
 const {syncArticleRegionControls,articleForProperties}=await import("@/lib/sandbox/regions"),d=createSandboxDocument(),e=createElement("article",{x:20,y:50,width:500,height:500});let patch:any;
 const q=sandboxQuickTarget(d,e,"body","",p=>patch=p)!;assert.ok(q.columns!.options.includes("3"));q.columns!.set("3");assert.deepEqual(patch,{article:syncArticleRegionControls(e.article!,{columns:3})});assert.equal(articleForProperties(patch.article).columns,3);assert.equal("bounds" in patch,false);
 const narrow={...e,bounds:{...e.bounds,width:60}};let calls=0;const n=sandboxQuickTarget(d,narrow,"body","",()=>calls++)!;assert.deepEqual(n.columns!.options,["1"]);n.columns!.set("8");n.columns!.set("3.5");assert.equal(calls,0);
});

test("semantic body columns edit their own region and leave its frame, copy and type unchanged",()=>{
 const d=createSandboxDocument(),e=createSemanticChild("body",{x:10,y:100,width:500,height:500});e.ownerArticleId="owner";let patch:any;const before=JSON.stringify(e);
 const q=sandboxQuickTarget(d,e,"body","",v=>patch=v)!;q.columns!.set("3");assert.equal(patch.text.region.columns,3);assert.deepEqual(patch.text.region.style,e.text!.region.style);assert.equal(patch.article,undefined);assert.equal(patch.bounds,undefined);assert.equal(JSON.stringify(e),before);
});

test("manual text-box columns retain nested photos, captions and copy and enable plain boxes through the existing path",()=>{
 const d=createSandboxDocument(),plain=createElement("text",{x:0,y:0,width:500,height:800});plain.text!.copy="My typed news";let patch:any;sandboxQuickTarget(d,plain,"body","",v=>patch=v)!.columns!.set("3");assert.equal(patch.text.news.columns,3);assert.equal(patch.text.copy,plain.text!.copy);
 let e=enableTextBoxNews(plain);e=addTextBoxPart(e,"image",100,{dataUrl:"data:image/png;base64,AA==",name:"test"}).element;const original=JSON.stringify(e.text!.news!.parts);sandboxQuickTarget(d,e,"body","",v=>patch=v)!.columns!.set("2");assert.equal(patch.text.news.columns,2);assert.equal(JSON.stringify(patch.text.news.parts),original);assert.deepEqual(patch.bounds,e.bounds);assert.equal(sandboxQuickTarget(d,e,e.text!.news!.parts[0].id+":caption","",()=>{})!.columns,undefined);
});

test("columns are unavailable for photos and decorations and locked column actions cannot mutate an article",()=>{
 const d=createSandboxDocument();for(const kind of ["image","panel","rule","exclusion","artwork"] as const){const e=createElement(kind,{x:0,y:0,width:500,height:500});assert.equal(sandboxQuickTarget(d,e,"body","",()=>{})!.columns,undefined);}
 const e=createElement("article",{x:0,y:0,width:500,height:500});e.locked=true;let called=false;const q=sandboxQuickTarget(d,e,"body","",()=>called=true)!;assert.equal(q.disabled,true);q.columns!.set("3");assert.equal(called,false);
});
