import {sandboxPhotoSource} from "./liveNews";
import {storyContent} from "./newsLibrary";
import {archiveDataURL} from "@/lib/drafts/DraftArchive";
import {fetchPrintResource,decodePrintImage} from "./printResources";
import type {SandboxDocument} from "./types";

const cache=new Map<string,Promise<{source:string;repaired:boolean;mimeType:"image/png"|"image/jpeg"}>>();
async function printableImage(source:string){
 if(!cache.has(source)){
  if(cache.size>=16)cache.delete(cache.keys().next().value!);
  cache.set(source,(async()=>{
   const response=await fetchPrintResource(sandboxPhotoSource(source),{credentials:"same-origin"});if(!response.ok)throw Error("The photograph could not be loaded.");
   let blob=await response.blob();if(blob.size>20*1024*1024)throw Error("The photograph exceeds 20 MB.");
   const bitmap=await decodePrintImage(blob);let repaired=bitmap.repaired;
   try{
    if(!bitmap.width||bitmap.width*bitmap.height>40_000_000)throw Error("The photograph exceeds 40 megapixels.");
    if(repaired||!["image/png","image/jpeg"].includes(blob.type)){
     const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;const context=canvas.getContext("2d");if(!context)throw Error("Image conversion is unavailable.");context.drawImage(bitmap.source,0,0);blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Image conversion failed.")),blob.type==="image/jpeg"?"image/jpeg":"image/png",.96));repaired=true;
    }
   }finally{bitmap.close();}
   if(blob.size>20*1024*1024)throw Error("The prepared photograph exceeds 20 MB.");
   return {source:repaired||!source.startsWith("data:")?await archiveDataURL(blob):source,repaired,mimeType:blob.type as "image/png"|"image/jpeg"};
  })().catch(error=>{cache.delete(source);throw error;}));
 }
 return cache.get(source)!;
}
/** Prepare only visible, actually used page assets. Canonical news and unused
 * images are never changed. Valid portable photo bytes stay byte-for-byte equal. */
export async function repairSandboxImages(input:SandboxDocument){
 const d=structuredClone(input),actions:string[]=[],issues:string[]=[];let changed=false;
 const load=async(source:string,name:string)=>{try{const value=await printableImage(source);if(value.source!==source){changed=true;if(value.repaired)actions.push(`${name}: repaired legacy image encoding.`);}return value;}catch{issues.push(`${name}: this picture cannot be read. Replace it to restore the picture; your layout and source are retained.`);return undefined;}};
 for(const e of d.elements.filter(e=>!e.hidden)){
  if(e.assetId&&d.assets[e.assetId]){const a=d.assets[e.assetId],p=await load(a.dataUrl,e.name);if(p){if(p.source.length>4_000_000)throw Error(`${e.name}: repaired artwork exceeds its portable size limit.`);d.assets[e.assetId]={...a,dataUrl:p.source,mimeType:p.mimeType};}}
  if(e.text?.news)for(const part of e.text.news.parts)if(part.image&&part.region.visible){const p=await load(part.image.dataUrl,`${e.name} / ${part.image.name}`);if(!p)continue;if(p.source.length>3_500_000)throw Error(`${e.name}: repaired photograph exceeds its portable size limit.`);part.image={...part.image,dataUrl:p.source};}
  if(e.article&&e.article.imagePreference!=="none"&&d.elements.some(p=>p.image?.ownerArticleId===e.id&&!p.hidden)){
   const binding=d.editorial?.assignments[e.id];if(!binding)continue;const selected=storyContent(binding.source,binding.language),source=binding.imageOverride?.dataUrl??(selected?.imageUrl||binding.source.imageUrl);if(!source)continue;
   const p=await load(source,e.name);if(!p)continue;if(binding.imageOverride){if(p.source.length>3_400_000)throw Error(`${e.name}: repaired replacement photo exceeds its portable size limit.`);binding.imageOverride={...binding.imageOverride,dataUrl:p.source,mimeType:p.mimeType};}
   else for(const content of [binding.source,...Object.values(binding.source.localized??{})])if(content.imageUrl===source)content.imageUrl=p.source;
  }
 }
 if(d.headerArtwork){const p=await load(d.headerArtwork.dataUrl,"Publisher header");if(p)d.headerArtwork={...d.headerArtwork,dataUrl:p.source};}
 return {document:changed?d:input,actions,issues};
}
