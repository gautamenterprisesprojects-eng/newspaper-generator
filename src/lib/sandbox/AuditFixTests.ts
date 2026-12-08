import test from "node:test";
import assert from "node:assert/strict";
import {createElement,createSandboxDocument,pt} from "./model";
import {createRegion,deriveTextRegion,editRegion,attachRegionsToImage} from "./regions";
import {directRegionDefaults} from "./directRegions";
import {findFrameSpace} from "./placement";
import {addTextBoxPart} from "./textBoxModel";
import {compileLayout} from "./compiler";
import {createSemanticChild} from "./semanticChildren";
const projection=()=>{const caption=createRegion({x:10,y:153,width:120,height:20});caption.xMode=caption.yMode=caption.widthMode=caption.heightMode="MANUAL";caption.autoFit=false;return {version:1 as const,referenceWidth:400,autoStack:false,pushBody:false,regions:{caption},defaults:{caption:structuredClone(caption)},referenceImage:{x:10,y:70,width:120,height:80}};};
test("direct projected caption becomes automatic and follows the current photo bottom",()=>{
 const m=projection(),before=structuredClone(m);m.regions.caption.style.backgroundColor="#edf3f8";
 const next=attachRegionsToImage(directRegionDefaults(m),{x:20,y:80,width:140,height:200});
 assert.equal(next.regions.caption!.y,283);assert.equal(next.regions.caption!.width,140);
 assert.equal(next.regions.caption!.style.backgroundColor,"#edf3f8");assert.deepEqual(m.referenceImage,before.referenceImage);
});
test("direct projection preserves an operator's manual caption dimensions and position",()=>{
 const changed=editRegion(projection(),"caption",{x:30,y:260,width:110,height:45});
 const next=attachRegionsToImage(directRegionDefaults(changed),{x:20,y:80,width:140,height:200});
 assert.deepEqual(next.regions.caption,changed.regions.caption);
});
test("Wizard semantic regions retain all authored modes and geometry",()=>{
 const m={...projection(),semanticIndependent:true};assert.equal(directRegionDefaults(m),m);
});
test("small facts can fit a wide shallow text box without weakening article frame minima",()=>{
 const e=createElement("text",{x:30,y:90,width:pt(318),height:pt(80)});e.text!.copy="A short factual report.";
 const next=addTextBoxPart(e,"fact",60);assert.ok(next.element.text!.news!.parts[0].region.height<pt(25));
 assert.equal(findFrameSpace({x:0,y:0,width:200,height:60},[],{width:100,height:40},3),undefined);
 assert.equal(e.text!.news,undefined);
});
for(const mode of ["object","rounded","circle"] as const)test(`${mode} respects explicit wrap while preserving shape`,()=>{
 const d=createSandboxDocument(),frame=createElement("article",{x:30,y:80,width:400,height:600});
 const image=createSemanticChild("image",{x:100,y:200,width:120,height:140});image.image!.ownerArticleId=frame.id;image.shape={mode,padding:3};d.elements=[frame,image];
 for(const wrap of ["newspaper","rectangular","above-below","none"] as const){image.image!.wrap=wrap;const slot=compileLayout(d,undefined,{allowLayoutErrors:true}).slots[0];assert.equal(slot.settings.sandbox.imageFlowBands,wrap==="newspaper");assert.equal(slot.settings.sandbox.wrap,wrap==="newspaper"?"none":wrap);assert.equal(slot.settings.sandbox.imageShape!.mode,mode);}
});

import {previewValidation} from "./previewValidation";
test("visible clipping cannot report Ready despite structurally valid frames",()=>{
 const issue={kind:"overflow" as const,region:"caption" as const,depth:0,message:"Caption does not fit."};
 const a={story:{id:"story",name:"Test story"},regionIssues:[issue]} as any;
 const report=previewValidation({valid:true,issues:[]},[a]);assert.equal(report.valid,false);assert.equal(report.issues[0].elementId,"story");assert.match(report.issues[0].message,/Caption does not fit/);
 assert.equal(previewValidation({valid:true,issues:[]},[]).valid,true);
 assert.equal(previewValidation({valid:true,issues:[]},[],"Font composition failed").valid,false);
});

test("choosing manual geometry after direct migration remains manual at the old dimensions",()=>{
 const automatic=directRegionDefaults(projection()),manual=editRegion(automatic,"caption",{height:20,y:153});
 const next=directRegionDefaults(manual);assert.equal(next.regions.caption!.heightMode,"MANUAL");assert.equal(next.regions.caption!.yMode,"MANUAL");
});

import {trimSandboxHeading,regionCopy} from "./regionComposition";
test("Hindi final punctuation does not create a heading-only row and accented letters remain intact",()=>{
 assert.equal(trimSandboxHeading("\u0916\u092c\u0930\u0964"),"\u0916\u092c\u0930");assert.equal(trimSandboxHeading("\u0916\u092c\u0930\u0965"),"\u0916\u092c\u0930");assert.equal(trimSandboxHeading("Title..."),"Title");assert.equal(trimSandboxHeading("caf\u00e9"),"caf\u00e9");
});
test("automatic Sandbox byline uses a real newspaper separator without changing stored source",()=>{
 const binding={canonicalStoryId:"story",language:"english",variant:"auto",source:{id:"story",language:"english",category:"National",headline:"A news headline",body:"A complete report.",place:"Bhopal"},edits:{newspaperName:"PageMint"}} as any;
 const before=structuredClone(binding);assert.equal(regionCopy(binding,"byline"),"PageMint \u2022 Bhopal");assert.deepEqual(binding,before);
 binding.edits.byline="Reporter supplied byline";assert.equal(regionCopy(binding,"byline"),"Reporter supplied byline");
});
