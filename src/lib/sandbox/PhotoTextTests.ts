import test from "node:test";
import assert from "node:assert/strict";
import {createPhotoText,resolvePhotoText,updatePhotoText,validatePhotoText,photoTextElement,composePhotoTextLayers,placePhotoText,safePhotoTextRegion} from "./photoText";
import {createSandboxDocument,createElement} from "./model";
import {addTextBoxPart} from "./textBoxModel";
import {parseSandboxDocument,validateLayout} from "./validator";
import {PLACEHOLDER_PNG} from "./autoLayout";
import {emptyHistory,recordLayout,stepHistory} from "./history";
const photo={x:30,y:150,width:400,height:240};

test("photo text follows both axes of a resized photo without changing font size or copy",()=>{
 const o=createPhotoText("title",photo);o.copy="वैभव की बेहतरीन बल्लेबाजी";const before=structuredClone(o);
 const resized={x:80,y:300,width:600,height:120},r=resolvePhotoText(o,resized);
 assert.equal(r.x,o.region.x*1.5);assert.equal(r.width,o.region.width*1.5);assert.equal(r.y,o.region.y*.5);assert.equal(r.height,o.region.height*.5);assert.equal(r.style.fontSize,o.region.style.fontSize);
 const e=photoTextElement(o,resized,"photo");assert.equal(e.bounds.x,resized.x+r.x);assert.equal(e.bounds.y,resized.y+r.y);assert.equal(e.text!.copy,o.copy);assert.deepEqual(o,before);
});
test("headline, side highlights and bottom strips are separate transparent/coloured text layers",()=>{
 const a=createPhotoText("top",photo),b=createPhotoText("left",photo,"left"),c=createPhotoText("bottom",photo,"bottom");
 assert.equal(a.copy,"");assert.equal(a.region.style.backgroundColor,"#ffffff");assert.equal(b.region.style.backgroundColor,"none");assert.equal(b.region.style.textColor,"#007eac");assert.equal(c.region.style.textColor,"#ffffff");assert.equal(c.region.style.backgroundOpacity,75);assert.ok(b.region.width<a.region.width);validatePhotoText([a,b,c]);
});
test("normalising one edited overlay preserves every sibling and locked overlay",()=>{
 const a=createPhotoText("a",photo),b={...createPhotoText("b",photo),locked:true},resized={...photo,width:600};
 const before=structuredClone([a,b]),next=updatePhotoText([a,b],"a",resized,{copy:"New highlight"});
 assert.deepEqual(next[1],b);assert.equal(next[0].referenceWidth,600);assert.equal(next[0].region.width,a.region.width*1.5);assert.equal(next[0].copy,"New highlight");assert.deepEqual([a,b],before);assert.deepEqual(updatePhotoText(next,"b",resized,{copy:"Wrong"}),next);
});
test("text frames stay within the photo after a large move, resize or tiny reference",()=>{
 const o=createPhotoText("o",photo);o.region={...o.region,x:900,y:900,width:800,height:600,padding:20};
 const r=resolvePhotoText(o,photo);assert.equal(r.x,0);assert.equal(r.y,0);assert.equal(r.width,photo.width);assert.equal(r.height,photo.height);
 assert.ok(r.padding>=0);const bad={...o,referenceWidth:Number.MIN_VALUE};assert.ok(Number.isFinite(resolvePhotoText(bad,photo).width));assert.throws(()=>validatePhotoText([bad]),/Invalid/);
});
test("portable story-photo overlays remain deliberate while unrelated text/photo overlap stays invalid",()=>{
 const d=createSandboxDocument(),article=createElement("article",{x:35,y:90,width:500,height:600}),image=createElement("image",{x:60,y:200,width:400,height:240},undefined,article.id);image.image!.textOverlays=[{...createPhotoText("o",photo),copy:"Photo headline"}];d.elements=[article,image];
 const reopened=parseSandboxDocument(JSON.parse(JSON.stringify(d)));assert.deepEqual(reopened.elements[1].image!.textOverlays,image.image!.textOverlays);assert.ok(!validateLayout(d).issues.some(i=>i.code==="text-photo"));
 d.elements.push(createElement("text",{x:70,y:210,width:200,height:100}));assert.ok(validateLayout(d).issues.some(i=>i.code==="text-photo"));
});
test("manual text-box image captions, body, source bytes and overlay styles survive draft parsing",()=>{
 const d=createSandboxDocument();let e=createElement("text",{x:35,y:90,width:500,height:600});e.text!.copy="Manually written body.\nAnother paragraph.";e=addTextBoxPart(e,"image",0,{dataUrl:PLACEHOLDER_PNG,name:"photo.png"}).element;
 const image=e.text!.news!.parts[0];image.image!.caption="Caption stays below the image.";image.image!.textOverlays=[{...createPhotoText("o",image.region,"bottom"),copy:"भारत की जीत"}];d.elements=[e];
 const reopened=parseSandboxDocument(JSON.parse(JSON.stringify(d)));assert.deepEqual(JSON.parse(JSON.stringify(reopened.elements[0].text)),JSON.parse(JSON.stringify(e.text)));assert.equal(reopened.elements[0].text!.news!.parts[0].image!.dataUrl,PLACEHOLDER_PNG);
});
test("malformed photo text schemas cannot bypass portable document validation",()=>{
 const o=createPhotoText("o",photo);for(const bad of [{...o,copy:5},{...o,locked:"yes"},{...o,referenceHeight:0},{...o,region:{...o.region,style:{...o.region.style,textColor:"url(x)"}}}])assert.throws(()=>validatePhotoText([bad as typeof o]));
 assert.throws(()=>validatePhotoText([o,o]));assert.throws(()=>validatePhotoText(Array.from({length:13},(_,i)=>({...o,id:String(i)}))));
});
test("photo overlay additions and removals use the existing single-step Undo/Redo history",()=>{
 const before=createSandboxDocument(),e=createElement("article",{x:35,y:90,width:500,height:600}),image=createElement("image",photo,undefined,e.id);before.elements=[e,image];const after=structuredClone(before);after.elements[1].image!.textOverlays=[createPhotoText("o",photo)];
 const h=recordLayout(emptyHistory(),before,after),undo=stepHistory(after,h);assert.deepEqual(undo.document,before);assert.deepEqual(stepHistory(undo.document,undo.history,true).document,after);
});
test("hidden photo lettering is omitted; visible overlay layers preserve the photo clipping rectangle",()=>{
 const a=createPhotoText("a",photo),b=createPhotoText("b",photo);a.region.autoFit=false;b.region.visible=false;let count=0;
 const layers=composePhotoTextLayers([a,b],photo,"owner",element=>{count++;return {story:element.bounds as never,layout:{} as never,overflow:true};});
 assert.equal(count,1);assert.equal(layers.length,1);assert.deepEqual(layers[0].clip,photo);assert.equal(layers[0].issues.length,1);assert.equal(layers[0].overlayId,"a");
});
test("photo lettering automatic fit uses the largest fitting native font and preserves the authored size",()=>{
 const a=createPhotoText("a",photo);a.copy="A headline";const initial=a.region.style.fontSize;
 const layers=composePhotoTextLayers([a],photo,"owner",e=>({story:e.bounds as never,layout:{} as never,overflow:e.text!.region.style.fontSize>11}));
 assert.equal(layers[0].overflow,false);assert.ok(layers[0].element.text!.region.style.fontSize<=11);assert.ok(layers[0].element.text!.region.style.fontSize>10.95);assert.equal(a.region.style.fontSize,initial);assert.equal(layers[0].element.text!.copy,a.copy);
});
test("impossible photo lettering uses the minimum font, reports overflow and retains every source character",()=>{
 const a=createPhotoText("a",photo);a.copy="Long photo copy ".repeat(100);
 const layers=composePhotoTextLayers([a],photo,"owner",e=>({story:e.bounds as never,layout:{} as never,overflow:true}));
 assert.equal(layers[0].element.text!.region.style.fontSize,6);assert.equal(layers[0].element.text!.copy,a.copy);assert.equal(layers[0].overflow,true);assert.equal(layers[0].issues.length,1);
});
const collision=(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number})=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
test("repeated photo-text additions choose clear space instead of covering the previous headline",()=>{
 const overlays=[] as ReturnType<typeof createPhotoText>[];
 for(let i=0;i<4;i++)overlays.push(placePhotoText(createPhotoText(String(i),photo),photo,overlays));
 for(const [i,a]of overlays.entries())for(const b of overlays.slice(i+1))assert.equal(collision(a.region,b.region),false);
 assert.deepEqual(overlays[0],createPhotoText("0",photo));validatePhotoText(overlays);
});
test("moving photo lettering keeps its dimensions and stops before neighbouring text",()=>{
 const a=createPhotoText("left",photo,"left"),b=createPhotoText("bottom",photo,"bottom"),before=structuredClone([a,b]);
 const r=safePhotoTextRegion({...a.region,y:100},photo,[b]);assert.ok(r);assert.equal(r.width,a.region.width);assert.equal(r.height,a.region.height);assert.equal(collision(r,b.region),false);assert.deepEqual([a,b],before);
});
test("resizing photo lettering stops at another strip and preserves its font and valid padding",()=>{
 const a=createPhotoText("left",photo,"left"),b=createPhotoText("bottom",photo,"bottom"),r=safePhotoTextRegion({...a.region,width:a.region.width+40,height:150,padding:20},photo,[b],true);
 assert.ok(r);assert.ok(r.width>a.region.width);assert.ok(r.y+r.height<=b.region.y-1+.01);assert.equal(collision(r,b.region),false);assert.equal(r.style.fontSize,a.region.style.fontSize);assert.ok(r.padding<=r.height/2);validatePhotoText([{...a,region:r}]);
});
test("a full locked photo-text frame is never displaced and hidden lettering releases its space",()=>{
 const barrier={...createPhotoText("full",photo),locked:true};barrier.region={...barrier.region,x:0,y:0,width:photo.width,height:photo.height};const before=structuredClone(barrier),a=createPhotoText("new",photo);
 assert.equal(safePhotoTextRegion(a.region,photo,[barrier]),undefined);assert.throws(()=>placePhotoText(a,photo,[barrier]),/No clear space/);assert.deepEqual(barrier,before);barrier.region.visible=false;assert.ok(safePhotoTextRegion(a.region,photo,[barrier]));
});
test("an imported overlapping lettering draft is reported without moving or deleting its source",()=>{
 const a=createPhotoText("a",photo),b={...createPhotoText("b",photo),locked:true},before=structuredClone([a,b]);
 const layers=composePhotoTextLayers([a,b],photo,"owner",e=>({story:e.bounds as never,layout:{} as never,overflow:false}));assert.ok(layers[0].issues.some(i=>i.includes("overlaps another")));assert.deepEqual([a,b],before);
});
