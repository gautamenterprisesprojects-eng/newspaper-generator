import {test} from 'node:test';
import assert from 'node:assert/strict';
import {layoutSandboxBulletin} from './bulletinLayout';
import {createRegion,editRegion,type SemanticRegion,type ArticleRegions} from './regions';
import type {ArticleLayoutTextBlock,ArticleTextStyle} from '@/types/editor';
const render=(r:SemanticRegion,text:string):ArticleLayoutTextBlock=>{
 const style:ArticleTextStyle={fontFamily:'Arial',fontSize:10,fontStyle:'400',lineHeight:1.2,align:'left',fill:'#111111',wrap:'word'};
 const required=text==='long'?3:text?1:0,count=r.visible?Math.min(required,Math.floor(r.height/12)):0;
 const lineBoxes=Array.from({length:count},(_,i)=>({x:r.x,y:r.y+i*12,width:20,height:12,text,style}));
 return {...r,text,style,lineBoxes,wrappedLines:lineBoxes.map(l=>l.text),lineCount:count,overflow:r.visible&&count<required};
};
const seed=()=>({...createRegion({x:10,y:20,width:220,height:100}),autoFit:false,padding:4,gap:4,count:4,orientation:'vertical' as const,bulletStyle:'disc' as const});
test('empty bulletin frames have finite compact geometry and do not block export',()=>{
 const out=layoutSandboxBulletin(seed(),[],400,render);
 assert.equal(out.overflow,false);assert.equal(out.box.bullets.length,0);assert.equal(out.region.height,20);assert.equal(out.box.height,out.region.height);
});
test('automatic bulletin height follows actual point rows with a consistent gap',()=>{
 const out=layoutSandboxBulletin(seed(),['short','long','short'],400,render),b=out.box.bullets;
 assert.equal(out.overflow,false);assert.ok(b[1].height>b[0].height);assert.equal(b[1].y-b[0].y-b[0].height,4);assert.equal(b[2].y-b[1].y-b[1].height,4);assert.ok(out.region.height<100);assert.equal(out.box.height,out.region.height);
});
test('manual height is preserved and overflow ink stays inside its box',()=>{
 const out=layoutSandboxBulletin({...seed(),height:30,heightMode:'MANUAL'},['long','long','long'],400,render);
 assert.equal(out.region.height,30);assert.equal(out.overflow,true);
 for(const b of out.box.bullets)for(const line of b.lineBoxes)assert.ok(line.y+line.height<=out.box.y+out.box.height-4+.01);
 assert.ok((out.box.bulletinMarks??[]).every(m=>m.y+m.size<=out.box.y+out.box.height));
});
test('horizontal and grid bulletin points keep their cells and dividers separate',()=>{
 for(const orientation of ['horizontal','grid'] as const){const out=layoutSandboxBulletin({...seed(),orientation,divider:true},['short','long','short','long'],400,render),b=out.box.bullets;
  assert.equal(out.overflow,false);assert.ok(b[1].x>b[0].x+b[0].width);assert.equal(b[1].y,b[0].y);assert.ok(out.box.dividers?.length);
  if(orientation==='grid')assert.ok(b[2].y>b[0].y+b[1].height);
 }
});
test('automatic bulletin follows headline height while manual placement stays authored',()=>{
 const head=createRegion({x:0,y:0,width:220,height:20}),body=createRegion({x:0,y:23,width:220,height:300}),bulletin={...seed(),y:50};
 const m:ArticleRegions={version:1,referenceWidth:220,autoStack:false,pushBody:false,regions:{headline:head,body,bulletin},defaults:{headline:head,body}};
 const changed=editRegion(m,'headline',{height:40});assert.equal(changed.regions.body!.height,300);assert.equal(changed.regions.bulletin!.y,70);
 m.regions.bulletin={...bulletin,yMode:'MANUAL'};assert.equal(editRegion(m,'headline',{height:40}).regions.bulletin!.y,50);
});
