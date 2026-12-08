import test from "node:test";
import assert from "node:assert/strict";
import {joinedStackBackgrounds,extendTextBackground,type StackBackground} from "./joinedBackgrounds";
import {layoutFrameTextBlock} from "@/engines/FrameLayout/FrameLayoutEngine";
import {defaultContainerStyles} from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import type {ArticleLayoutTextBlock,ArticleTextStyle} from "@/types/editor";

const stack=(mask:number):StackBackground[]=>[
 {id:"h",kind:"headline",bounds:{x:0,y:0,width:400,height:40},painted:!!(mask&1)},
 {id:"s",kind:"subheadline",bounds:{x:0,y:43,width:400,height:20},painted:!!(mask&2)},
 {id:"b",kind:"body",bounds:{x:0,y:67,width:400,height:300},painted:!!(mask&4)}
];
for(let mask=0;mask<8;mask++)test(`background combination ${mask}: coloured sections meet without changing saved frames`,()=>{
 const input=stack(mask),before=structuredClone(input),result=joinedStackBackgrounds(input),coloured=input.filter(x=>x.painted);
 for(let i=0;i+1<coloured.length;i++)assert.equal(result.extensions.get(coloured[i].id),coloured[i+1].bounds.y);
 assert.equal(result.extensions.size,Math.max(0,coloured.length-1));
 assert.deepEqual(input,before);
});
test("extending a coloured heading leaves native glyph positions and the editable text rectangle exact",()=>{
 const style={fontFamily:"Arial",fontSize:20,fontStyle:"bold",lineHeight:1.1,align:"left",fill:"#111111"} as ArticleTextStyle;
 const bounds={x:3,y:5,width:300,height:60};
 const before:ArticleLayoutTextBlock={...bounds,containerBounds:{...bounds},layoutBounds:{...bounds},text:"A manually sized headline",wrappedLines:["A manually sized headline"],lineCount:1,overflow:false,style,lineBoxes:[{x:3,y:9,width:240,height:22,text:"A manually sized headline",style}],containerStyle:{...defaultContainerStyles.headline!,framePaddingTop:0,framePaddingBottom:0,framePaddingLeft:0,framePaddingRight:0,autoFrameHeight:false,contentVerticalAlignment:"top",contentHorizontalAlignment:"left"}};
 const saved=structuredClone(before),after=extendTextBackground(before,95);
 assert.equal(after.containerBounds!.y+after.containerBounds!.height,95);
 assert.equal(after.y+after.height,95,"Native canvas clip must contain the extended background");
 assert.deepEqual(after.lineBoxes,before.lineBoxes);assert.deepEqual(after.layoutBounds,before.layoutBounds);
 assert.deepEqual(layoutFrameTextBlock(after).block.lineBoxes,layoutFrameTextBlock(before).block.lineBoxes);
 assert.deepEqual(before,saved);
});
test("already touching, overlapping and horizontally separate sections are never stretched backwards",()=>{
 const rows=stack(7);rows[1].bounds.y=40;rows[2].bounds.y=55;
 assert.equal(joinedStackBackgrounds(rows).extensions.size,0);
 const separate=stack(5);separate[2].bounds.x=500;assert.equal(joinedStackBackgrounds(separate).extensions.size,0);
});
