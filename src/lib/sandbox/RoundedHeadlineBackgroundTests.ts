import test from "node:test";
import assert from "node:assert/strict";
import {roundedHeadlineBackground} from "./roundedHeadlineBackground";
import type {ArticleLayout,StoryFrame} from "@/types/editor";

function fixture(){
 const article={x:30,y:50,width:300,height:400,compositionSettings:{sandbox:{padding:4.25}}} as StoryFrame;
 const layout={headline:{x:0,y:4.25,width:300,height:50,containerBounds:{x:0,y:4.25,width:300,height:50},containerStyle:{containerBackgroundColor:"#000000",containerOpacity:1},lineBoxes:[{x:0,y:5,width:300,height:20,text:"A headline"}]},body:{x:0,y:60,width:300,height:340},containerStyles:{article:{containerBorderRadius:12,containerBorderWidth:1}}} as unknown as ArticleLayout;
 return {article,layout};
}
test("rounded heading paint covers the normal top inset and meets the inner border",()=>{
 const {article,layout}=fixture(),saved=structuredClone({article,layout}),paint=roundedHeadlineBackground(article,layout)!;
 assert.deepEqual(paint.bounds,{x:0,y:0,width:300,height:54.25});
 assert.deepEqual(paint.clip,{x:.5,y:.5,width:299,height:399,radius:11.5});
 assert.deepEqual({article,layout},saved,"Paint geometry must not move glyphs, resize content, or change saved data");
});
test("normal horizontal inset is filled without changing text alignment",()=>{
 const {article,layout}=fixture();layout.headline.containerBounds={x:4.25,y:4.25,width:291.5,height:50};
 assert.deepEqual(roundedHeadlineBackground(article,layout)!.bounds,{x:0,y:0,width:300,height:54.25});
 assert.equal(layout.headline.lineBoxes[0].x,0);
});
test("Wizard imports with zero article padding still cover their native optical inset",()=>{
 const {article,layout}=fixture();article.compositionSettings.sandbox!.padding=0;layout.headline.containerBounds={x:8,y:8,width:284,height:50};
 assert.deepEqual(roundedHeadlineBackground(article,layout)!.bounds,{x:0,y:0,width:300,height:58});
});
test("edited Wizard imports use the Sandbox semantic marker while retaining native frame settings",()=>{
 const {article,layout}=fixture();delete (article as {compositionSettings?:unknown}).compositionSettings;layout.semanticOutlines=[];
 assert.equal(roundedHeadlineBackground(article,layout)!.bounds.y,0);
 assert.equal(article.compositionSettings,undefined);
});
test("a manually detached or narrow headline retains its authored gap",()=>{
 const {article,layout}=fixture();for(const b of [{x:0,y:30,width:300,height:50},{x:50,y:4.25,width:200,height:50}]){layout.headline.containerBounds=b;assert.deepEqual(roundedHeadlineBackground(article,layout)!.bounds,b);}
});
test("a kicker above the headline keeps its own background and spacing",()=>{
 const {article,layout}=fixture();layout.kicker={x:0,y:0,width:300,height:4,textBlock:{x:0,y:0,width:300,height:4}} as ArticleLayout["kicker"];
 assert.deepEqual(roundedHeadlineBackground(article,layout)!.bounds,layout.headline.containerBounds);
});
test("uncoloured, transparent and ordinary Wizard articles retain the legacy painter",()=>{
 for(const variant of ["none","transparent","opacity","wizard"]){const {article,layout}=fixture();if(variant==="none")layout.headline.containerStyle=undefined;if(variant==="transparent")layout.headline.containerStyle!.containerBackgroundColor="transparent";if(variant==="opacity")layout.headline.containerStyle!.containerOpacity=0;if(variant==="square")layout.containerStyles!.article!.containerBorderRadius=0;if(variant==="wizard")delete (article as {compositionSettings?:unknown}).compositionSettings;assert.equal(roundedHeadlineBackground(article,layout),undefined,variant);}
});
test("border disabled and partial opacity are preserved without double painting",()=>{
 const {article,layout}=fixture();layout.containerStyles!.article!.containerBorderWidth=0;layout.headline.containerStyle!.containerOpacity=.4;
 assert.deepEqual(roundedHeadlineBackground(article,layout)!.clip,{x:0,y:0,width:300,height:400,radius:12});assert.equal(layout.headline.containerStyle!.containerOpacity,.4);
});
