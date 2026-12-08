import {test} from "node:test";
import assert from "node:assert/strict";
import {continuousBodyRegions} from "./continuousBodyRegions";
import {generateTextRegions} from "@/engines/RegionEngine/RegionEngine";

test("the row beside a photo continues across its caption foot without an empty row",()=>{
 const input=[{x:146,y:7.6,width:146,height:224.8,columnIndex:0,order:0,area:0},{x:0,y:232.4,width:292,height:160,columnIndex:0,order:1,area:0}];
 const before=JSON.stringify(input),out=continuousBodyRegions(input,12);
 assert.equal(out.length,2);assert.ok(Math.abs(out[0].height-228)<.001);assert.ok(Math.abs(out[1].y-235.6)<.001);
 assert.ok(Math.abs(out[0].y+out[0].height-out[1].y)<.001);assert.equal(JSON.stringify(input),before);
});
test("rows beside staggered photo and caption edges use only space free over their full height",()=>{
 for(const count of [1,2,3,5,6,8])for(const photoX of [0,77.3,200])for(const captionWidth of [100,190,260]){
  const obstacles=[{x:photoX,y:35.1,width:190,height:153.7},{x:photoX+4,y:188.8,width:captionWidth,height:17.3}];
  const {regions}=generateTextRegions({articleWidth:600,articleHeight:480,columnCount:count,columnGap:6,imageRect:{x:0,y:0,width:0,height:0},obstacleRects:obstacles});
  const out=continuousBodyRegions(regions,12);
  for(const r of out){const widths=regions.filter(v=>v.columnIndex===r.columnIndex).map(v=>v.width),changed=widths.some(w=>Math.abs(w-widths[0])>.001);if(changed){assert.ok(r.height>=12);assert.ok(Math.abs(r.height/12-Math.round(r.height/12))<.001);}
   for(const o of obstacles)assert.ok(r.x+r.width<=o.x+.001||r.x>=o.x+o.width-.001||r.y+r.height<=o.y+.001||r.y>=o.y+o.height-.001,"Text region crosses photo or caption");
  }
  for(let i=0;i<out.length;i++)for(const b of out.slice(i+1)){const a=out[i];assert.ok(a.x+a.width<=b.x+.001||a.x>=b.x+b.width-.001||a.y+a.height<=b.y+.001||a.y>=b.y+b.height-.001,"Text regions overlap");}
 }
});
test("detached captions and full-column obstacles retain their real blocked space",()=>{
 const obstacle={x:0,y:60,width:100,height:24};
 const {regions}=generateTextRegions({articleWidth:100,articleHeight:180,columnCount:1,columnGap:0,imageRect:{x:0,y:0,width:0,height:0},obstacleRects:[obstacle]});
 const out=continuousBodyRegions(regions,12);assert.deepEqual(out.map(r=>[r.y,Math.round(r.height)]),[[0,60],[84,96]]);
});
test("uninterrupted columns keep their original line capacity and invalid leading leaves geometry alone",()=>{
 const {regions}=generateTextRegions({articleWidth:600,articleHeight:497,columnCount:3,columnGap:6,imageRect:{x:0,y:0,width:0,height:0}});
 assert.deepEqual(continuousBodyRegions(regions,12).map(r=>Math.round(r.height)),[497,497,497]);assert.equal(continuousBodyRegions(regions,0),regions);
});

test("fractional resized caption edges cannot create microscopic empty bands between adjacent rectangles",()=>{
 const raw=[{x:664.7440748031497,y:7.598425196850428,width:130.8559251968503,height:224.8031496062992},{x:657.9425000000001,y:232.40157480314963,width:137.6574999999999,height:.6795901968503699},{x:657.9425000000001,y:233.08116500000006,width:137.6574999999999,height:3.25},{x:534.432,y:236.33116500000006,width:261.168,height:100.57508499999994}];
 const out=continuousBodyRegions(raw.map((r,order)=>({...r,order,columnIndex:2,area:r.width*r.height})),12);assert.ok(out.length>=2);for(let i=1;i<out.length;i++)assert.ok(Math.abs(out[i-1].y+out[i-1].height-out[i].y)<.001);
});
test("fractional row origins preserve every complete row when a photo changes the measure",()=>{
 for(const advance of [7.2,9.6,11.5,12]){const top=79.98437500000003,out=continuousBodyRegions([{x:0,y:top,width:100,height:100,columnIndex:0,area:0,order:0},{x:0,y:top+100,width:261.168,height:162.41249999999997,columnIndex:0,area:0,order:1}],advance);for(const r of out)assert.ok(Math.floor(r.height/advance)>=Math.round(r.height/advance));}
});
test("constant-width byline columns retain their compact authored first row and foot",()=>{
 const input=[{x:0,y:67.98437500000003,width:261.168,height:2.9593750000000227,columnIndex:0,order:0,area:0},{x:0,y:74.49375000000005,width:261.168,height:262.41249999999997,columnIndex:0,order:1,area:0}];assert.deepEqual(continuousBodyRegions(input,12),input);
});
test("unreadable slivers beside a full-column photo cannot shift the first body row below its caption",()=>{
 const input=[{x:0,y:0,width:4,height:236.331165,columnIndex:0,order:0,area:0},{x:0,y:236.331165,width:261.168,height:100,columnIndex:0,order:1,area:0}];assert.deepEqual(continuousBodyRegions(input,12,52),input);
});
