import type {ArticleData,ArticleLayout,EditorObjectType,StoryFrame} from "@/types/editor";
import {replaceReferencePlainText,isReferenceTextObject,withReferenceObject,getReferenceTextContent,getReferenceMainContent,isReferenceTemplate,recordReferenceEdit} from "@/engines/ReferenceEditing/ReferenceEditingModel";
import {nativeTextOverride} from "@/lib/sandbox/nativeTextOverride";

/** The existing article fields remain the sole saved copy owner. Both live
 * native composition and the normal store commit use this same field patch. */
export function inlineArticleChange(story:StoryFrame,layout:ArticleLayout,type:EditorObjectType,text:string):{key:keyof ArticleData;value:ArticleData[keyof ArticleData]}|null{
 const data=story.articleData,reference=isReferenceTemplate(story.compositionSettings.editorialTemplateId),replace=replaceReferencePlainText;
 if(isReferenceTextObject(type))return {key:"referenceEdits",value:withReferenceObject(data,type,{content:replace(getReferenceTextContent(data,layout,type),text)})};
 if(type==="headline"||type==="subheadline"||type==="body"){
  const source=reference?(type==="body"?getReferenceMainContent(data,layout):data.referenceEdits?.fields.includes(`data.${type}`)?data[type]:layout[type]?.text??data[type]):data[type];
  return {key:type,value:replace(source,text)};
 }
 if(type==="caption"||type==="credit"||type==="source")return {key:"caption",value:{...data.caption,...(type==="caption"?{text:replace(data.caption.text,text)}:type==="credit"?{creditText:replace(data.caption.creditText,text)}:{source:text})}};
 if(type==="pullQuote")return {key:type,value:{...data.pullQuote,text:replace(data.pullQuote.text,text)}};
 if(type==="factBoxHeading"||type==="factBoxContent")return {key:"factBox",value:{...data.factBox,...(type==="factBoxHeading"?{headline:replace(data.factBox.headline,text)}:{bullets:text.split(/\n+/u).filter(Boolean).map((copy,i)=>replace(data.factBox.bullets[i]??"",copy))})}};
 if(type==="kicker"||type==="strap")return {key:type,value:{...data[type],text:replace(data[type].text,text)}};
 if(type==="byline"||type==="location"||type==="editorName")return {key:type==="byline"?"author":type,value:text};
 return null;
}
export function inlineArticleStory(story:StoryFrame,layout:ArticleLayout,type:EditorObjectType,text:string):StoryFrame{
 const edit=inlineArticleChange(story,layout,type,text);if(!edit)return story;
 const data=recordReferenceEdit(story,"data",edit.key,edit.value);
 return {...story,...nativeTextOverride(story,edit.key,edit.value),articleData:{...data,[edit.key]:edit.value}};
}
