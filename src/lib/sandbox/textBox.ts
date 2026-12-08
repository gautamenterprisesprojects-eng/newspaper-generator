import {resolveSandboxBackgrounds} from "./backgroundGeometry";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { createStoryFrame } from "@/store/editorStore";
import { defaultContainerStyles } from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import { prototypeArticle } from "@/data/prototypeArticle";
import { textRegion } from "./regionComposition";
import { artworkData } from "./runtime";
import { regionTextInk } from "./regionInk";
import type { SandboxElement } from "./types";
import {composeRichTextBox,type TextBoxLayer,type TextBoxResolvedPart} from "./textBoxComposition";

/** Standalone copy uses the same measured lines and vector PDF path as articles. */
export function composeSimpleSandboxText(element:SandboxElement){
 if(!element.text)throw Error("Select a text box.");
 const region={...element.text.region,borderWidth:element.style.borderWidth,x:0,y:0,width:element.bounds.width,height:element.bounds.height},block=textRegion("strap",region,element.text.copy);
 let requiredHeight=block.lineBoxes.length?Math.max(...block.lineBoxes.map(line=>line.y+regionTextInk(line.text,line.style).bottom))+region.padding:region.style.fontSize+region.padding*2;
 // A manual text box preserves explicit returns. Measure each paragraph with
 // the native wrapper, then retain those same positioned lines for PDF export.
 if(element.text.copy.includes("\n")){
  const lines:typeof block.lineBoxes=[];let y=0,overflow=false;
  for(const paragraph of element.text.copy.replace(/\r\n?/g,"\n").split("\n")){
   if(!paragraph.trim()){y+=region.style.fontSize*region.style.lineSpacing;continue;}
   const next=textRegion("strap",{...region,y,height:Math.max(1,region.height-y)},paragraph);
   lines.push(...next.lineBoxes);overflow=overflow||next.overflow;
   const last=next.lineBoxes.at(-1);y=last?last.y+regionTextInk(last.text,last.style).bottom+Math.max(.6,region.style.fontSize*(region.style.lineSpacing-1)):region.height;
  }
  block.lineBoxes=lines;block.lineCount=lines.length;block.wrappedLines=lines.map(l=>l.text);block.overflow=overflow||y>region.height-region.padding+.1;
  requiredHeight=y+region.padding;
 }
 const story=createStoryFrame({id:element.id,...element.bounds,imageEnabled:false,articleData:{...artworkData(structuredClone(prototypeArticle),""),author:"",location:"",agency:""}});
 story.compositionSettings={...story.compositionSettings,suppressArticleContainerBorder:true,suppressColumnRules:true};
 const layout=composeArticleBox(story,story.articleData,story.compositionSettings);
 layout.headline=block;layout.containerStyles={...defaultContainerStyles,...layout.containerStyles,article:{...defaultContainerStyles.article!,containerBorderWidth:element.style.borderWidth,containerBorderColor:element.style.border,containerBorderRadius:element.style.radius,containerBackgroundColor:"transparent"}};
 return {story,layout:resolveSandboxBackgrounds(element.bounds,layout),overflow:block.overflow,requiredHeight};
}
const richCache=new WeakMap<SandboxElement,ReturnType<typeof composeRichTextBox>>();
export function composeSandboxText(element:SandboxElement){
 if(element.text?.news){let cached=richCache.get(element);if(!cached){cached=composeRichTextBox(element,composeSimpleSandboxText);richCache.set(element,cached);}return cached;}
 return {...composeSimpleSandboxText(element),parts:[] as TextBoxLayer[],resolved:[] as TextBoxResolvedPart[],bodyTop:0,issues:[] as string[]};
}
