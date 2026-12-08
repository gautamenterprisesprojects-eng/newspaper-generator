import {test} from "node:test";
import assert from "node:assert/strict";
import {createSandboxDocument,createElement} from "./model";
import {createSemanticChild} from "./semanticChildren";
import {preserveCaptionBodyTypography} from "./captionTypography";
import {emptyHistory,recordLayout,stepHistory} from "./history";
import {parseSandboxDocument} from "./validator";
import type {SandboxSample} from "./sample";
function fixture(){
 const d=createSandboxDocument(),p=createElement("article",{x:20,y:40,width:600,height:500});
 const b=createSemanticChild("body",{x:25,y:100,width:590,height:430}),c=createSemanticChild("caption",{x:220,y:220,width:300,height:20}),photo=createSemanticChild("image",{x:220,y:110,width:300,height:100});
 b.ownerArticleId=c.ownerArticleId=p.id;photo.image!.ownerArticleId=p.id;
 b.text!.region.style.letterSpacing=0;b.text!.region.columns=3;
 d.elements=[p,b,c,photo];
 const style={fontFamily:"Arial",fontSize:11,fontStyle:"550",lineHeight:1.25,letterSpacing:.25,wordSpacing:.2,align:"justify" as const};
 const samples=[{story:{id:p.id},layout:{body:{columns:[{width:190,lines:[{text:"Existing visible body",height:13.75,style}]}]}}}] as SandboxSample[];
 const next=structuredClone(d);next.elements.find(e=>e.id===c.id)!.text!.region.style.fontSize=14;
 return {d,next,p,b,c,photo,samples,style};
}
test("caption type changes retain the visible body size, leading, tracking, word spacing and alignment",()=>{
 const {d,next,b,c,samples,style}=fixture(),prior=JSON.stringify(d),out=preserveCaptionBodyTypography(d,next,samples),body=out.elements.find(e=>e.id===b.id)!.text!.region;
 assert.equal(body.preserveTypography,true);assert.equal(body.style.fontWeight,550);assert.equal(body.style.fontSize,style.fontSize);assert.equal(body.style.lineSpacing,style.lineHeight);assert.equal(body.style.letterSpacing,style.letterSpacing);assert.equal(body.style.wordSpacing,style.wordSpacing);assert.equal(body.style.alignment,style.align);
 assert.equal(out.elements.find(e=>e.id===c.id)!.text!.region.style.fontSize,14);assert.equal(out.elements.find(e=>e.id===c.id)!.text!.region.heightMode,"AUTO");assert.equal(JSON.stringify(d),prior);
 assert.deepEqual(out.elements.map(e=>e.bounds),d.elements.map(e=>e.bounds));
});
test("repeated caption edits preserve the same body metrics and are an atomic undoable document edit",()=>{
 const {d,next,c,b,samples}=fixture(),first=preserveCaptionBodyTypography(d,next,samples),change=structuredClone(first);change.elements.find(e=>e.id===c.id)!.text!.region.style.fontSize=7;
 const out=preserveCaptionBodyTypography(first,change,samples);assert.deepEqual(out.elements.find(e=>e.id===b.id)!.text!.region,first.elements.find(e=>e.id===b.id)!.text!.region);
 const h=recordLayout(emptyHistory(),d,first);assert.deepEqual(stepHistory(first,h).document,d);
});
test("ordinary caption paint, article resize and simultaneous body font edits keep their existing fitting path",()=>{
 for(const kind of ["paint","resize","body"]){const {d,next,p,b,c,samples}=fixture();
  if(kind==="paint"){next.elements.find(e=>e.id===c.id)!.text!.region.style.fontSize=d.elements.find(e=>e.id===c.id)!.text!.region.style.fontSize;next.elements.find(e=>e.id===c.id)!.text!.region.style.textColor="#ff0000";}
  if(kind==="resize")next.elements.find(e=>e.id===p.id)!.bounds.width+=50;
  if(kind==="body")next.elements.find(e=>e.id===b.id)!.text!.region.style.fontSize=16;
  assert.equal(preserveCaptionBodyTypography(d,next,samples).elements.find(e=>e.id===b.id)!.text!.region.preserveTypography,undefined);
 }
});
test("later body columns, manual body geometry, font edits and image resizing release the caption type lock",()=>{
 for(const kind of ["columns","bounds","font","photo"]){const {d,next,b,photo,samples}=fixture(),first=preserveCaptionBodyTypography(d,next,samples),change=structuredClone(first),body=change.elements.find(e=>e.id===b.id)!;
  if(kind==="columns")body.text!.region.columns=2;
  if(kind==="bounds")body.bounds.width-=50;
  if(kind==="font")body.text!.region.style.fontSize=13;
  if(kind==="photo")change.elements.find(e=>e.id===photo.id)!.bounds.width-=50;
  assert.equal(preserveCaptionBodyTypography(first,change,samples).elements.find(e=>e.id===b.id)!.text!.region.preserveTypography,undefined);
 }
});
test("the preservation flag and captured type survive document validation and JSON draft roundtrip",()=>{
 const {d,next,b,samples}=fixture(),out=preserveCaptionBodyTypography(d,next,samples),copy=parseSandboxDocument(JSON.parse(JSON.stringify(out)));
 assert.equal(copy.elements.find(e=>e.id===b.id)!.text!.region.preserveTypography,true);assert.deepEqual(copy.elements.find(e=>e.id===b.id)!.text!.region.style,out.elements.find(e=>e.id===b.id)!.text!.region.style);
});

test("moving a complete article keeps its caption typography protection without changing any body metrics",()=>{
 const {d,next,samples,b}=fixture(),first=preserveCaptionBodyTypography(d,next,samples),moved={...first,elements:first.elements.map(e=>({...e,bounds:{...e.bounds,x:e.bounds.x+17,y:e.bounds.y+23}}))};
 const out=preserveCaptionBodyTypography(first,moved,samples);assert.equal(out,moved);assert.equal(out.elements.find(e=>e.id===b.id)!.text!.region.preserveTypography,true);
});

test("resizing after caption editing restores the authored body type so the existing resize fitter can run again",()=>{
 const {d,next,p,b,samples}=fixture();samples[0].layout.body.columns[0].lines[0].style.fontSize=15;samples[0].layout.body.columns[0].lines[0].height=18.75;
 const original=structuredClone(b.text!.region.style),first=preserveCaptionBodyTypography(d,next,samples),moved=structuredClone(first);moved.elements.find(e=>e.id===p.id)!.bounds.width+=100;
 const out=preserveCaptionBodyTypography(first,moved,samples),body=out.elements.find(e=>e.id===b.id)!.text!.region;assert.equal(body.preserveTypography,undefined);assert.equal(body.captionTypographyOrigin,undefined);assert.deepEqual(body.style,original);
});

test("caption formatting preserves the measured imported column gutter without changing its authored Auto setting",()=>{
 const {d,next,b,samples}=fixture(),out=preserveCaptionBodyTypography(d,next,samples),r=out.elements.find(e=>e.id===b.id)!.text!.region;assert.equal(r.preservedGutter,10);assert.equal(r.gutter,b.text!.region.gutter);const parsed=parseSandboxDocument(JSON.parse(JSON.stringify(out)));assert.equal(parsed.elements.find(e=>e.id===b.id)!.text!.region.preservedGutter,10);
});


test("caption-only resizing preserves visible body type without replacing a manually chosen height",()=>{
 const {d,b,c,samples}=fixture(),next=structuredClone(d),cap=next.elements.find(e=>e.id===c.id)!;
 cap.bounds={...cap.bounds,width:220,height:50};cap.text!.region={...cap.text!.region,width:220,height:50,heightMode:"MANUAL"};
 const out=preserveCaptionBodyTypography(d,next,samples),body=out.elements.find(e=>e.id===b.id)!.text!.region;
 assert.equal(body.preserveTypography,true);assert.equal(body.style.fontSize,11);assert.equal(body.style.fontWeight,550);
 assert.equal(out.elements.find(e=>e.id===c.id)!.text!.region.heightMode,"MANUAL");assert.equal(out.elements.find(e=>e.id===c.id)!.bounds.height,50);
});
