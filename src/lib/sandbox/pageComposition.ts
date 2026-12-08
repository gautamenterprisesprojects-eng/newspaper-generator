import {composeGeneratedArticle} from "./generatedComposition";
import { composeRegionArticle,partKey } from "./regionComposition";
import { prototypeArticle } from "@/data/prototypeArticle";
import { createStoryFrame, fitSandboxNewswireArticle, getSandboxCompositionSettings } from "@/store/editorStore";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { inspectArticleQuality } from "@/engines/EditorialLayoutQuality/LayoutQualityValidator";
import { applySandboxSlot } from "./runtime";
import { availableVariants, storyContent } from "./newsLibrary";
import { sandboxPhotoSource } from "./liveNews";
import { compileSandboxPreview } from "./preview";
import type { StoryBinding } from "./pageState";
import type { RuntimeLayout, RuntimeSlot, SandboxDocument } from "./types";
import type { SandboxSample, SandboxSampleCache } from "./sample";
import type { LocalizedNewswireContent, NewswireStory } from "@/lib/newswire";
import type { StoryColumnSpan } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { styleSandboxArticle, styleSandboxLayout, sandboxByline } from "./appearance";
import { fittedSandboxCopy, previousSandboxComposition, rememberSandboxComposition, sandboxCompositionKey } from "./compositionCache";

function boundNewswire(binding: StoryBinding): NewswireStory {
  const { source, language, edits } = binding, content = storyContent(source, language);
  if (!content) throw new Error("Saved story content is unavailable.");
  const chosen = availableVariants(source, language).find(v => v.id === binding.variant);
  const body = edits?.body ?? chosen?.body;
  const localized: LocalizedNewswireContent = {
    ...content, language, kicker: "kicker" in content ? content.kicker || "" : "", subheadings: "subheadings" in content ? content.subheadings : [],
    shortBody: body ?? content.shortBody ?? "", mediumBody: body ?? content.mediumBody ?? "", longBody: body ?? content.longBody ?? "", body: body ?? content.body,
    headline: edits?.headline ?? content.headline, subheadline: edits?.subheadline ?? content.subheadline,
    caption: edits?.caption ?? content.caption, imageCaption: edits?.caption ?? content.imageCaption,
    place: edits?.location ?? content.place, category: source.category, imageUrl: binding.imageOverride?.dataUrl ?? (content.imageUrl || source.imageUrl),
    sourceUrl: source.sourceUrl,
  };
  return { ...source, bylineName: edits?.author ?? source.bylineName ?? "", localized: { [language]: localized }, ...localized };
}
export function relativeSandboxSlot(slot:RuntimeSlot){
 const {x,y,columnStart:_columnStart,columnSpan:_columnSpan,...rest}=slot;
 return {...rest,settings:{...rest.settings,reservedRegions:rest.settings.reservedRegions?.map(r=>({...r,x:r.x-x,y:r.y-y}))}};
}
const translatedSamples=new Map<string,{slot:RuntimeSlot;value:SandboxSample}>();
export const sandboxCompositionStats={composed:0,translated:0};
export function composeBoundArticle(slot: RuntimeSlot, binding: StoryBinding): SandboxSample {
 if(binding.generatedSnapshot)return composeGeneratedArticle(slot,binding,composeLegacyBoundArticle);
 const {semanticHeightLimit:_heightLimit,...capacity}=relativeSandboxSlot(slot);
 const key=partKey([capacity,{...binding,imageOverride:binding.imageOverride?{...binding.imageOverride,dataUrl:undefined,imageUrl:binding.imageOverride.dataUrl}:undefined}]);
 const previous=translatedSamples.get(key);
 if(previous&&previous.value.story.height<=Math.max(slot.height,slot.semanticHeightLimit??slot.height)+.01){
  translatedSamples.delete(key);translatedSamples.set(key,previous);
  if(previous.slot.x===slot.x&&previous.slot.y===slot.y)return previous.value;
  sandboxCompositionStats.translated++;
  return {...previous.value,story:{...previous.value.story,x:slot.x,y:slot.y,columnStart:slot.columnStart as StoryColumnSpan,columnSpan:slot.columnSpan as StoryColumnSpan,compositionSettings:{...previous.value.story.compositionSettings,reservedRegions:slot.settings.reservedRegions}}};
 }
 sandboxCompositionStats.composed++;const value=composeRegionArticle(slot,binding,composeLegacyBoundArticle);
 translatedSamples.set(key,{slot,value});if(translatedSamples.size>32)translatedSamples.delete(translatedSamples.keys().next().value!);
 return value;
}
function composeLegacyBoundArticle(slot: RuntimeSlot, binding: StoryBinding): SandboxSample {
  const {author,location,agency}=sandboxByline(binding);
  slot={...slot,settings:{...slot.settings,sandbox:{...slot.settings.sandbox,bylineMetadata:slot.article.byline?{author,location,agency}:{author:"",location:"",agency:""}}}};
  const item = boundNewswire(binding), hasPhoto = Boolean(item.imageUrl), data = structuredClone(prototypeArticle);
  data.headline = item.headline; data.subheadline = item.subheadline; data.body = item.body;
  data.author = item.bylineName || ""; data.location = item.place || "";
  data.caption = { ...data.caption, enabled: !!item.caption, text: item.caption };
  const frame = createStoryFrame({ ...slot, columnStart: slot.columnStart as StoryColumnSpan, columnSpan: slot.columnSpan as StoryColumnSpan, articleData: data, compositionSettings: getSandboxCompositionSettings() });
  let story = applySandboxSlot({ ...frame, contentLanguage: binding.language, ...(binding.imageCrop?{imageCrop:binding.imageCrop}:{}) }, slot, hasPhoto);
  story = applySandboxSlot({ ...story, articleData: fittedSandboxCopy(binding, slot, () => fitSandboxNewswireArticle(story, item, binding.language, slot.recommendedApiTier, slot)) }, slot, hasPhoto);
  if(slot.article.headline && binding.headlineFormatting && richTextToPlainText(binding.headlineFormatting)===item.headline) story={...story,articleData:styleSandboxArticle({...story.articleData,headline:binding.headlineFormatting},slot.article.appearance)};
  story.articleData = { ...story.articleData, author: slot.article.byline?author:"", location:slot.article.byline?location:"",agency:slot.article.byline?agency:"" };
  const layout = styleSandboxLayout(composeArticleBox(story, story.articleData, story.compositionSettings), slot.article.appearance);
  return { story, layout, imageSource: hasPhoto ? sandboxPhotoSource(item.imageUrl) : "", overset: layout.body.overflow || layout.metrics.hiddenLines > 0, quality: inspectArticleQuality(layout, story, story.articleData, story.compositionSettings) };
}
export function composeEditorialPage(document: SandboxDocument, cache: SandboxSampleCache = new Map(), runtime?: RuntimeLayout | null): { articles: SandboxSample[]; error: string } {
  const active = runtime === undefined ? compileSandboxPreview(document).runtime : runtime;
  if (!active || !document.editorial) return { articles: [], error: "" };
  const articles: SandboxSample[] = [], errors: string[] = [];
  const liveIds = new Set(active.slots.map(s => s.id)); for (const id of cache.keys()) if (!liveIds.has(id)) cache.delete(id);
  for (const slot of active.slots) {
    const binding = document.editorial.assignments[slot.id]; if (!binding) continue;
    const key = sandboxCompositionKey(slot, binding), previous = cache.get(slot.id);
    try { if (previous?.key === key) articles.push(previous.value); else { const value = previousSandboxComposition(cache, key) ?? composeBoundArticle(slot, binding); cache.set(slot.id, { key, value }); rememberSandboxComposition(cache, key, value); articles.push(value); } }
    catch (e) { errors.push(`${slot.id}: ${(e as Error).message}`); }
  }
  return { articles, error: errors.join("; ") };
}
export function composeCachedBoundArticle(slot: RuntimeSlot, binding: StoryBinding, cache: SandboxSampleCache): SandboxSample {
  const key = sandboxCompositionKey(slot, binding), previous = cache.get(slot.id);
  if (previous?.key === key) return previous.value;
  const value = previousSandboxComposition(cache, key) ?? composeBoundArticle(slot, binding);
  cache.set(slot.id, { key, value }); rememberSandboxComposition(cache, key, value); return value;
}
