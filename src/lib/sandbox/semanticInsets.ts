import type {ArticleLayout,StoryFrame} from "@/types/editor";
import type {StoryBinding} from "./pageState";
import type {RuntimeSlot} from "./types";
import {canonicalSummary} from "./semanticChildren";
import {printRegionStyle} from "./regionComposition";
import {defaultContainerStyles} from "@/engines/ContainerBackground/ContainerBackgroundEngine";
/** Inset copy is a stored canonical summary of the same story. It never
 * occupies another runtime slot or calls an AI provider while rendering. */
export function composeSemanticInsets(slot:RuntimeSlot,binding:StoryBinding,base:StoryFrame,compose:typeof import("@/engines/ArticleComposer/composeArticleBox").composeArticleBox):NonNullable<ArticleLayout["semanticInsets"]>{
 const children=slot.settings.sandbox.semanticFrame?.children??[],summary=canonicalSummary(binding.source,binding.language);
 return children.filter(c=>c.role==="insideArticle"&&c.region).map(child=>{
  const r=child.region!,body=child.override??summary,style=printRegionStyle(r.style),none={...defaultContainerStyles.headline,mode:"none" as const,frameMode:"none" as const,framePaddingTop:0,framePaddingBottom:0};
  const frame={...base,id:child.id,x:0,y:0,width:child.bounds.width,height:child.bounds.height,imageEnabled:false,bodyFontSize:style.fontSize,bodyLineHeight:style.lineHeight,fontSizeOverrides:{body:style.fontSize},articleData:{...base.articleData,headline:"",subheadline:"",body,author:"",agency:"",location:"",columnCount:r.columns??1,caption:{...base.articleData.caption,enabled:false},kicker:{...base.articleData.kicker,enabled:false},strap:{...base.articleData.strap,enabled:false},containerStyles:{...base.articleData.containerStyles,headline:none,subheadline:none}},compositionSettings:{...base.compositionSettings,headlineMaxLines:1,suppressByline:true,suppressSubheadline:true,reservedRegions:[],sandbox:{...slot.settings.sandbox,semanticPass:true,semanticFrame:undefined,imageBounds:undefined,bodyBounds:undefined,artworkBounds:undefined,padding:r.padding,useHousePadding:false,gutter:typeof r.gutter==="number"?r.gutter:6,bodyTextStyle:style}}} as StoryFrame;
  const layout=compose(frame,frame.articleData,frame.compositionSettings);
  layout.containerStyles={...(layout.containerStyles??defaultContainerStyles),article:{...defaultContainerStyles.article!,containerBorderWidth:child.style.borderWidth,containerBorderColor:child.style.border,containerBorderRadius:child.style.radius,containerBackgroundColor:r.style.backgroundColor==="none"?"transparent":r.style.backgroundColor}};
  layout.semanticTransparentPaper=r.style.backgroundColor==="none";
  return{id:child.id,frame:child.bounds,layout,sourceStoryId:binding.canonicalStoryId,missingSummary:!body};
 });
}
