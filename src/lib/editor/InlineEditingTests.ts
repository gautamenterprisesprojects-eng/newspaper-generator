import {measurePaintText} from "./paintTextMeasure";
import {test} from "node:test";
import assert from "node:assert/strict";
import {measureTextWidth,clearTextMeasurementCache} from "@/engines/TypographyEngine/TextMeasure";
import {inlineArticleChange} from "./inlineArticleEdit";
import {prototypeArticle} from "@/data/prototypeArticle";
import {createStoryFrame} from "@/store/editorStore";
import type {ArticleLayout} from "@/types/editor";

test("spacing memo preserves exact width arithmetic for every provider and Unicode string",()=>{
 const words=["English words", "\u092d\u094b\u092a\u093e\u0932 \u092e\u0947\u0902", "\ud83d\ude00\t\u00a0\ntext", "", "a\u0301"],base={fontFamily:"test",fontSize:10};
 for(const text of words)for(const letterSpacing of [-.2,0,.5])for(const wordSpacing of [0,1.25])for(const width of [8,24]){
  const characters=Array.from(text),expected=width+letterSpacing*Math.max(0,characters.length-1)+wordSpacing*characters.reduce((n,c)=>n+Number(/\s/u.test(c)),0);
  assert.equal(measureTextWidth({...base,text,letterSpacing,wordSpacing},{measureText:()=>({width})}),expected);
 }
 clearTextMeasurementCache();
});
test("inline copy patches preserve unchanged rich span styling and sibling fields",()=>{
 const data=structuredClone(prototypeArticle);data.headline={spans:[{text:"Council ",color:"#b42318",bold:true},{text:"report",color:"#087d84"}]};
 const story=createStoryFrame({id:"inline-test",x:0,y:0,width:400,height:400,articleData:data}),before=structuredClone(story),layout={} as ArticleLayout;
 const edit=inlineArticleChange(story,layout,"headline","Council reports")!;
 assert.equal(edit.key,"headline");assert.notEqual(typeof edit.value,"string");
 assert.deepEqual((edit.value as typeof data.headline).spans.map(s=>s.color),["#b42318","#087d84","#087d84"]);
 assert.deepEqual(story,before);
});

test("canvas redraw cache follows font, tracking and explicit font-cache invalidation",()=>{
 let calls=0;const context={font:"400 10px test",letterSpacing:"0px",measureText:()=>({width:++calls})} as unknown as CanvasRenderingContext2D;
 assert.equal(measurePaintText(context,"word"),1);assert.equal(measurePaintText(context,"word"),1);
 context.letterSpacing=".2px";assert.equal(measurePaintText(context,"word"),2);
 context.font="700 10px test";assert.equal(measurePaintText(context,"word"),3);
 clearTextMeasurementCache();assert.equal(measurePaintText(context,"word"),4);
});
