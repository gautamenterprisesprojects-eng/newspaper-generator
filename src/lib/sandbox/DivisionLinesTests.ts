import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFArray, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { divisionLineSegments, divisionSides } from "./divisionLines";
import { paintDivisionLines } from "./divisionLinesPdf";
import { createElement, createSandboxDocument } from "./model";
import { parseSandboxDocument } from "./validator";
import { emptyHistory, recordLayout, stepHistory } from "./history";

for (const kind of ["article", "text"] as const) {
 test(`${kind}: all 16 side combinations are optional, independent and contained`, () => {
  const element = createElement(kind, {x:20,y:80,width:200,height:300});
  assert.deepEqual(divisionLineSegments(element), []);
  for (let mask=0;mask<16;mask++) {
   const value={...element,divisionLines:Object.fromEntries(divisionSides.map((side,i)=>[side,!!(mask&1<<i)]))};
   const lines=divisionLineSegments(value);
   assert.deepEqual(lines.map(line=>line.side), divisionSides.filter((_,i)=>mask&1<<i));
   for (const line of lines) {
    assert.equal(line.width,.5);assert.equal(line.color,"#222222");
    const [x,y,right,bottom]=line.points;
    assert.ok(x>=20.25&&right<=219.75&&y>=80.25&&bottom<=379.75);
   }
  }
  assert.equal(element.article?.border,kind==="article"?true:undefined);assert.equal(element.divisionLines,undefined);
 });
 test(`${kind}: lines follow resized/moved/locked boxes and hidden boxes do not print`, () => {
  const element={...createElement(kind,{x:20,y:80,width:200,height:300}),locked:true,divisionLines:{bottom:true,left:true,color:"#123456",width:2}};
  const moved={...element,bounds:{x:45,y:120,width:400,height:90}};
  assert.deepEqual(divisionLineSegments(moved).map(l=>l.points),[[46,209,444,209],[46,121,46,209]]);
  assert.deepEqual(divisionLineSegments({...moved,hidden:true}),[]);
  assert.deepEqual(divisionLineSegments(moved).map(l=>[l.width,l.color]),[[2,"#123456"],[2,"#123456"]]);
 });
 test(`${kind}: save parsing and Undo/Redo retain side settings without changing text`, () => {
  const before={...createSandboxDocument(),elements:[createElement(kind,{x:20,y:80,width:200,height:300})]};
  const after={...before,elements:before.elements.map(e=>({...e,divisionLines:{top:true,right:false,color:"#123456",width:1}}))};
  const parsed=parseSandboxDocument(JSON.parse(JSON.stringify(after)));
  assert.deepEqual(parsed.elements[0],after.elements[0]);
  const history=recordLayout(emptyHistory(),before,after),undo=stepHistory(after,history);
  assert.deepEqual(undo.document,before);assert.deepEqual(stepHistory(undo.document,undo.history,true).document,after);
  assert.deepEqual(after.elements[0].article,before.elements[0].article);assert.deepEqual(after.elements[0].text,before.elements[0].text);
 });
}
test("untrusted side settings reject invalid values and unsupported elements",()=>{
 const doc=createSandboxDocument(),element=createElement("article",{x:20,y:80,width:200,height:300});
 for(const divisionLines of [null,[],{bottom:"yes"},{width:0},{width:Infinity},{width:4},{color:"red"},{color:"#123"},{other:true}])
  assert.throws(()=>parseSandboxDocument({...doc,elements:[{...element,divisionLines}]}),/invalid division/);
 assert.throws(()=>parseSandboxDocument({...doc,elements:[{...createElement("panel",element.bounds),divisionLines:{top:true}}]}),/invalid division/);
});
test("PDF rules use identical geometry on every page with crop/trim offsets; defaults preserve original bytes",async()=>{
 const pdf=await PDFDocument.create();for(let i=0;i<2;i++){const page=pdf.addPage([620,820]);page.setTrimBox(10,12,600,800);}
 const bytes=await pdf.save(),base=createSandboxDocument();
 assert.strictEqual(await paintDivisionLines(bytes,[base,base]),bytes);
 const docs=["article","text"].map(kind=>({...base,elements:[{...createElement(kind as "article"|"text",{x:20,y:80,width:200,height:300}),divisionLines:{top:true,right:true,bottom:true,left:true,color:"#123456",width:2}}]}));
 const output=await PDFDocument.load(await paintDivisionLines(bytes,docs));
 for(const page of output.getPages()){
  const contents=page.node.Contents() as PDFArray;
  const stream=contents.asArray().map(r=>output.context.lookup(r)).filter((v):v is PDFRawStream=>v instanceof PDFRawStream).map(v=>new TextDecoder().decode(decodePDFRawStream(v).decode())).join("\n");
  for(const expected of ["31 731 m","229 731 l","229 433 l","31 433 m","2 w"])assert.ok(stream.includes(expected),expected);
 }
});
