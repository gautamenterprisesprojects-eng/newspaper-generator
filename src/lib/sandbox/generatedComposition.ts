import {joinArticleBackgrounds} from "./joinedBackgrounds";
import {paintRegionBlock,paintArticleRegions,regionGeometrySignature} from "./regionPaint";
import {resolveSandboxBackgrounds} from "./backgroundGeometry";
import {defaultContainerStyles} from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import {generatedSlotSignature} from "./generatedPage";
import {composeRegionArticle} from "./regionComposition";
import {inspectArticleQuality} from "@/engines/EditorialLayoutQuality/LayoutQualityValidator";
import {sandboxPhotoSource} from "./liveNews";
import type {RuntimeSlot} from "./types";
import type {StoryBinding} from "./pageState";
import type {SandboxSample} from "./sample";
import type {ArticleLayout} from "@/types/editor";

/** Only imported generated results enter this path. Legacy composition is untouched. */
export function composeGeneratedArticle(slot:RuntimeSlot,binding:StoryBinding,composeNative:(slot:RuntimeSlot,binding:StoryBinding)=>SandboxSample):SandboxSample {
 const snap=binding.generatedSnapshot!;
 const frame={...structuredClone(snap.frame),id:slot.id,x:slot.x,y:slot.y,width:slot.width,height:slot.height};
 if(binding.imageCrop)frame.imageCrop=structuredClone(binding.imageCrop);
 const layout=structuredClone(snap.layout);if(layout.image&&binding.imageCrop)layout.image={...layout.image,crop:structuredClone(binding.imageCrop)};const source=binding.source.localized?.[binding.language]??binding.source;
 const imageSource=binding.imageOverride?.dataUrl||source.imageUrl||binding.source.imageUrl;
 let base:SandboxSample={story:frame,layout,imageSource:imageSource?sandboxPhotoSource(imageSource):"",regions:structuredClone(slot.article.regions),quality:inspectArticleQuality(layout,frame,frame.articleData,frame.compositionSettings),overset:layout.body.overflow||layout.metrics.hiddenLines>0};
 for(const child of slot.settings.sandbox.semanticFrame?.children??[])if(child.role==="inlineSubheading"){
  const block=layout.inlineSubheadline?.[child.sourceIndex??0];if(block)block.sandboxSemanticId=child.id;
 }
 const geometryUnchanged=generatedSlotSignature(slot)===generatedSlotSignature(snap.baselineSlot);
 if(geometryUnchanged&&JSON.stringify(binding.edits)===JSON.stringify(snap.initialEdits)&&JSON.stringify(binding.headlineFormatting)===JSON.stringify(snap.initialFormatting)&&!binding.imageOverride&&!binding.imageCrop&&!binding.bulletinOverrides)return base;
 // Colours and corner radii cannot alter capacity. Reuse the exact native
 // composition, including inline headings, fact boxes and original padding.
 if(slot.article.regions&&snap.baselineSlot.article.regions&&regionGeometrySignature(slot)===regionGeometrySignature(snap.baselineSlot)&&JSON.stringify(binding.edits)===JSON.stringify(snap.initialEdits)&&JSON.stringify(binding.headlineFormatting)===JSON.stringify(snap.initialFormatting)&&!binding.imageOverride&&!binding.imageCrop&&!binding.bulletinOverrides){
  const painted=paintArticleRegions(layout,slot.article.regions,snap.baselineSlot.article.regions),border=slot.settings.sandbox.articleBorder;
  painted.containerStyles={...defaultContainerStyles,...painted.containerStyles,article:{...defaultContainerStyles.article!,...painted.containerStyles?.article,...(slot.article.appearance?.backgroundColor?{containerBackgroundColor:slot.article.appearance.backgroundColor}:{}),...(border?{containerBorderWidth:border.width,containerBorderColor:border.color,containerBorderRadius:border.radius??0}:{})}};
  const children=slot.settings.sandbox.semanticFrame?.children??[];
  for(const c of children)if(c.role==="inlineSubheading"&&c.region){const block=painted.inlineSubheadline?.find(b=>b.sandboxSemanticId===c.id),prior=snap.baselineSlot.settings.sandbox.semanticFrame?.children.find(b=>b.id===c.id);if(block&&JSON.stringify(c.region.style)!==JSON.stringify(prior?.region?.style))painted.inlineSubheadline=painted.inlineSubheadline!.map(b=>b===block?paintRegionBlock(b,c.region!):b);}
  painted.semanticOutlines=children.filter(c=>c.role!=="insideArticle"&&c.role!=="image"&&c.role!=="exclusion"&&c.style.borderWidth>0).map(c=>({...c.bounds,stroke:c.style.border,strokeWidth:c.style.borderWidth,cornerRadius:c.style.radius}));
  return {...base,layout:resolveSandboxBackgrounds(frame,joinArticleBackgrounds(painted))};
 }
 // Adding/removing a photograph changes the native flow topology. Reuse the
 // existing compositor only after that explicit edit, keeping opening exact.
 const hasPhoto=!!slot.settings.sandbox.imageBounds&&slot.article.imagePreference!=="none"&&!!imageSource;
 if(hasPhoto!==!!snap.layout.image)base=composeNative(slot,{...binding,generatedSnapshot:undefined});
 const result=composeRegionArticle(slot,binding,()=>base);
 const old=snap.baselineSlot.article.regions?.regions,current=slot.article.regions?.regions;
 const regionSame=(key:keyof NonNullable<typeof old>)=>JSON.stringify(old?.[key])===JSON.stringify(current?.[key]);
 // Keep untouched native headline composition/line breaks exactly. A byline edit
 // still recomposes the body through its normal exclusion and sentence fitting.
 for(const key of ["headline","subheadline"] as const)if((!snap.baselineSlot.settings.sandbox.semanticFrame?.children.some(c=>c.role===key)||slot.settings.sandbox.semanticFrame?.children.some(c=>c.role===key))&&regionSame(key)&&binding.edits?.[key]===snap.initialEdits?.[key]&&!slot.settings.sandbox.semanticFrame?.children.some(c=>c.role===key&&c.override!==undefined)&&!(key==="headline"&&binding.headlineFormatting))result.layout[key]=structuredClone(snap.layout[key]);
 if(["body","byline","caption","photoCredit","source","bulletin","kicker","strap"].every(k=>regionSame(k as keyof NonNullable<typeof old>))&&binding.edits?.body===snap.initialEdits?.body&&binding.edits?.byline===snap.initialEdits?.byline&&!binding.bulletinOverrides&&!binding.imageOverride&&!binding.imageCrop&&JSON.stringify(slot.settings.sandbox.imageBounds)===JSON.stringify(snap.baselineSlot.settings.sandbox.imageBounds)&&JSON.stringify(slot.settings.reservedRegions)===JSON.stringify(snap.baselineSlot.settings.reservedRegions)&&JSON.stringify(slot.settings.sandbox.semanticFrame)===JSON.stringify(snap.baselineSlot.settings.sandbox.semanticFrame))result.layout.body=structuredClone(snap.layout.body);
 result.layout=resolveSandboxBackgrounds(result.story,result.layout);
 if(result.layout.image&&binding.imageCrop)result.layout.image={...result.layout.image,crop:structuredClone(binding.imageCrop)};
 return result;
}
