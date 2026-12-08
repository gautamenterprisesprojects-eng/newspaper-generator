import {composeRegionArticle} from "./regionComposition";
import {richTextToPlainText} from "@/engines/RichText/RichTextUtils";
import { styleSandboxLayout } from "./appearance";
import { prototypeArticle } from "@/data/prototypeArticle";
import { createStoryFrame, fitSandboxNewswireArticle, getSandboxCompositionSettings } from "@/store/editorStore";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { inspectArticleQuality } from "@/engines/EditorialLayoutQuality/LayoutQualityValidator";
import { getLocalizedArticleContent, type NewswireStory } from "@/lib/newswire";
import { applySandboxSlot } from "./runtime";
import type { RuntimeLayout } from "./types";
import type { StoryColumnSpan } from "@/types/editor";
import type { ArticleLayout, StoryFrame } from "@/types/editor";
import { sandboxPhotoSource } from "./liveNews";
import { previousSandboxComposition, rememberSandboxComposition } from "./compositionCache";

export type SandboxQualityFlag=ReturnType<typeof inspectArticleQuality>["flags"][number]|"REGION_OVERFLOW"|"REGION_COLLISION"|"REGION_BOUNDS";
export type SandboxSample={regions?:import("./regions").ArticleRegions;regionIssues?:import("./regions").RegionIssue[];story:StoryFrame;layout:ArticleLayout;imageSource:string;overset:boolean;quality:Omit<ReturnType<typeof inspectArticleQuality>,"flags">&{flags:SandboxQualityFlag[]}};
export type SandboxSampleCache=Map<string,{key:string;value:SandboxSample}>;

export function composeSandboxSample(runtime:RuntimeLayout,stories:NewswireStory[]=[],language:"hi"|"en"="en",cache?:SandboxSampleCache,errors?:Map<string,string>, scope?:{ids:ReadonlySet<string>;indexOffset:number}):SandboxSample[] {
 const ids=scope?.ids??new Set(runtime.slots.map(slot=>slot.id));if(cache)for(const id of cache.keys())if(!ids.has(id))cache.delete(id);
 const results:SandboxSample[]=[];
 for(const [index,slot] of runtime.slots.entries()){try{
  const item=stories[index];
  const key=JSON.stringify([slot,item??null,language]),cached=cache?.get(slot.id);if(cached?.key===key){results.push(cached.value);continue;}
  const recent=cache?previousSandboxComposition(cache,key):undefined;if(recent){cache!.set(slot.id,{key,value:recent});results.push(recent);continue;}
  const content=item?getLocalizedArticleContent(item,language==="hi"?"hindi":"english",slot.recommendedApiTier):null;
  const data=structuredClone(prototypeArticle);
  data.headline=content?.headline||item?.headline||(language==="hi"?`नगर विकास की नई योजनाओं पर बैठक में चर्चा ${index+(scope?.indexOffset??0)+1}`:`New plans bring improvements to the city ${index+(scope?.indexOffset??0)+1}`);
  data.subheadline=content?.subheadline||item?.subheadline||(language==="hi"?"नागरिक सुविधाओं को बेहतर बनाने की तैयारी":"Residents discuss practical improvements and local services");
  const paragraph=language==="hi"?"नगर में विकास कार्यों की समीक्षा के लिए बैठक आयोजित की गई। अधिकारियों ने नागरिकों को बेहतर सुविधाएं उपलब्ध कराने की योजना प्रस्तुत की। स्थानीय लोगों ने सुझाव दिए और सभी प्रस्तावों पर विस्तार से चर्चा हुई।":"The city council reviewed plans to improve local services. Residents shared their suggestions during the meeting. Officials explained the next steps and agreed to publish progress reports. The project will provide better facilities for the community.";
  data.body=content?.body||item?.longBody||item?.body||Array(Math.ceil(Math.max(slot.recommendedApiTier,slot.estimatedCapacityWords*1.7)/35)+8).fill(paragraph).join("\n\n");
  data.author=language==="hi"?"नमूना संवाददाता":"Sample reporter";data.location=language==="hi"?"नगर":"City";data.caption={...data.caption,enabled:true,text:item?.caption||(language==="hi"?"नमूना फोटो: लेआउट की जांच के लिए।":"Sample photo for testing the layout.")};
  const frame=createStoryFrame({...slot,columnStart:slot.columnStart as StoryColumnSpan,columnSpan:slot.columnSpan as StoryColumnSpan,articleData:data,compositionSettings:getSandboxCompositionSettings()});
  let story=applySandboxSlot({...frame,contentLanguage:language==="hi"?"hindi":"english"},slot,!item||Boolean(content?.imageUrl||item.imageUrl),item);
  if(item)story=applySandboxSlot({...story,articleData:fitSandboxNewswireArticle(story,item,language==="hi"?"hindi":"english",slot.recommendedApiTier,slot)},slot,Boolean(content?.imageUrl||item.imageUrl));
  const layout=styleSandboxLayout(composeArticleBox(story,story.articleData,story.compositionSettings),slot.article.appearance);
  const placeholder=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360"><rect width="600" height="360" fill="#d1e1df"/><path d="M0 360 190 115 320 270 445 150 600 360" fill="#8faeaa"/><circle cx="455" cy="72" r="30" fill="#f1e7bd"/><text x="300" y="330" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#244e52">${language==="hi"?"नमूना फोटो":"SAMPLE PHOTO"}</text></svg>`)}`;
  let value:SandboxSample={story,layout,imageSource:sandboxPhotoSource(content?.imageUrl||item?.imageUrl||placeholder),overset:layout.body.overflow||layout.metrics.hiddenLines>0,
    quality:inspectArticleQuality(layout,story,story.articleData,story.compositionSettings)};
  {const original=value,languageName=language==="hi"?"hindi":"english",source:NewswireStory=item??{id:slot.id,category:"National",language:languageName,headline:richTextToPlainText(data.headline),subheadline:richTextToPlainText(data.subheadline),body:richTextToPlainText(data.body),summary:[],caption:richTextToPlainText(data.caption.text),imageCaption:richTextToPlainText(data.caption.text),imageUrl:placeholder,sourceTitle:"Sample",sourceUrl:"",publishedAt:null};value=composeRegionArticle(slot,{canonicalStoryId:source.id,source,language:languageName,variant:"auto",edits:{newspaperName:language==="hi"?"????? ??????":"Sample newspaper",location:data.location}},()=>original);}
  cache?.set(slot.id,{key,value});if(cache)rememberSandboxComposition(cache,key,value);results.push(value);
 }catch(e){if(!errors)throw e;errors.set(slot.id,(e as Error).message);}}
 return results;
}
