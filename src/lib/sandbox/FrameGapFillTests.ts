import test from "node:test";
import assert from "node:assert/strict";
import {createSandboxDocument,createElement,contentBounds,pt,contains,overlaps} from "./model";
import {fillFrameGaps} from "./fillFrameGaps";
import {fitLayoutGaps} from "./fitGaps";
import {fitPageFrames} from "./microFit";
import {enableTextBoxNews,addTextBoxPart,normaliseTextBoxNews} from "./textBoxModel";
import {validateLayout} from "./validator";
import {emptyHistory,recordLayout,stepHistory} from "./history";

function fixture(rows:number[]){
 const d=createSandboxDocument(),area=contentBounds(d),gap=d.pageMaster.gutter*72,height=(area.height-(rows.length-1)*gap)/rows.length;
 const expected=[];let index=0;
 for(const [r,count]of rows.entries()){const width=(area.width-(count-1)*gap)/count;for(let c=0;c<count;c++){
  const b={x:area.x+c*(width+gap),y:area.y+r*(height+gap),width,height};expected.push(b);
  const e=createElement(index%3===1?'text':'article',{x:b.x+pt(6),y:b.y+pt(5),width:b.width-pt(12),height:b.height-pt(10)},index===0?'lead':'standard');
  if(e.article){e.article.columns=1;e.article.readingOrder=index;}if(e.text)e.text.copy='A manually typed news report.';d.elements.push(e);index++;
 }}return {d,expected};
}
for(const rows of [[3,3],[3,2,2],[3,3,2],[3,3,3]])test(`${rows.reduce((a,b)=>a+b)} mixed article/text frames fill unused strips on all four sides`,()=>{
 const {d,expected}=fixture(rows),before=structuredClone(d),old=fitLayoutGaps(d);assert.deepEqual(old.document.elements,d.elements,'The former micro pass leaves these wider gaps');
 const result=fillFrameGaps(d);assert.ok(result.changed);assert.deepEqual(d,before);assert.ok(validateLayout(result.document).valid);
 result.document.elements.forEach((e,i)=>{for(const k of ['x','y','width','height'] as const)assert.ok(Math.abs(e.bounds[k]-expected[i][k])<.02,`${i}.${k}`);assert.ok(contains(e.bounds,before.elements[i].bounds));assert.deepEqual(e.article,before.elements[i].article);assert.equal(e.text?.copy,before.elements[i].text?.copy);});
 assert.equal(fillFrameGaps(result.document).changed,false);assert.deepEqual(result.document.elements.map(e=>e.id),d.elements.map(e=>e.id));
 const h=recordLayout(emptyHistory(),d,result.document);assert.equal(h.past.length,1);assert.deepEqual(stepHistory(result.document,h).document,d);
});
test('locked and size-locked boxes stay exact while neighbours consume available slack',()=>{const {d}=fixture([3,3]);d.elements[0].locked=true;d.elements[4].sizeLocked=true;const r=fillFrameGaps(d);assert.ok(r.changed);for(const i of [0,4])assert.deepEqual(r.document.elements[i],d.elements[i]);assert.equal(fillFrameGaps(r.document).changed,false);});
test('a photo and standalone artwork remain barriers and are never resized',()=>{const {d}=fixture([2]);const a=d.elements[0],art=createElement('exclusion',{x:a.bounds.x+a.bounds.width+pt(2),y:a.bounds.y,width:pt(1),height:a.bounds.height});d.elements.push(art);const r=fillFrameGaps(d);assert.deepEqual(r.document.elements.at(-1),art);assert.ok(!overlaps(r.document.elements[0].bounds,art.bounds));});
test('intentional article/text runaround overlays are preserved',()=>{const {d}=fixture([2]);d.elements[1].bounds={...d.elements[0].bounds,x:d.elements[0].bounds.x+pt(10),y:d.elements[0].bounds.y+pt(10),width:pt(30),height:pt(30)};const r=fillFrameGaps(d);assert.ok(validateLayout(r.document).valid);assert.deepEqual(r.document.elements[1],d.elements[1]);assert.ok(overlaps(r.document.elements[0].bounds,r.document.elements[1].bounds));});
test('authored edge guides anchor that edge and prevent unexpected expansion',()=>{const {d}=fixture([2]);const e=d.elements[0];d.guides=[{id:'left',axis:'x',position:e.bounds.x},{id:'right',axis:'x',position:e.bounds.x+e.bounds.width}];const r=fillFrameGaps(d);assert.equal(r.document.elements[0].bounds.x,e.bounds.x);assert.equal(r.document.elements[0].bounds.width,e.bounds.width);});
test('independent rich text retains manual headings, facts, image geometry, columns and tints',()=>{const {d}=fixture([2]);let e=enableTextBoxNews(d.elements[1]);e=addTextBoxPart(e,'headline',0).element;e=addTextBoxPart(e,'fact',50).element;d.elements[1]=e;const n=normaliseTextBoxNews(e),r=fillFrameGaps(d),after=r.document.elements[1];assert.ok(after.bounds.width>e.bounds.width);assert.deepEqual(after.text!.news!.parts,n.parts);assert.equal(after.text!.news!.columns,n.columns);assert.equal(after.text!.news!.referenceWidth,after.bounds.width);});
test('nested insets and child image dimensions are preserved during parent expansion',()=>{const {d}=fixture([2]);const parent=d.elements[0],child=createElement('article',{x:parent.bounds.x+pt(5),y:parent.bounds.y+pt(15),width:pt(35),height:pt(35)},'inset');child.article!.columns=1;child.article!.parentArticleId=parent.id;d.elements.push(child);const r=fillFrameGaps(d),after=r.document.elements[2];assert.equal(after.bounds.width,child.bounds.width);assert.equal(after.bounds.height,child.bounds.height);assert.ok(contains(r.document.elements[0].bounds,after.bounds));assert.equal(fillFrameGaps(r.document).changed,false);});
test('input order does not bias the space shared by adjacent frames',()=>{const {d}=fixture([3,3]),normal=fillFrameGaps(d),reversed=fillFrameGaps({...d,elements:[...d.elements].reverse()});for(const e of normal.document.elements)assert.deepEqual(e.bounds,reversed.document.elements.find(v=>v.id===e.id)!.bounds);});
test('a spanning lead and uneven rows preserve their original arrangement without collisions',()=>{const {d}=fixture([1,3,2]),r=fillFrameGaps(d);assert.ok(r.changed);assert.ok(validateLayout(r.document).valid);for(const [i,a]of r.document.elements.entries())for(const b of r.document.elements.slice(i+1))assert.ok(!overlaps(a.bounds,b.bounds));assert.equal(fillFrameGaps(r.document).changed,false);});
test('80 uneven mixed pages fill in one transaction without second-click drift',()=>{
 let seed=1234567;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let k=0;k<80;k++){const {d,expected}=fixture([[3,3],[3,2,2],[3,3,2],[3,3,3]][k%4]);d.elements.forEach((e,i)=>{const b=expected[i],l=pt(1+random()*8),r=pt(1+random()*8),t=pt(1+random()*8),bottom=pt(1+random()*8);e.bounds={x:b.x+l,y:b.y+t,width:b.width-l-r,height:b.height-t-bottom};});
  const a=fitPageFrames(d),b=fitPageFrames(a.document);assert.deepEqual(b.document.elements,a.document.elements,`Repeated Fit moved uneven page ${k}`);assert.equal(fillFrameGaps(a.document).changed,false,'A fillable strip remained');assert.ok(validateLayout(a.document).valid);for(let i=0;i<a.document.elements.length;i++)for(const other of a.document.elements.slice(i+1))assert.ok(!overlaps(a.document.elements[i].bounds,other.bounds));
 }
});
