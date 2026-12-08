import {composeRegionArticle} from "./regionComposition";
import {inspectArticleQuality} from "@/engines/EditorialLayoutQuality/LayoutQualityValidator";
import {richTextToPlainText} from "@/engines/RichText/RichTextUtils";
import type {ArticleLayout,ArticleData,ArticleCompositionSettings,StoryFrame} from "@/types/editor";
import type {RuntimeSlot} from "./types";
import type {LibraryStory} from "./newsLibrary";
/** Only explicitly extended custom frames enter this adapter. The native
 * composer remains the legacy path and the body/full-stop implementation. */
export function composeNativeSemanticFrame(frame:Parameters<typeof import("@/engines/ArticleComposer/composeArticleBox").composeArticleBox>[0],data:ArticleData,settings:ArticleCompositionSettings,compose:typeof import("@/engines/ArticleComposer/composeArticleBox").composeArticleBox):ArticleLayout {
 let s=settings.sandbox!;
 const spec=s.semanticFrame!,language=frame.contentLanguage??"hindi";
 const headline=richTextToPlainText(data.headline),subheadline=richTextToPlainText(data.subheadline),body=richTextToPlainText(data.body);
 const source={id:s.sourceStoryId??s.slotId,headline,subheadline,body,longBody:body,shortBody:s.summaryText??"",mediumBody:body,summary:s.summaryText?[s.summaryText]:[],language,category:spec.article.category,imageUrl:"",caption:data.caption.text??"",imageCaption:data.caption.text??"",place:data.location??"",sourceUrl:"",publishedAt:"",sourceTitle:"",bylineName:data.author??""} as LibraryStory;
 const slot={...frame,id:s.slotId,storyNumber:1,priority:frame.priority??"secondary",columnStart:1,columnSpan:1,estimatedCapacityWords:300,recommendedApiTier:1000,article:spec.article,settings:{...settings,sandbox:{...s,semanticPass:true}}} as RuntimeSlot;
 const edits=Object.fromEntries(spec.children.filter(c=>c.override!==undefined&&["headline","subheadline","byline","body","caption","kicker","strap","photoCredit","source"].includes(c.role)).map(c=>[c.role,c.override]));
 const binding={imageCrop:frame.imageCrop,canonicalStoryId:s.sourceStoryId??s.slotId,source,language,variant:"body" as const,edits:{...(spec.children.some(c=>c.role==="byline")?{newspaperName:data.author??"",location:data.location??""}:{}),...edits}};
 return composeRegionArticle(slot,binding,(next,b)=>{
  const story={...frame,...next,articleData:data,compositionSettings:{...next.settings,sandbox:{...next.settings.sandbox,semanticPass:true}}} as StoryFrame;
  const layout=compose(story,data,story.compositionSettings);
  return{story,layout,imageSource:"",overset:layout.body.overflow,quality:inspectArticleQuality(layout,story,data,story.compositionSettings)};
 }).layout;
}
