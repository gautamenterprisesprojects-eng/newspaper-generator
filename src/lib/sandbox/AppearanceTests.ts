import { test } from "node:test";
import assert from "node:assert/strict";
import { prototypeArticle } from "@/data/prototypeArticle";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { bodyColumnAvailable, colorHeadlineWords, styleSandboxArticle, validateHeadlineFormatting } from "./appearance";
import { createElement, pt } from "./model";

test("manual headline colours preserve the selected exact words and the remaining headline",()=>{
 const selected=colorHeadlineWords("City services improve",5,13,"#b42318");
 assert.equal(richTextToPlainText(selected),"City services improve");
 const styled=styleSandboxArticle({...structuredClone(prototypeArticle),headline:selected},{headlineColor:"#153e75"});
 assert.deepEqual((styled.headline as typeof selected).spans.map(s=>[s.text,s.color]),[["City ","#153e75"],["services","#b42318"],[" improve","#153e75"]]);
 assert.throws(()=>colorHeadlineWords("City",0,20,"#123456"));
});
test("article background uses the native container and paragraph endings keep natural spacing",()=>{
 const original=structuredClone(prototypeArticle),styled=styleSandboxArticle(original,{backgroundColor:"#fff4dc",bodyAlignment:"left"});
 assert.equal(styled.containerStyles.article?.frameBackgroundColor,"#fff4dc");
 assert.equal(styled.typography.bodyAlignment,"left");
 assert.equal(styled.typography.bodyJustifyMode,"justify-except-last");
 assert.notEqual(original.containerStyles.article?.frameBackgroundColor,"#fff4dc");
});
test("coloured headline drafts reject arbitrary styles and malformed spans",()=>{
 validateHeadlineFormatting({spans:[{text:"City",color:"#123456"}]});
 for(const value of [{spans:[{text:"City",color:"url(evil)"}]},{spans:[{text:"City",fontSize:100}]},{spans:[]},{spans:Array(801).fill({text:"a"})}])assert.throws(()=>validateHeadlineFormatting(value));
});
test("manual column controls require readable physical column widths",()=>{
 const a=createElement("article",{x:0,y:0,width:pt(90),height:pt(120)}).article!;
 assert.equal(bodyColumnAvailable(a,pt(90),2,pt(3)),true);
 assert.equal(bodyColumnAvailable(a,pt(90),3,pt(3)),false);
 assert.equal(bodyColumnAvailable(a,pt(140),3,pt(3)),true);
 assert.equal(bodyColumnAvailable(a,pt(35),1,pt(3)),true);
});
