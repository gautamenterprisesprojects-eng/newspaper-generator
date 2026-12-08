import {previewEditTarget,previewInteractionOrder} from "@/components/sandbox/SandboxPreviewEditing";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createDocument,createEditionPage} from "@/engines/DocumentEngine/DocumentEngine";
import {createStoryFrame} from "@/store/editorStore";
import type {ArticleLayout,ArticleLayoutTextBlock} from "@/types/editor";
import {prototypeArticle} from "@/data/prototypeArticle";
import {cloneGeneratedPage,isPristineGeneratedPage,prepareGeneratedPageCapture,type GeneratedPageCapture} from "./generatedPage";
import {composeEditorialPage} from "./pageComposition";
import {compileLayout} from "./compiler";
import {createSandboxDocument,createElement} from "./model";
import {createSemanticChild,reconcileSemanticParents,semanticOwner,syncAuthoredSemanticRegions} from "./semanticChildren";
import {parseSandboxDocument,validateLayout} from "./validator";
import {reusableLayout,saveLayout} from "./client";
import {createPageDraft,parsePageDraft} from "./pageDraft";
import {emptyHistory,recordLayout,stepHistory} from "./history";
import {applyElementBounds} from "./commands";
import {authorizeGeneratedSandbox} from "./generatedAuthorization.server";
import {printRegionStyle,regionCopy,textRegion} from "./regionComposition";
import {newspaperRegions} from "./newspaperStyle";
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

import {richTextToPlainText} from "@/engines/RichText/RichTextUtils";
import {defaultContainerStyles} from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import {upgradeGeneratedChildren} from "./generatedChildren";
import {paintRegionBlock,regionGeometrySignature} from "./regionPaint";
import {regionContent} from "./regionContent";
import {resolveSandboxBackgrounds} from "./backgroundGeometry";
import {deriveTextRegion,createRegion} from "./regions";
import {regionCompositionStats} from "./regionComposition";
import {layoutFrameTextBlock} from "@/engines/FrameLayout/FrameLayoutEngine";

const coords=(b:ArticleLayoutTextBlock)=>layoutFrameTextBlock(b).block.lineBoxes.map(l=>({x:l.x,y:l.y,width:l.width,height:l.height,text:l.text,scaleX:l.scaleX}));
test("colours preserve asymmetric native padding and all displayed line positions",()=>{
 const b=capture().articles[0].layout.headline;
 b.containerBounds={x:0,y:0,width:450,height:80};b.layoutBounds={x:3,y:4,width:442,height:70};
 b.containerStyle={...defaultContainerStyles.headline,framePaddingTop:4,framePaddingRight:5,framePaddingBottom:6,framePaddingLeft:3,autoFrameHeight:false,minimumFrameHeight:0,minimumFrameWidth:0};
 const region=deriveTextRegion(b),before=coords(b);
 region.padding=5;
 for(const backgroundColor of ["#000000","#edf3f8","none"]){
  const painted=paintRegionBlock(b,{...region,style:{...region.style,backgroundColor,textColor:"#b42318"}});
  assert.deepEqual(coords(painted),before);if(backgroundColor!=="none")assert.equal(painted.sandboxBackground!.bounds.width,region.width);else assert.equal(painted.sandboxBackground,undefined);
 }
});
for(const padding of [0,2.5,8])for(const borderWidth of [0,.5,2,5])test(`centred border ${borderWidth} and padding ${padding} consume their inset once`,()=>{
 const r={...createRegion({x:10,y:20,width:120,height:80}),padding,borderWidth},area=regionContent(r),inset=Math.max(padding,borderWidth/2);
 assert.deepEqual(area,{x:10+inset,y:20+inset,width:120-2*inset,height:80-2*inset,inset});
});
test("background changes preserve native dimensions, padding and byline geometry",()=>{
 const input=capture(),page=cloneGeneratedPage(input),parent=page.elements[0],binding=page.editorial!.assignments[parent.id];
 const before=composeEditorialPage(page).articles[0].layout,child=page.elements.find(e=>e.semantic?.role==="headline")!;
 child.text!.region.style.backgroundColor="#000000";
 const counts={...regionCompositionStats},after=composeEditorialPage(page).articles[0].layout;
 assert.deepEqual(regionCompositionStats,counts,"Paint must not call the semantic text composer");
 assert.deepEqual(coords(after.headline),coords(before.headline));assert.deepEqual(after.body,before.body);assert.deepEqual(after.byline,before.byline);
 assert.equal(after.headline.sandboxBackground!.fill,"#000000");assert.equal(binding.source.headline,richTextToPlainText(input.articles[0].story.articleData.headline));
});
for(const radius of [0,3,12,80])test(`body and heading paint clips share all four corners at radius ${radius}`,()=>{
 const layout=capture().articles[0].layout,frame={x:0,y:0,width:450,height:500},r=deriveTextRegion(layout.headline);
 layout.headline=paintRegionBlock(layout.headline,{...r,style:{...r.style,backgroundColor:"#000000"}});
 layout.body.fill="#edf3f8";layout.containerStyles={article:{containerBorderRadius:radius,containerBorderWidth:2}} as ArticleLayout["containerStyles"];
 const result=resolveSandboxBackgrounds(frame,layout),clip=result.sandboxBodyBackground!.clip!;
 assert.deepEqual(clip,{x:1,y:1,width:448,height:498,radius:Math.max(0,radius-1)});
 assert.deepEqual(result.headline.sandboxBackground!.clip,clip);assert.deepEqual(result.body.columns,layout.body.columns);
});
test("Wizard kicker, strap, credits, bulletin and inline points receive stable child identities",()=>{
 const input=capture(),l=input.articles[0].layout;
 l.kicker={x:0,y:0,width:140,height:12,textBlock:{...l.subheadline,text:"Kicker",width:140,height:12},fill:"transparent",cornerRadius:0,padding:0};
 l.strap={...l.kicker,textBlock:{...l.kicker.textBlock,text:"Secondary heading"}};
 l.inlineSubheadline=[{...l.subheadline,text:"First inline point"},{...l.subheadline,y:90,text:"Second inline point"}];
 l.factBox={x:240,y:180,width:180,height:100,padding:3,fill:"#edf3f8",stroke:"#111111",strokeWidth:.5,headline:{...l.subheadline,text:""},bullets:[{...l.subheadline,text:"First fact"},{...l.subheadline,text:"Second fact"}]};
 const page=cloneGeneratedPage(input),roles=page.elements.map(e=>e.semantic?.role);
 for(const role of ["kicker","strap","bulletin"])assert.ok(roles.includes(role as never),role);
 const children=page.elements.filter(e=>e.semantic?.role==="inlineSubheading");assert.equal(children.length,2);assert.notEqual(children[0].id,children[1].id);
 const reopened=parseSandboxDocument(JSON.parse(JSON.stringify(page)));
 assert.deepEqual(reopened.elements.map(e=>e.id),page.elements.map(e=>e.id));
 const parent=page.elements[0],old=compileLayout(page).slots[0];parent.style.radius=12;parent.article!.appearance={backgroundColor:"#edf3f8"};
 assert.equal(regionGeometrySignature(compileLayout(page).slots[0]),regionGeometrySignature(old));
 const result=composeEditorialPage(page).articles[0].layout;assert.equal(result.kicker!.textBlock.text,"Kicker");assert.equal(result.strap!.textBlock.text,"Secondary heading");assert.equal(result.inlineSubheadline!.length,2);assert.equal(result.factBox!.bullets.length,2);
});

test("older generated drafts gain deterministic missing child IDs and retain exact native copy",()=>{
 const input=capture(),l=input.articles[0].layout;
 l.kicker={x:0,y:0,width:140,height:12,textBlock:{...l.subheadline,text:"Saved kicker",width:140,height:12},fill:"transparent",cornerRadius:0,padding:0};
 l.inlineSubheadline=[{...l.subheadline,y:110,text:"Saved inline point"}];
 const legacy=cloneGeneratedPage(input),parent=legacy.elements[0],binding=legacy.editorial!.assignments[parent.id];
 legacy.elements=legacy.elements.filter(e=>!["kicker","inlineSubheading"].includes(e.semantic?.role??""));
 legacy.generatedOrigin!.elementIds=legacy.elements.map(e=>e.id);
 binding.generatedSnapshot!.baselineSlot=compileLayout(legacy).slots[0];
 assert.ok(isPristineGeneratedPage(legacy));
 const before=JSON.stringify(legacy),upgraded=upgradeGeneratedChildren(legacy),again=upgradeGeneratedChildren(upgraded);
 assert.ok(isPristineGeneratedPage(upgraded),"Editor-only identity migration must preserve exact native export eligibility");
 assert.equal(JSON.stringify(legacy),before);assert.equal(again,upgraded,"Already-normalized drafts must be a no-op");
 assert.ok(upgraded.elements.some(e=>e.semantic?.role==="kicker"));assert.ok(upgraded.elements.some(e=>e.semantic?.role==="inlineSubheading"));
 const result=composeEditorialPage(upgraded).articles[0];assert.equal(result.layout.kicker!.textBlock.text,"Saved kicker");assert.equal(result.layout.inlineSubheadline![0].text,"Saved inline point");assert.deepEqual(result.layout.body,l.body);
 assert.deepEqual(upgradeGeneratedChildren(JSON.parse(before)).elements.map(e=>e.id),upgraded.elements.map(e=>e.id));
});
test("inherited native character spacing is accepted only with its matching saved baseline",()=>{
 const input=capture();input.articles[0].layout.body.columns[0].lines[0].style.letterSpacing=2.4;
 const page=cloneGeneratedPage(input);assert.doesNotThrow(()=>parseSandboxDocument(page));
 const changed=structuredClone(page);changed.elements.find(e=>e.semantic?.role==="body")!.text!.region.style.letterSpacing=3;
 assert.throws(()=>parseSandboxDocument(changed),/typography/);
});

test("inline point hit testing follows composed header reflow instead of stale authored bounds",()=>{
 const input=capture(),l=input.articles[0].layout;
 l.inlineSubheadline=[{...l.subheadline,y:100,text:"Independent point"}];
 const page=cloneGeneratedPage(input),parent=page.elements[0],child=page.elements.find(e=>e.semantic?.role==="inlineSubheading")!;
 const item=composeEditorialPage(page).articles[0],block=item.layout.inlineSubheadline![0];
 item.layout.inlineSubheadline=[{...block,y:block.y+45}];
 const before=JSON.stringify(page),point={x:parent.bounds.x+block.x+4,y:parent.bounds.y+block.y+48};
 assert.deepEqual(previewEditTarget(page,[item],parent.id,point),{id:child.id});
 assert.equal(JSON.stringify(page),before,"Selection must never rewrite authored coordinates");
});

test("a rounded body component retains its own paint radius inside a different parent radius",()=>{
 const input=capture(),page=cloneGeneratedPage(input),parent=page.elements[0];
 parent.style.radius=24;
 const body=page.elements.find(e=>e.semantic?.role==="body")!;body.style.radius=9;body.text!.region.style.backgroundColor="#edf3f8";
 const result=composeEditorialPage(page).articles[0];
 assert.equal(result.layout.sandboxBodyBackground!.radius,9);
 assert.equal(result.layout.sandboxBodyBackground!.clip!.radius,24);
 assert.deepEqual(result.layout.body.columns,input.articles[0].layout.body.columns.map(c=>({...c,lines:c.lines.map(l=>({...l,style:{...l.style,opacity:l.style.opacity??1}}))})));
});

test("removing a saved body background clears its paint without changing native lines",()=>{
 const input=capture(),layout=input.articles[0].layout;
 layout.body.fill="#edf3f8";layout.sandboxBodyBackground={bounds:layout.body,fill:"#edf3f8",opacity:1,radius:8};
 const page=cloneGeneratedPage(input),body=page.elements.find(e=>e.semantic?.role==="body")!;
 body.text!.region.style.backgroundColor="none";
 const result=composeEditorialPage(page).articles[0];
 assert.equal(result.layout.sandboxBodyBackground,undefined);
 assert.deepEqual(result.layout.body.columns,layout.body.columns.map(c=>({...c,lines:c.lines.map(l=>({...l,style:{...l.style,opacity:l.style.opacity??1}}))})));
});
