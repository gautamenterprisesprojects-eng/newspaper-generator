import {test} from "node:test";
import assert from "node:assert/strict";
import {createSemanticChild} from "./semanticChildren";
import {commitCaptionBounds} from "./captionGeometry";
import {createSandboxDocument} from "./model";
import {parseSandboxDocument} from "./validator";
import {emptyHistory,recordLayout,stepHistory} from "./history";

test("caption corner resize after a font edit retains the chosen height and independent type",()=>{
 const c=createSemanticChild("caption",{x:100,y:220,width:300,height:6});
 c.text!.region.heightMode="AUTO";c.text!.region.style.fontSize=12;
 const displayed={...c.bounds,height:25},bounds={...displayed,width:240,height:65},before=JSON.stringify(c);
 const next=commitCaptionBounds({...c,bounds},bounds,displayed);
 assert.equal(next.text!.region.heightMode,"MANUAL");assert.equal(next.text!.region.height,65);assert.equal(next.text!.region.width,240);
 assert.deepEqual(next.text!.region.style,c.text!.region.style);assert.equal(JSON.stringify(c),before);
 const d=createSandboxDocument();d.elements=[c];const n={...d,elements:[next]},h=recordLayout(emptyHistory(),d,n);
 assert.deepEqual(stepHistory(n,h).document,d);assert.deepEqual(parseSandboxDocument(JSON.parse(JSON.stringify(n))).elements[0],next);
});

test("moving a measured automatic caption keeps automatic height despite the archived height difference",()=>{
 const c=createSemanticChild("caption",{x:100,y:220,width:300,height:6});c.text!.region.heightMode="AUTO";
 const shown={...c.bounds,height:25},bounds={...shown,x:120,y:240},moved={...c,bounds};
 assert.equal(commitCaptionBounds(moved,bounds,shown),moved);assert.equal(moved.text!.region.heightMode,"AUTO");
});

test("width-only caption handles preserve text-height reflow while explicit height properties become manual",()=>{
 const c=createSemanticChild("caption",{x:100,y:220,width:300,height:6});c.text!.region.heightMode="AUTO";
 const shown={...c.bounds,height:25},bounds={...shown,width:220},next=commitCaptionBounds({...c,bounds},bounds,shown);
 assert.equal(next.text!.region.width,220);assert.equal(next.text!.region.heightMode,"AUTO");
 const propertyBounds={...c.bounds,height:50},property=commitCaptionBounds({...c,bounds:propertyBounds},propertyBounds,c.bounds);
 assert.equal(property.text!.region.heightMode,"MANUAL");assert.equal(property.text!.region.height,50);
});

test("caption geometry handling leaves other fields and pure translations untouched",()=>{
 for(const role of ["headline","body","byline","subheadline"] as const){const c=createSemanticChild(role,{x:100,y:220,width:300,height:30});assert.equal(commitCaptionBounds(c,{...c.bounds,width:200,height:60}),c);}
});
