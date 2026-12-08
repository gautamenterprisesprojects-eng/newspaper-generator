import {clearTextMeasurementCache} from "@/engines/TypographyEngine/TextMeasure";
import {duplicateSandboxElements} from "./duplicateElements";
import {usedStoryMap} from "./pageState";
import {previewEditTarget,previewInteractionOrder} from "@/components/sandbox/SandboxPreviewEditing";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createDocument,createEditionPage} from "@/engines/DocumentEngine/DocumentEngine";
import {createStoryFrame} from "@/store/editorStore";
import type {ArticleLayout,ArticleLayoutTextBlock} from "@/types/editor";
import {prototypeArticle} from "@/data/prototypeArticle";
import {generatedSlotSignature,cloneGeneratedPage,prepareGeneratedPageCapture,type GeneratedPageCapture} from "./generatedPage";
import {composeEditorialPage} from "./pageComposition";
import {compileLayout} from "./compiler";
import {createSandboxDocument,createElement} from "./model";
import {createSemanticChild,reconcileSemanticParents,semanticOwner,syncAuthoredSemanticRegions} from "./semanticChildren";
import {parseSandboxDocument,validateLayout} from "./validator";
import {reusableLayout,saveLayout} from "./client";
import {createPageDraft,parsePageDraft} from "./pageDraft";
import {emptyHistory,recordLayout,stepHistory} from "./history";
import {applyElementBounds} from "./commands";
import {generatedBodyResizeOwner,generatedResizeSelection} from "./generatedResize";
import {authorizeGeneratedSandbox} from "./generatedAuthorization.server";
import {printRegionStyle,regionCopy,textRegion} from "./regionComposition";
import {newspaperRegions} from "./newspaperStyle";
import {regionBlockBounds} from "./regionInk";
import {readFileSync} from "node:fs";

const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
function capture():GeneratedPageCapture{
 const page=createEditionPage({id:"source-page",pageNumber:3,pageType:"city"});
 const document=createDocument({id:"source-document",metadata:{newspaperName:"PageMint QA",edition:"City",date:"2026-11-29",language:"english",version:"1"},pages:[page]});
 const data=structuredClone(prototypeArticle);Object.assign(data,{headline:"Council approves the school improvement plan",subheadline:"Residents review the proposal",body:Array(35).fill("The city council reviewed the school improvement plan. Residents welcomed the proposal and requested regular progress reports.").join(" "),author:"PageMint QA",location:"Bhopal",columnCount:2});data.caption.enabled=false;
 const frame=createStoryFrame({id:"source-frame",x:35,y:240,width:450,height:500,articleData:data,imageEnabled:false});frame.contentLanguage="english";
 // A resolved native result is the input contract. No Canvas is installed in
 // this unit suite, so any accidental opening-time recomposition fails loudly.
 const block=(text:string,y:number,size:number):ArticleLayoutTextBlock=>({x:0,y,width:450,height:size*1.2,text,wrappedLines:[text],lineCount:1,overflow:false,style:{fontFamily:"Arial",fontSize:size,fontStyle:"400",lineHeight:1.2,align:"left",fill:"#111111"},lineBoxes:[{x:0,y,width:440,height:size*1.2,text,style:{fontFamily:"Arial",fontSize:size,fontStyle:"400",lineHeight:1.2,fill:"#111111"}}]});
 const layout={headline:block(String(data.headline),0,24),subheadline:block(String(data.subheadline),32,12),byline:block("PageMint QA • Bhopal",49,9),body:{x:0,y:66,width:450,height:434,columns:[{x:0,y:66,width:220,height:434,columnIndex:0,lines:[{x:0,y:66,width:220,height:13.2,text:"The visible body ends at a complete sentence.",style:{fontFamily:"Arial",fontSize:11,fontStyle:"400",lineHeight:1.2,fill:"#111111"}}]}],remainingLineCount:0,overflow:false,dropCap:null},image:null,caption:null,kicker:null,strap:null,factBox:null,pullQuote:null,subheadlineBackground:null,debugTextRegions:[],metrics:{hiddenLines:0,overflow:false}} as unknown as ArticleLayout;
 return {document,pageId:page.id,pageMaster:page.masterPage,articles:[{story:frame,layout,imageSource:""}],publisherId:owner};
}
function imported(){const input=capture();return {input,page:cloneGeneratedPage(input)};}
function bylineDocument(){const d=createSandboxDocument(),frame=createElement("article",{x:30,y:100,width:450,height:600}),byline=createSemanticChild("byline",{x:35,y:180,width:200,height:24});return reconcileSemanticParents({...d,elements:[frame,byline]});}

test("generated page creates a new document and node IDs while retaining current page size and number",()=>{
 const {input,page}=imported();assert.notEqual(page.id,input.document.id);assert.equal(page.editorial!.documentId,page.id);assert.notEqual(page.editorial!.pageId,input.pageId);assert.equal(page.editorial!.pageNumber,3);
 assert.equal(page.pageMaster.width,input.pageMaster.width);assert.equal(page.pageMaster.height,input.pageMaster.height);
 const frame=page.elements.find(e=>e.article)!;assert.notEqual(frame.id,input.articles[0].story.id);assert.deepEqual(frame.bounds,{x:35,y:240,width:450,height:500});assert.ok(page.elements.filter(e=>e.semantic).every(e=>semanticOwner(e)===frame.id));
});
test("opening uses exact resolved layouts and fitted body lines without fetching or selecting news",()=>{
 const {input,page}=imported(),before=JSON.stringify(input);const composed=composeEditorialPage(page);assert.equal(composed.error,"");assert.equal(composed.articles.length,1,JSON.stringify(validateLayout(page)));assert.deepEqual(composed.articles[0].layout,input.articles[0].layout);assert.deepEqual(composed.articles[0].story.articleData.body,input.articles[0].story.articleData.body);assert.equal(JSON.stringify(input),before);
});
test("source template and generated page remain immutable when headline, frame and image data are edited",()=>{
 const {input,page}=imported(),before=JSON.stringify(input),id=page.elements.find(e=>e.article)!.id;
 page.editorial!.assignments[id].edits!.headline="An edited headline";const moved=applyElementBounds(page,new Map([[id,{...page.elements[0].bounds,x:60,y:260}]]));moved.editorial!.assignments[id].generatedSnapshot!.frame.imageCrop={zoom:2,x:10,y:5,rotation:0,opacity:1};
 assert.equal(JSON.stringify(input),before);assert.equal(input.articles[0].story.id,"source-frame");
});
test("moving an imported frame keeps its exact local composition and moves linked semantic children",()=>{
 const {page}=imported(),id=page.elements[0].id,before=composeEditorialPage(page).articles[0],moved=applyElementBounds(page,new Map([[id,{...page.elements[0].bounds,x:65,y:260}]])),after=composeEditorialPage(moved).articles[0];
 assert.deepEqual(after.layout,before.layout);assert.equal(after.story.x,65);assert.equal(after.story.y,260);
});
test("generated snapshots survive page draft round-trip and source deletion without source requests",async()=>{
 const {input,page}=imported(),oldFetch=globalThis.fetch;globalThis.fetch=async()=>{throw Error("A saved source was unexpectedly fetched");};
 try{const file=await createPageDraft(page,owner,true),value=JSON.parse(await file.blob.text());input.articles=[];const reopened=parsePageDraft(value,owner);assert.deepEqual(composeEditorialPage(reopened).articles[0].layout,composeEditorialPage(page).articles[0].layout);assert.throws(()=>parsePageDraft(value,other),/ownership/);}finally{globalThis.fetch=oldFetch;}
});
test("reusable layout contains geometry and semantic styles, never imported story snapshots",()=>{
 const {page}=imported(),layout=reusableLayout(page);assert.equal(layout.editorial,undefined);assert.equal("generatedOrigin" in layout,false);assert.equal("generatedHeader" in layout,false);assert.ok(layout.elements.some(e=>e.semantic?.role==="byline"));assert.ok(layout.elements.filter(e=>e.semantic).every(e=>e.semantic?.override===undefined&&!e.text?.copy));assert.ok(page.editorial);
});
test("every My Layouts save from an imported page creates a new layout even after a previous save",async()=>{
 const {page}=imported(),oldFetch=globalThis.fetch,win=(globalThis as unknown as {window?:unknown}).window,bodies:Record<string,unknown>[]=[];
 (globalThis as unknown as {window:unknown}).window={location:{search:"?publisherId="+owner+"&authToken=test"}};
 globalThis.fetch=async(_url,init)=>{bodies.push(JSON.parse(String(init?.body)));return Response.json({id:"new-version",layoutId:"new-layout",version:1});};
 try{await saveLayout(page,{layoutId:"original-layout",version:4} as never);await saveLayout(page,{layoutId:"first-copy",version:1} as never);assert.ok(bodies.every(b=>b.layoutId===undefined&&b.baseVersion===0&&b.createNew===true));}finally{globalThis.fetch=oldFetch;if(win===undefined)delete (globalThis as unknown as {window?:unknown}).window;else (globalThis as unknown as {window:unknown}).window=win;}
});
test("undo and redo restore imported copy without modifying its source",()=>{
 const {input,page}=imported(),before=JSON.stringify(input),edited=structuredClone(page);edited.elements[0].bounds.x+=20;const history=recordLayout(emptyHistory(),page,edited),undo=stepHistory(edited,history);assert.deepEqual(undo.document,page);assert.deepEqual(stepHistory(undo.document,undo.history,true).document,edited);assert.equal(JSON.stringify(input),before);
});
test("server authorizes with trusted authenticated identity and allocates distinct document IDs",async()=>{
 const seen:string[]=[],request:typeof fetch=async(url)=>{seen.push(String(url));return Response.json({userId:owner,layouts:[]});};
 const input={sourcePublisherId:owner,sourceDocumentId:"original-doc",sourcePageId:"original-page",apiBase:"http://attacker.invalid"},a=await authorizeGeneratedSandbox("Bearer verified",input,"http://trusted/api/v1",request),b=await authorizeGeneratedSandbox("Bearer verified",input,"http://trusted/api/v1",request);
 assert.equal(a.status,200);assert.equal(a.publisherId,owner);assert.notEqual(a.sandboxDocumentId,b.sandboxDocumentId);assert.ok(seen.every(url=>url==="http://trusted/api/v1/layouts"));
});
test("cross-publisher, missing and rejected sessions cannot open generated pages",async()=>{
 const request:typeof fetch=async()=>Response.json({userId:owner});assert.equal((await authorizeGeneratedSandbox("Bearer verified",{sourcePublisherId:other,sourceDocumentId:"doc",sourcePageId:"page"},"http://trusted",request)).status,403);
 assert.equal((await authorizeGeneratedSandbox("",{},"http://trusted",request)).status,401);
 assert.equal((await authorizeGeneratedSandbox("Bearer invalid",{sourcePublisherId:owner,sourceDocumentId:"doc",sourcePageId:"page"},"http://trusted",async()=>new Response(null,{status:401}))).status,401);
});
test("conversion failures leave the generated page unchanged",()=>{const input=capture(),before=JSON.stringify(input);assert.throws(()=>cloneGeneratedPage({...input,pageId:"other-page"}));assert.equal(JSON.stringify(input),before);});
test("Byline Box is a first-class semantic child with independent geometry",()=>{
 const d=bylineDocument(),frame=d.elements[0],byline=d.elements[1],runtime=compileLayout(d);assert.equal(byline.semantic!.role,"byline");assert.equal(semanticOwner(byline),frame.id);assert.equal(runtime.slots.length,1);assert.equal(runtime.slots[0].article.byline,true);assert.equal(runtime.slots[0].article.regions!.regions.byline!.height,24);
 const moved=applyElementBounds(d,new Map([[byline.id,{...byline.bounds,x:50,y:200,width:220,height:32}]]));assert.deepEqual(moved.elements[0].bounds,frame.bounds);assert.equal(moved.elements[1].bounds.height,32);
});
test("explicit byline override and underline survive parsing, template saves and shared print style",()=>{
 const d=bylineDocument(),b=d.elements[1];b.semantic!.override="Edited reporter, editor";b.text!.region.style.underline=true;b.text!.region.style.italic=true;b.text!.region.style.bold=false;b.style.borderWidth=.5;b.style.radius=3;
 const parsed=parseSandboxDocument(JSON.parse(JSON.stringify(d))),slot=compileLayout(parsed).slots[0],r=slot.article.regions!.regions.byline!;assert.equal(slot.settings.sandbox.semanticFrame!.children.find(c=>c.role==="byline")!.override,"Edited reporter, editor");assert.equal(printRegionStyle(r.style).textDecoration,"underline");assert.equal(printRegionStyle(r.style).fontStyle,"italic 400");assert.equal(newspaperRegions(slot.article.regions!,slot.article).regions.byline!.style.bold,false);
 const template=reusableLayout(parsed),saved=compileLayout(template).slots[0].article.regions!.regions.byline!;assert.equal(saved.style.underline,true);assert.equal(template.elements[1].semantic!.override,undefined);
});
test("legacy layouts without semantic bylines keep the legacy path",()=>{
 const d=createSandboxDocument();d.elements=[createElement("article",{x:30,y:100,width:450,height:600})];const s=compileLayout(d).slots[0];assert.equal(s.settings.sandbox.semanticFrame,undefined);assert.equal(s.article.regions,undefined);
});
test("right action strip extends existing buttons and uses the stable Sandbox action",()=>{
 const canvas=readFileSync(new URL("../../components/editor/EditorCanvas.tsx",import.meta.url),"utf8"),button=readFileSync(new URL("../../components/editor/OpenGeneratedPageInSandbox.tsx",import.meta.url),"utf8");assert.match(canvas,/OpenGeneratedPageInSandbox document=/);assert.equal(canvas.split('if (window.document.getElementById("pagemint-sandbox")) return;').length-1,2);for(const action of ["DraftControls","editor-page-preview","editor-download-pdf","editor-regenerate-page","editor-next-page"])assert.ok(canvas.includes(action));assert.ok(button.includes('data-action="OPEN_IN_SANDBOX"'));assert.ok(button.includes('createPortal(<Workbench'));assert.ok(button.includes("Your generated page has not been changed."));
});


test("region handle edits update their semantic child without changing an independently edited child",()=>{
 const {page}=imported(),frame=page.elements.find(e=>e.article)!,child=page.elements.find(e=>e.semantic?.role==="byline")!,next=structuredClone(page),region=next.elements.find(e=>e.id===frame.id)!.article!.regions!.regions.byline!;
 region.y+=10;region.style.underline=true;
 const synced=syncAuthoredSemanticRegions(page,next),updated=synced.elements.find(e=>e.id===child.id)!;
 assert.equal(updated.bounds.y,frame.bounds.y+region.y);assert.equal(updated.text!.region.style.underline,true);
 const separate=structuredClone(next);separate.elements.find(e=>e.id===child.id)!.bounds.x+=7;
 assert.equal(syncAuthoredSemanticRegions(page,separate).elements.find(e=>e.id===child.id)!.bounds.x,child.bounds.x+7);
});

test("invalid generated snapshot and crop data cannot reopen as a draft",async()=>{
 const {page}=imported(),file=await createPageDraft(page,owner,true),value=JSON.parse(await file.blob.text()),id=page.elements[0].id;
 value.document.editorial.assignments[id].imageCrop={x:0,y:0,zoom:1000,rotation:0,opacity:1};assert.throws(()=>parsePageDraft(value,owner),/crop/);
 delete value.document.editorial.assignments[id].imageCrop;value.document.editorial.assignments[id].generatedSnapshot.frame.width=-1;assert.throws(()=>parsePageDraft(value,owner),/geometry/);
});


test("reserved native header remains hidden, and incomplete photographs fail without mutating source",()=>{
 const input=capture();input.articles[0].story.compositionSettings.sandbox={headerMode:"reserved"} as never;
 const d=cloneGeneratedPage(input);assert.equal(d.headerMode,"reserved");assert.equal(d.header,undefined);assert.equal(d.generatedHeader,undefined);
 const image=capture(),before=JSON.stringify(image);image.articles[0].story.imageEnabled=true;image.articles[0].layout.image={x:0,y:70,width:100,height:100} as never;const incomplete=JSON.stringify(image);assert.throws(()=>cloneGeneratedPage(image),/photograph/);assert.equal(JSON.stringify(image),incomplete);assert.notEqual(incomplete,before);
});


test("resolved horizontal and vertical page dividers retain exact stroke position as editable elements",()=>{
 const input=capture();input.rules=[{points:[35,760,485,760],stroke:"#29251f",strokeWidth:.75},{points:[500,240,500,740],stroke:"#111111",strokeWidth:1}];const before=JSON.stringify(input),d=cloneGeneratedPage(input),rules=d.elements.filter(e=>e.kind==="rule"||e.kind==="panel");assert.equal(rules.length,2);assert.equal(rules[0].bounds.y+rules[0].bounds.height/2,760);assert.equal(rules[0].style.borderWidth,.75);assert.equal(rules[1].bounds.x+rules[1].bounds.width/2,500);assert.equal(rules[1].bounds.width,1);assert.equal(parseSandboxDocument(d).elements.length,d.elements.length);assert.equal(JSON.stringify(input),before);
});


test("existing authored bulletin regions and resolved kicker/caption metadata survive the clone",()=>{
 const input=capture(),sample=bylineDocument(),slot=compileLayout(sample).slots[0],r=sample.elements[1].text!.region;
 input.articles[0].story.compositionSettings.sandbox={...slot.settings.sandbox,semanticFrame:{version:1,article:{...slot.article,regions:{version:1,referenceWidth:450,autoStack:false,pushBody:false,regions:{bulletin:{...r,x:240,y:200,width:180,height:120,orientation:"vertical",count:2}}}},children:[]}};
 const layout=input.articles[0].layout;layout.factBox={x:240,y:200,width:180,height:120,padding:0,fill:"transparent",stroke:"#111111",strokeWidth:0,sandboxBulletin:true,headline:layout.subheadline,bullets:[{...layout.subheadline,text:"First fact"},{...layout.subheadline,text:"Second fact"}]};layout.kicker={x:0,y:0,width:100,height:20,textBlock:{...layout.subheadline,text:"Current kicker"},fill:"transparent",cornerRadius:0,padding:0};
 const page=cloneGeneratedPage(input),id=page.elements[0].id;assert.equal(page.elements[0].article!.regions!.regions.bulletin!.height,120);assert.deepEqual(page.editorial!.assignments[id].source.bulletins,["First fact","Second fact"]);assert.equal(page.editorial!.assignments[id].edits!.kicker,"Current kicker");assert.deepEqual(composeEditorialPage(page).articles[0].layout,layout);
});


test("printed imported fields win over enclosing article/body hit rectangles without changing print data",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,child=page.elements.find(e=>e.semantic?.role==="headline")!,binding=page.editorial!.assignments[parent.id],snap=binding.generatedSnapshot!;
 const item={story:snap.frame,layout:snap.layout,regions:parent.article!.regions} as import("./sample").SandboxSample,before=JSON.stringify(page),line=item.layout.headline.lineBoxes[0];
 assert.deepEqual(previewEditTarget(page,[item],parent.id,{x:parent.bounds.x+line.x+3,y:parent.bounds.y+line.y+3}),{id:child.id,kind:"headline"});
 const body=page.elements.find(e=>e.semantic?.role==="body")!,byline=page.elements.find(e=>e.semantic?.role==="byline")!,b=item.layout.byline.lineBoxes[0];
 assert.deepEqual(previewEditTarget(page,[item],body.id,{x:parent.bounds.x+b.x+3,y:parent.bounds.y+b.y+3}),{id:byline.id,kind:"byline"});
 assert.equal(JSON.stringify(page),before);
});
test("photograph selection survives a body rectangle spanning its area and a parent with a higher z order",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,body=page.elements.find(e=>e.semantic?.role==="body")!,snap=page.editorial!.assignments[parent.id].generatedSnapshot!;
 const photo=createSemanticChild("image",{x:parent.bounds.x+260,y:parent.bounds.y+100,width:170,height:150});photo.image!.ownerArticleId=parent.id;page.elements.push(photo);parent.zIndex=99;
 const layout={...snap.layout,image:{x:260,y:100,width:170,height:150}} as import("@/types/editor").ArticleLayout,item={story:snap.frame,layout} as import("./sample").SandboxSample;
 assert.deepEqual(previewEditTarget(page,[item],body.id,{x:photo.bounds.x+20,y:photo.bounds.y+20}),{id:photo.id});
 photo.locked=true;assert.deepEqual(previewEditTarget(page,[item],body.id,{x:photo.bounds.x+20,y:photo.bounds.y+20}),{id:body.id});
});
test("native extra text keeps its own region controls when there is no semantic palette child",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,snap=page.editorial!.assignments[parent.id].generatedSnapshot!,layout=structuredClone(snap.layout);
 layout.kicker={x:0,y:460,width:200,height:14,textBlock:{...layout.headline,lineBoxes:[{...layout.headline.lineBoxes[0],y:460,width:200,height:14}]}} as NonNullable<typeof layout.kicker>;
 const item={story:snap.frame,layout} as import("./sample").SandboxSample;
 assert.deepEqual(previewEditTarget(page,[item],parent.id,{x:parent.bounds.x+10,y:parent.bounds.y+463}),{id:parent.id,kind:"kicker"});
});

test("small byline labels win at a touching headline edge, including low-zoom pointer rounding",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,snap=page.editorial!.assignments[parent.id].generatedSnapshot!,byline=page.elements.find(e=>e.semantic?.role==="byline")!,layout=structuredClone(snap.layout);
 layout.byline.lineBoxes[0]={...layout.byline.lineBoxes[0],y:26,height:9};
 const item={story:snap.frame,layout,regions:parent.article!.regions} as import("./sample").SandboxSample;
 assert.deepEqual(previewEditTarget(page,[item],parent.id,{x:parent.bounds.x+10,y:parent.bounds.y+27}),{id:byline.id,kind:"byline"});
});

test("invisible interaction ordering puts owned photos and labels over bodies and parent frames while retaining print z indexes",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,body=page.elements.find(e=>e.semantic?.role==="body")!,byline=page.elements.find(e=>e.semantic?.role==="byline")!;parent.zIndex=7;
 const photo=createSemanticChild("image",{x:100,y:300,width:120,height:100});photo.image!.ownerArticleId=parent.id;page.elements.push(photo);
 const before=JSON.stringify(page),order=previewInteractionOrder(page,page.elements),index=(id:string)=>order.findIndex(e=>e.id===id);
 assert.ok(index(parent.id)<index(body.id));assert.ok(index(body.id)<index(photo.id));assert.ok(index(photo.id)<index(byline.id));assert.equal(JSON.stringify(page),before);
});

test("already portable generated PNG photographs stay byte-identical and do not start network or canvas work",async()=>{
 const input=capture();input.articles[0].imageSource="data:image/png;base64,iVBORw0KGgo=";assert.equal(await prepareGeneratedPageCapture(input),input);
});


test("an imported body selection can resize its whole article without losing independent element identities",()=>{
 const {page,input}=imported(),frame=page.elements.find(e=>e.article)!,body=page.elements.find(e=>e.semantic?.role==="body")!,original=JSON.stringify(input);
 assert.equal(generatedBodyResizeOwner(page,[body.id])?.id,frame.id);
 const ids=generatedResizeSelection(page,[body.id],"article");assert.deepEqual(ids,[frame.id]);
 const resized=applyElementBounds(page,new Map([[ids[0],{...frame.bounds,width:frame.bounds.width*.75,height:frame.bounds.height*.8}]]));
 for(const child of page.elements.filter(e=>semanticOwner(e)===frame.id)){
  const next=resized.elements.find(e=>e.id===child.id)!;assert.equal(next.ownerArticleId,child.ownerArticleId);assert.equal(next.semantic?.role,child.semantic?.role);
  assert.ok(Math.abs(next.bounds.width-child.bounds.width*.75)<.001);assert.ok(Math.abs(next.bounds.height-child.bounds.height*.8)<.001);
  assert.deepEqual(next.text?.region.style,child.text?.region.style);
 }
 assert.equal(JSON.stringify(input),original);assert.deepEqual(resized.editorial,page.editorial);
});

test("explicit body-only resizing preserves the other linked fields and whole-article locks are respected",()=>{
 const {page}=imported(),frame=page.elements.find(e=>e.article)!,body=page.elements.find(e=>e.semantic?.role==="body")!;
 assert.deepEqual(generatedResizeSelection(page,[body.id],"element"),[body.id]);
 const edited=applyElementBounds(page,new Map([[body.id,{...body.bounds,width:body.bounds.width*.75}]]));
 for(const e of page.elements.filter(e=>e.id!==body.id))assert.deepEqual(edited.elements.find(n=>n.id===e.id),e);
 frame.locked=true;assert.deepEqual(generatedResizeSelection(page,[body.id],"article"),[body.id]);frame.locked=false;frame.sizeLocked=true;assert.deepEqual(generatedResizeSelection(page,[body.id],"article"),[body.id]);
 frame.sizeLocked=false;body.locked=true;assert.deepEqual(generatedResizeSelection(page,[body.id],"article"),[body.id]);body.locked=false;body.sizeLocked=true;assert.deepEqual(generatedResizeSelection(page,[body.id],"article"),[body.id]);
});

test("article resize scope never adopts ordinary text boxes, other fields or multi-selection",()=>{
 const {page}=imported(),frame=page.elements.find(e=>e.article)!,body=page.elements.find(e=>e.semantic?.role==="body")!,headline=page.elements.find(e=>e.semantic?.role==="headline")!;
 assert.deepEqual(generatedResizeSelection(page,[headline.id],"article"),[headline.id]);assert.deepEqual(generatedResizeSelection(page,[frame.id,body.id],"article"),[frame.id,body.id]);
 const standalone=createSemanticChild("body",{x:30,y:100,width:200,height:200});page.elements.push(standalone);assert.equal(generatedBodyResizeOwner(page,[standalone.id]),undefined);
 standalone.ownerArticleId=frame.id;delete page.editorial!.assignments[frame.id].generatedSnapshot;assert.equal(generatedBodyResizeOwner(page,[standalone.id]),undefined);
});


test("imported first-column bylines follow column-count changes without editing source, style, or vertical position",async()=>{
 const {EDITORIAL_COLUMN_GAP:g}=await import("@/engines/MasterPage/EditorialPageStyle");const {syncArticleRegionControls}=await import("./regions");
 let {page}=imported();const parent=page.elements.find(e=>e.article)!,id=parent.id,body=page.elements.find(e=>e.semantic?.role==="body")!,byline=page.elements.find(e=>e.semantic?.role==="byline")!;
 parent.article!.gutter=g;body.text!.region.columns=5;parent.article!.regions!.regions.body!.columns=5;byline.bounds.x=body.bounds.x;byline.bounds.width=(body.bounds.width-4*g)/5;byline.text!.region.width=byline.bounds.width;
 const source=JSON.stringify(page.editorial),style=structuredClone(byline.text!.region.style),y=byline.bounds.y;
 for(const count of [3,1,4,5]){
  const frame=page.elements.find(e=>e.id===id)!,next={...page,elements:page.elements.map(e=>e.id===id?{...e,article:syncArticleRegionControls(e.article!,{columns:count})}:e)};
  page=syncAuthoredSemanticRegions(page,next);const b=page.elements.find(e=>e.id===body.id)!,label=page.elements.find(e=>e.id===byline.id)!;
  assert.equal(b.text!.region.columns,count);assert.ok(Math.abs(label.bounds.width-(b.bounds.width-(count-1)*g)/count)<.001,JSON.stringify({count,width:label.bounds.width,expected:(b.bounds.width-(count-1)*g)/count,body:b.bounds,region:b.text!.region}));assert.equal(label.bounds.x,b.bounds.x);assert.equal(label.bounds.y,y);assert.deepEqual(label.text!.region.style,style);assert.equal(JSON.stringify(page.editorial),source);
 }
});

test("photo resizing carries caption position and width in the same undoable edit, including manual offsets",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,photo=createSemanticChild("image",{x:parent.bounds.x+220,y:parent.bounds.y+100,width:180,height:120}),caption=createSemanticChild("caption",{x:photo.bounds.x+2,y:photo.bounds.y+122,width:176,height:12});
 photo.image!.ownerArticleId=parent.id;caption.ownerArticleId=parent.id;caption.text!.copy="Keep this caption.";page.elements.push(photo,caption);
 const edit=(d:typeof page,b:typeof photo.bounds)=>syncAuthoredSemanticRegions(d,applyElementBounds(d,new Map([[photo.id,b]])));
 const next=edit(page,{...photo.bounds,width:144,height:80});const label=next.elements.find(e=>e.id===caption.id)!;
 assert.equal(label.bounds.y,caption.bounds.y-40);assert.ok(Math.abs(label.bounds.x-photo.bounds.x-1.6)<.001);assert.ok(Math.abs(label.bounds.width-140.8)<.001);assert.equal(label.text!.region.heightMode,"AUTO");assert.equal(label.text!.copy,caption.text!.copy);assert.deepEqual(label.text!.region.style,caption.text!.region.style);
 const history=recordLayout(emptyHistory(),page,next);assert.deepEqual(stepHistory(next,history).document,page);
 const moved={...next,elements:next.elements.map(e=>e.id===caption.id?{...e,bounds:{...e.bounds,y:e.bounds.y+8}}:e)};const last=edit(moved,{...photo.bounds,width:144,height:100});assert.equal(last.elements.find(e=>e.id===caption.id)!.bounds.y,label.bounds.y+28);
});

test("photo label following respects locked captions and a secondary photograph",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,photo=createSemanticChild("image",{x:100,y:300,width:100,height:100}),other=createSemanticChild("image",{x:210,y:300,width:80,height:80}),caption=createSemanticChild("caption",{x:100,y:402,width:100,height:12});
 for(const p of [photo,other])p.image!.ownerArticleId=parent.id;caption.ownerArticleId=parent.id;page.elements.push(photo,other,caption);
 let next=syncAuthoredSemanticRegions(page,applyElementBounds(page,new Map([[other.id,{...other.bounds,height:60}]])));assert.deepEqual(next.elements.find(e=>e.id===caption.id),caption);
 caption.locked=true;next=syncAuthoredSemanticRegions(page,applyElementBounds(page,new Map([[photo.id,{...photo.bounds,height:70}]])));assert.deepEqual(next.elements.find(e=>e.id===caption.id),caption);
});

test("caption toolbars prefer below the selected text and retain the existing placement for other controls",async()=>{
 const {toolbarPosition}=await import("./contextualTools"),anchor={left:400,top:250,width:200,height:30},viewport={width:1366,height:768};
 assert.equal(toolbarPosition(anchor,650,120,viewport,"below").top,290);assert.equal(toolbarPosition(anchor,650,120,viewport).top,120);
 const low={...anchor,top:700};const result=toolbarPosition(low,650,120,viewport,"below");assert.ok(result.top+120<low.top);
});


test("the next photo resize repairs an older untouched native caption left behind by a previous resize",()=>{
 const {page}=imported(),parent=page.elements.find(e=>e.article)!,snap=page.editorial!.assignments[parent.id].generatedSnapshot!,photo=createSemanticChild("image",{x:parent.bounds.x+220,y:parent.bounds.y+100,width:90,height:60}),caption=createSemanticChild("caption",{x:parent.bounds.x+222,y:parent.bounds.y+222,width:176,height:12});photo.image!.ownerArticleId=parent.id;caption.ownerArticleId=parent.id;
 const r={...caption.text!.region,x:222,y:222,width:176,height:12};snap.baselineSlot.article.regions!.regions.caption=r;snap.baselineSlot.settings.sandbox.imageBounds={x:220,y:100,width:180,height:120};page.elements.push(photo,caption);
 const next=syncAuthoredSemanticRegions(page,applyElementBounds(page,new Map([[photo.id,{...photo.bounds,width:120,height:80}]]))),c=next.elements.find(e=>e.id===caption.id)!;assert.equal(c.bounds.y,parent.bounds.y+182);assert.ok(Math.abs(c.bounds.width-176*120/180)<.001);
});


function operatorCanvas(){
 const prior=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({font:"11px Arial",fillText(){},measureText(text:string){const size=Number(this.font.match(/([\d.]+)px/)?.[1]??11);return {width:text.length*size*.48,actualBoundingBoxAscent:size*.7,actualBoundingBoxDescent:size*.2};}})})} as unknown as Document;
 return ()=>{globalThis.document=prior;clearTextMeasurementCache();};
}
test("duplicating an imported article preserves its printed matter and independent editorial identity",async()=>{
 const release=operatorCanvas();try{
 const {page}=imported(),id=page.elements.find(e=>e.article)!.id,before=JSON.stringify(page),result=duplicateSandboxElements(page,[id]),copy=result.selected[0],assignments=result.document.editorial!.assignments;
 assert.equal(JSON.stringify(page),before);assert.notEqual(assignments[copy].canonicalStoryId,assignments[id].canonicalStoryId);assert.equal(assignments[copy].source.body,assignments[id].source.body);assert.equal(assignments[copy].source.canonicalStoryId,assignments[copy].canonicalStoryId);
 assert.equal(assignments[copy].generatedSnapshot!.baselineSlot.id,copy);assert.equal(usedStoryMap(result.document).size,2);
 const children=result.document.elements.filter(e=>semanticOwner(e)===copy);assert.equal(children.length,page.elements.filter(e=>semanticOwner(e)===id).length);assert.ok(children.every(e=>!page.elements.some(old=>old.id===e.id)));
 const articles=composeEditorialPage(result.document).articles;assert.equal(articles.length,2);assert.equal(articles[1].layout.headline.text,articles[0].layout.headline.text);assert.equal(articles[1].layout.body.columns.flatMap(c=>c.lines).map(l=>l.text).join(),articles[0].layout.body.columns.flatMap(c=>c.lines).map(l=>l.text).join());
 const file=await createPageDraft(result.document,owner,true);assert.equal(Object.keys(parsePageDraft(JSON.parse(await file.blob.text()),owner).editorial!.assignments).length,2);
 assignments[copy].edits!.headline="Independent copy headline";assert.notEqual(assignments[id].edits!.headline,assignments[copy].edits!.headline);
 }finally{release();}
});

for(const role of ["headline","subheadline","byline","body"] as const)test(`deleting or hiding a captured ${role} never resurrects archived text`,async()=>{
 const release=operatorCanvas();try{
 const {page}=imported(),id=page.elements.find(e=>e.article)!.id,child=page.elements.find(e=>e.semantic?.role===role)!,source=JSON.stringify(page.editorial!.assignments);
 for(const hidden of [false,true]){const next=structuredClone(page);if(hidden)next.elements.find(e=>e.id===child.id)!.hidden=true;else next.elements=next.elements.filter(e=>e.id!==child.id);
  const result=composeEditorialPage(next);assert.equal(result.error,"");const sample=result.articles[0],lines=role==="body"?sample.layout.body.columns.flatMap(c=>c.lines):sample.layout[role].lineBoxes;assert.equal(lines.length,0);if(role==="body")assert.equal(sample.layout.body.width*sample.layout.body.height,0,"Deleted body must not paint an empty background over linked elements");assert.equal(sample.regions!.regions[role]!.visible,false);assert.equal(JSON.stringify(next.editorial!.assignments),source);
  const file=await createPageDraft(next,owner,true);assert.equal(JSON.stringify(parsePageDraft(JSON.parse(await file.blob.text()),owner).editorial!.assignments),source);
 }
 }finally{release();}
});

test("deleting the last captured inline bulletin box clears its native fallback and stays deleted on reopening",async()=>{
 const release=operatorCanvas();try{
 const input=capture(),a=input.articles[0];a.layout.inlineSubheadline=[{...a.layout.subheadline,text:"First point"},{...a.layout.subheadline,y:140,text:"Second point"}];const page=cloneGeneratedPage(input);assert.equal(page.elements.filter(e=>e.semantic?.role==="inlineSubheading").length,2);
 page.elements=page.elements.filter(e=>e.semantic?.role!=="inlineSubheading");assert.equal(composeEditorialPage(page).articles[0].layout.inlineSubheadline?.length??0,0);const file=await createPageDraft(page,owner,true);assert.equal(parsePageDraft(JSON.parse(await file.blob.text()),owner).elements.filter(e=>e.semantic?.role==="inlineSubheading").length,0);
 }finally{release();}
});


test("deleting a captured caption retains its source copy without printing a ghost caption",()=>{
 const release=operatorCanvas();try{
  const input=capture(),a=input.articles[0];a.layout.caption={x:0,y:440,width:200,height:18,textBlock:{...a.layout.subheadline,x:0,y:440,width:200,height:18,text:"Original photo caption",lineBoxes:[{...a.layout.subheadline.lineBoxes[0],x:0,y:440,text:"Original photo caption"}]}} as NonNullable<ArticleLayout["caption"]>;
  const page=cloneGeneratedPage(input),caption=page.elements.find(e=>e.semantic?.role==="caption")!;assert.ok(caption);page.elements=page.elements.filter(e=>e.id!==caption.id);const result=composeEditorialPage(page);assert.equal(result.error,"");assert.equal(result.articles[0].layout.caption,null);
 }finally{release();}
});


test("deleting all captured text children leaves a blank frame rather than native ghost text",()=>{
 const release=operatorCanvas();try{const {page}=imported();page.elements=page.elements.filter(e=>!e.semantic);const result=composeEditorialPage(page);assert.equal(result.error,"");const layout=result.articles[0].layout;assert.equal(layout.headline.lineBoxes.length,0);assert.equal(layout.byline.lineBoxes.length,0);assert.equal(layout.body.columns.flatMap(c=>c.lines).length,0);}finally{release();}
});

test("shrinking an imported article reserves its rewrapped headline above the photo and attached caption",()=>{
 const release=operatorCanvas();try{
  const input=capture(),a=input.articles[0],headline="City council approves public schools and new community services";
  a.story.imageEnabled=true;a.imageSource="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT7sAAAAASUVORK5CYII=";
  a.story.articleData.caption={...a.story.articleData.caption,enabled:true,position:"below-image"};
  a.layout.subheadline={...a.layout.subheadline,text:"",wrappedLines:[],lineBoxes:[],lineCount:0,height:0};a.story.articleData.subheadline="";
  a.layout.headline={...a.layout.headline,text:headline,height:56,wrappedLines:["City council approves public schools","and new community services"],lineCount:2,lineBoxes:[{...a.layout.headline.lineBoxes[0],text:"City council approves public schools"},{...a.layout.headline.lineBoxes[0],text:"and new community services",y:29}]};
  a.layout.image={x:0,y:65,width:210,height:110,fill:"#dddddd",stroke:"#333333",strokeWidth:0,cornerRadius:0,lines:[]} as NonNullable<ArticleLayout['image']>;
  a.layout.caption={x:0,y:177,width:210,height:15,textBlock:{...a.layout.byline,x:0,y:177,width:210,height:15,text:"Residents attend the meeting",wrappedLines:["Residents attend the meeting"],lineBoxes:[{...a.layout.byline.lineBoxes[0],x:0,y:187,width:210,text:"Residents attend the meeting"}]},position:"below-image",creditBlock:null,sourceBlock:null} as NonNullable<ArticleLayout['caption']>;
  a.layout.byline={...a.layout.byline,y:195,lineBoxes:a.layout.byline.lineBoxes.map(l=>({...l,y:195}))};a.layout.body.y=212;
  const page=cloneGeneratedPage(input),parent=page.elements.find(e=>e.article)!,source=JSON.stringify(page.editorial!.assignments);
  for(const width of [320,240,180]){
   const next=applyElementBounds(page,new Map([[parent.id,{...parent.bounds,width,height:400}]])),sample=composeEditorialPage(next).articles[0],ink=regionBlockBounds(sample.layout.headline),photo=sample.layout.image!;
   assert.ok(photo.y>=ink.y+ink.height+1.4,JSON.stringify({width,ink,photoY:photo.y}));
   assert.ok(sample.layout.caption!.textBlock.y>=photo.y+photo.height,JSON.stringify({width,photo,captionY:sample.layout.caption!.textBlock.y,captionRegion:sample.regions!.regions.caption}));
   assert.equal(JSON.stringify(next.editorial!.assignments),source);assert.equal(next.elements.length,page.elements.length);
  }
 }finally{release();}
});
