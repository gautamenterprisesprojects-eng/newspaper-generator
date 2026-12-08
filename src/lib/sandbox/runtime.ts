import {shapeCommands} from "./shapeGeometry";
import type { ArticleData, StoryFrame } from "@/types/editor";
import type { RuntimeLayout, RuntimeSlot } from "./types";
import {canonicalSummary} from "./semanticChildren";
import type {LibraryStory} from "./newsLibrary";
import { styleSandboxArticle } from "./appearance";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { getDefaultStoryTypographySettings } from "@/engines/StoryHierarchy/StoryHierarchyEngine";

/** Apply compiler output to a story already assigned/imported by PageMint. */
export function applySandboxSlot(story:StoryFrame, slot:RuntimeSlot, hasPhoto:boolean, source?:LibraryStory):StoryFrame {
  const a=slot.article;
  const typography=getDefaultStoryTypographySettings(slot.priority);
  // Match the existing production import's English body size in live preview.
  // Authored typography overrides are applied after these publication defaults.
  const bodyFontSize=story.contentLanguage==="english"?Math.max(8,typography.bodyFontSize-1):typography.bodyFontSize;
  const houseStyle=story.compositionSettings.insidePageStyle??story.compositionSettings.frontPageStyle;
  const insidePageStyle=houseStyle?{...houseStyle,imageHeightBudget:0,
    narrowBoxTitle:{...houseStyle.narrowBoxTitle!,useSubheadline:false},
    bodyType:{fontSizePt:a.typography.bodyFontSize??houseStyle.bodyType!.fontSizePt,
      lineHeight:a.typography.bodyLineHeight??houseStyle.bodyType!.lineHeight}}:undefined;
  return {...story,bodyFontSize,...a.typography,
    fontSizeOverrides:{...(a.typography.headlineFontSize?{headline:a.typography.headlineFontSize}:{}),...(a.typography.subheadlineFontSize?{subheadline:a.typography.subheadlineFontSize}:{}),...(a.typography.bodyFontSize?{body:a.typography.bodyFontSize}:{})},
    forceFullWidthHeadlines:true,headlineLayoutMode:"newspaper-fill",x:slot.x,y:slot.y,width:slot.width,height:slot.height,
    name:`${a.role} \u00b7 ${slot.storyNumber}`,priority:slot.priority,
    imageEnabled:hasPhoto&&Boolean(slot.settings.sandbox.imageBounds)&&a.imagePreference!=="none",
    imageWrapMode:slot.settings.sandbox.imageFlowBands?"none":"newspaper",imageHeightMode:"fixed",imageHeightProtection:true,autoSizeImage:false,
    ...(slot.settings.sandbox.imageBounds?{imageHeight:slot.settings.sandbox.imageBounds.height}:{}),
    compositionSettings:{...story.compositionSettings,...slot.settings,sandbox:{...slot.settings.sandbox,...(slot.settings.sandbox.semanticFrame?{summaryText:source?canonicalSummary(source,story.contentLanguage??source.language??"hindi"):story.compositionSettings.sandbox?.summaryText,sourceStoryId:source?.canonicalStoryId??source?.id??story.compositionSettings.sandbox?.sourceStoryId}:{} )},frontPageStyle:undefined,insidePageStyle,editorialPageStyle:undefined,
      editorialTemplateId:undefined,enableFactBox:false,enablePullQuote:false,
      dynamicImageBalancing:{enabled:false}},
    articleData:styleSandboxArticle({...story.articleData,columnCount:a.columns,headlineColor:undefined,headline:a.headline?richTextToPlainText(story.articleData.headline):"",
      subheadline:a.subheadline?richTextToPlainText(story.articleData.subheadline).replace(/\s+/gu," ").trim():"",author:a.byline?story.articleData.author:"",
      location:a.byline?story.articleData.location:"",agency:a.byline?story.articleData.agency:"",
      kicker:{...story.articleData.kicker,enabled:false},strap:{...story.articleData.strap,enabled:false},badgeKickerEnabled:false,
      caption:{...story.articleData.caption,enabled:a.caption&&slot.settings.sandbox.captionEnabled!==false&&story.articleData.caption.enabled,position:"below-image"},
    },a.appearance),
  };
}
/** Decorations reuse PageMint's existing pure-artwork frame/export path. */
export function decorationSources(runtime:RuntimeLayout) {
  return [...runtime.decorations].sort((a,b)=>a.zIndex-b.zIndex).map(e=>{
    let source=e.assetId?runtime.assets[e.assetId]?.dataUrl:"";
    if(e.kind!=="artwork") {
      const b=e.bounds,s=e.style;
      const gradient=s.gradient?`<defs><linearGradient id="g"><stop stop-color="${s.fill}"/><stop offset="1" stop-color="${s.gradient}"/></linearGradient></defs>`:"";
      const commands=e.kind==="exclusion"&&e.shape?shapeCommands({x:0,y:0,width:b.width,height:b.height},e.shape).map(p=>p.op==="Z"?"Z":p.op==="C"?`C${p.x1} ${p.y1} ${p.x2} ${p.y2} ${p.x} ${p.y}`:`${p.op}${p.x} ${p.y}`).join(" "):"";
      const shape=commands?`<path d="${commands}" fill="${s.fill}" stroke="${s.border}" stroke-width="${s.borderWidth}"/>`:e.kind==="rule"?`<path d="M0 ${b.height/2} H${b.width}" stroke="${s.border}" stroke-width="${Math.max(.3,s.borderWidth)}"/>`:`<rect x="${s.borderWidth/2}" y="${s.borderWidth/2}" width="${Math.max(0,b.width-s.borderWidth)}" height="${Math.max(0,b.height-s.borderWidth)}" rx="${s.radius}" fill="${s.gradient?'url(#g)':s.fill}" stroke="${s.border}" stroke-width="${s.borderWidth}"/>`;
      source=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.width}" height="${b.height}" viewBox="0 0 ${b.width} ${b.height}">${gradient}${shape}</svg>`)}`;
    }
    return {element:e,source:source??""};
  });
}
export const artworkData=(data:ArticleData,source:string):ArticleData=>({...data,headline:"",subheadline:"",body:"",imageUrl:source,kicker:{...data.kicker,enabled:false},strap:{...data.strap,enabled:false},caption:{...data.caption,enabled:false}} as ArticleData);

export function sortSandboxLayers<T extends {story:StoryFrame}>(items:T[]):T[] {
  if(!items.some(i=>i.story.compositionSettings.sandbox||i.story.compositionSettings.sandboxArtworkLayer!==undefined))return items;
  return [...items].sort((a,b)=>(a.story.compositionSettings.sandbox?.zIndex??a.story.compositionSettings.sandboxArtworkLayer??0)-(b.story.compositionSettings.sandbox?.zIndex??b.story.compositionSettings.sandboxArtworkLayer??0));
}
