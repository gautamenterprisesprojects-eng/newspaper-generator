import {test} from "node:test";
import assert from "node:assert/strict";
import {createSandboxDocument,createElement,contentBounds} from "./model";
import {sandboxBodyColumns,snapSandboxPhoto,initialSandboxPhoto} from "./photoSnap";
import {clampSandboxZoom,wheelSandboxZoom,anchoredSandboxScroll} from "./viewportZoom";
import {compileLayout} from "./compiler";
import {parseSandboxDocument} from "./validator";

test("editor zoom remains bounded and can keep a document point under the pointer",()=>{
 assert.equal(clampSandboxZoom(.01),.2);assert.equal(clampSandboxZoom(20),3);assert.ok(wheelSandboxZoom(.55,-100)>.55);assert.ok(wheelSandboxZoom(.55,100)<.55);
 const oldLeft=50,oldZoom=.5,point=300,client=oldLeft+point*oldZoom,newZoom=1.3,newLeft=25,scroll=anchoredSandboxScroll(newLeft,point,newZoom,client);assert.equal(newLeft-scroll+point*newZoom,client);
});
test("photos start on an inner column edge and resize to gutter edges without changing height",()=>{
 const d=createSandboxDocument(),owner=createElement("article",{x:30,y:80,width:540,height:600});owner.article!.columns=3;d.elements=[owner];const cols=sandboxBodyColumns(owner,d.pageMaster.gutter*72),start=initialSandboxPhoto(owner,d.pageMaster.gutter*72);assert.equal(start.x,cols[0].x);assert.equal(start.width,cols[0].width);
 const photo=createElement("image",start,"standard",owner.id);d.elements.push(photo);const bounds={...start,width:cols[1].x+cols[1].width-start.x-1.5,height:87.3},snapped=snapSandboxPhoto(d,photo,bounds,3,true);assert.equal(snapped.x+snapped.width,cols[1].x+cols[1].width);assert.equal(snapped.height,87.3);
 const free={...bounds,width:119.137};assert.deepEqual(snapSandboxPhoto(d,photo,free,0,true),free);assert.deepEqual(snapSandboxPhoto(d,photo,free,.01,true),free);
});
test("dragging a photo snaps its edge while preserving arbitrary manual dimensions",()=>{
 const d=createSandboxDocument(),owner=createElement("article",{x:30,y:80,width:540,height:600});owner.article!.columns=3;d.elements=[owner];const cols=sandboxBodyColumns(owner,d.pageMaster.gutter*72),photo=createElement("image",{x:cols[1].x+2,y:150,width:80.123,height:67.987},"standard",owner.id);d.elements.push(photo);const b=snapSandboxPhoto(d,photo,photo.bounds,3);assert.equal(b.x,cols[1].x);assert.equal(b.width,80.123);assert.equal(b.height,67.987);
});
test("layout artwork reserves text space in every intersected article and hidden artwork does not",()=>{
 const d=createSandboxDocument(),area=contentBounds(d),w=(area.width-6)/2,left=createElement("article",{x:area.x,y:area.y,width:w,height:area.height}),right=createElement("article",{x:area.x+w+6,y:area.y,width:w,height:area.height}),art=createElement("artwork",{x:area.x+w-20,y:area.y+30,width:46,height:40});art.assetId="qa";d.assets.qa={id:"qa",name:"QA artwork",mimeType:"image/png",dataUrl:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAFElEQVR4nGOctvMsAzbAhFWUThIAPCICKKp6gm8AAAAASUVORK5CYII="};d.elements=[left,right,art];const result=compileLayout(d);for(const slot of result.slots){assert.equal(slot.settings.reservedRegions?.length,1);assert.equal(slot.settings.sandbox.artworkBounds?.length,1);assert.equal(slot.settings.sandbox.artworkBounds![0].x+slot.x,art.bounds.x-72/25.4*1.2);}
 art.hidden=true;for(const slot of compileLayout(d).slots){assert.equal(slot.settings.reservedRegions?.length,0);assert.equal(slot.settings.sandbox.artworkBounds,undefined);}
});
test("article border state is validated and compiles to a print outline without a schema change",()=>{
 const d=createSandboxDocument(),a=createElement("article",contentBounds(d));d.elements=[a];assert.equal(compileLayout(d).slots[0].settings.sandbox.articleBorder?.width,.5);a.article!.border=true;assert.equal(compileLayout(d).slots[0].settings.sandbox.articleBorder?.width,.5);a.article!.border=false;assert.equal(compileLayout(d).slots[0].settings.sandbox.articleBorder?.width,0);(a.article as unknown as {border:string}).border="yes";assert.throws(()=>parseSandboxDocument(d),/border/);
});
