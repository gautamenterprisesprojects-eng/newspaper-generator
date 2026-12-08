"use client";
import {composeInlineWorker,afterInlinePaint} from "@/lib/editor/inlineWorker";
import {useRef} from "react";
import ComposedInlineEditor from "./ComposedInlineEditor";
import {articleTextLines} from "@/lib/editor/composedText";
import {inlineArticleStory} from "@/lib/editor/inlineArticleEdit";
import {paintInlinePreview,hideInlineInk,finishInlinePreview,clearInlinePreview} from "@/lib/editor/inlinePreview";
import {composeArticleBox} from "@/engines/ArticleComposer/composeArticleBox";
import type {ArticleLayout,StoryFrame,EditorObjectType} from "@/types/editor";
export default function WizardComposedInlineEditor({story,layout,type,text,zoom,origin,click,settings,textStyle,commit,exit,onRange,onHorizontalScale}:{story:StoryFrame;layout:ArticleLayout;type:EditorObjectType;text:string;textStyle?:import("@/types/editor").ArticleTextStyle;settings:import("@/types/editor").ArticleCompositionSettings;zoom:number;origin:{x:number;y:number};click:{x:number;y:number;pointerId?:number};commit:(copy:string)=>void;exit:()=>void;onRange?:(range:{start:number;end:number}|null)=>void;onHorizontalScale?:(step:number,start:number,end:number,copy:string)=>void}){
 const owner=useRef(Symbol("wizard-inline")),revision=useRef(0);
 const parts=(copy:string,result:ArticleLayout)=>[{id:"source",start:0,end:copy.length,x:0,y:0,width:story.width,height:story.height,lines:articleTextLines(result,type),body:type==="body"||type.startsWith("referenceBody:")}];
 return <ComposedInlineEditor text={text} textStyle={textStyle} parts={parts(text,layout)} zoom={zoom} origin={origin} click={click} language={story.contentLanguage==="hindi"?"hi":"en"} onRange={onRange} onHorizontalScale={onHorizontalScale} onCommit={commit} onExit={exit}
 beginPreview={()=>hideInlineInk(story.id,{owner:owner.current,base:layout,story,layout},type)}
 reflow={async (copy,isCurrent)=>{const version=++revision.current,next=inlineArticleStory(story,layout,type,copy),activeSettings={...settings,sandbox:next.compositionSettings.sandbox};let result:ArticleLayout;try{result=(await composeInlineWorker<{layout:ArticleLayout}>({kind:"inline-wizard",story:next,settings:activeSettings})).layout;}catch(error){if((error as Error).name==="AbortError")throw error;await afterInlinePaint();if(version!==revision.current||!isCurrent())throw error;result=composeArticleBox(next,next.articleData,activeSettings);}if(version===revision.current&&isCurrent())paintInlinePreview(story.id,{owner:owner.current,base:layout,story:next,layout:result});return parts(copy,result);}}
 endPreview={committed=>{revision.current++;if(committed)finishInlinePreview(story.id,owner.current);else clearInlinePreview(story.id,owner.current);}}/>;
}
