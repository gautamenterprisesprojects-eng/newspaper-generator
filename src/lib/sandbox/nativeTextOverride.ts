import type {StoryFrame,ArticleData} from "@/types/editor";
import {richTextToPlainText} from "@/engines/RichText/RichTextUtils";
/** Keep the existing custom-frame copy owner in sync with native inline edits.
 * This adapter never creates children and has no effect on system templates. */
export function nativeTextOverride(story:StoryFrame,key:keyof ArticleData,value:ArticleData[keyof ArticleData]):Partial<StoryFrame>{
 const spec=story.compositionSettings.sandbox?.semanticFrame;if(!spec)return {};
 if(key==="author"&&!spec.children.some(c=>c.role==="byline"&&c.override!==undefined))return {};
 const role=key==="author"?"byline":key==="caption"?"caption":key;
 if(!["headline","subheadline","body","byline","caption"].includes(role))return {};
 if(key==="caption"){
  const next=value as ArticleData["caption"],previous=story.articleData.caption;
  const {text:nextText,...nextFields}=next,{text:previousText,...previousFields}=previous;
  // A credit/source or visibility edit must not overwrite manual caption copy.
  if(richTextToPlainText(nextText)===richTextToPlainText(previousText)&&JSON.stringify(nextFields)!==JSON.stringify(previousFields))return {};
 }
 const copy=key==="caption"?richTextToPlainText((value as ArticleData["caption"]).text):richTextToPlainText(value as ArticleData["body"]);
 const children=spec.children.map(c=>c.role===role&&c.override!==copy?{...c,override:copy}:c);
 if(!children.some((c,i)=>c!==spec.children[i]))return {};
 const settings={...story.compositionSettings,sandbox:{...story.compositionSettings.sandbox!,semanticFrame:{...spec,children}}};
 return {compositionSettings:settings};
}
