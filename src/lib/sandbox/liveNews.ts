import { getLocalizedArticleContent, getSlotLanguage, hasMeaningfulLocalizedContent, type PageLanguageMode, type NewswireStory } from "@/lib/newswire";
import type { RuntimeLayout } from "./types";

export const sandboxPhotoSource=(source:string)=>/^https?:/i.test(source)?`/api/print-image?url=${encodeURIComponent(source)}`:source;

/** Use the existing production image proxy and keep broken upstream photos out of photo slots. */
export async function prepareSandboxNews(runtime:RuntimeLayout,pool:NewswireStory[],language:PageLanguageMode,signal?:AbortSignal):Promise<NewswireStory[]> {
 let available=pool;const checked=new Map<string,boolean>();
 for(let attempt=0;attempt<=pool.length;attempt++){
  const selected=selectSandboxNews(runtime,available,language);
  const needed=selected.filter((item,i)=>item.imageUrl&&runtime.slots[i].settings.sandbox.imageBounds&&runtime.slots[i].article.imagePreference!=="none");
  await Promise.all(needed.map(async item=>{if(checked.has(item.imageUrl))return;const image=new Image(),abort=()=>{image.src="";};try{signal?.throwIfAborted();signal?.addEventListener("abort",abort,{once:true});image.crossOrigin="anonymous";image.src=sandboxPhotoSource(item.imageUrl);await image.decode();signal?.throwIfAborted();checked.set(item.imageUrl,image.naturalWidth>0&&image.naturalHeight>0);}catch(e){if(signal?.aborted)throw e;checked.set(item.imageUrl,false);}finally{signal?.removeEventListener("abort",abort);}}));
  const broken=new Set(needed.filter(item=>checked.get(item.imageUrl)===false).map(item=>item.id));
  if(!broken.size)return available;
  available=available.map(item=>broken.has(item.id)?{...item,imageUrl:""}:item);
 }
 throw new Error("Not enough live stories with photographs for these frames.");
}

export function selectSandboxNews(runtime:RuntimeLayout,pool:NewswireStory[],language:PageLanguageMode,pinned:ReadonlyMap<string,string>=new Map()):NewswireStory[] {
 const used=new Set<string>(),assigned=new Map<string,NewswireStory>(),wordCounts=new Map<string,number>();
 const eligibleFor=(slot:RuntimeLayout["slots"][number],story:NewswireStory)=>
  !used.has(story.id)&&(slot.article.category==="Any"||story.category.toLowerCase()===slot.article.category.toLowerCase())&&
  hasMeaningfulLocalizedContent(story,getSlotLanguage(language,runtime.slots.findIndex(s=>s.id===slot.id)),slot.recommendedApiTier);
 // Editing keeps each existing sample attached to its frame. A fresh live-news
 // request clears these pins and performs capacity matching again.
 for(const slot of runtime.slots){const id=pinned.get(slot.id),item=id?pool.find(story=>story.id===id&&eligibleFor(slot,story)):undefined;
  if(item&&(!slot.settings.sandbox.imageBounds||slot.article.imagePreference==="none"||item.imageUrl)){used.add(item.id);assigned.set(slot.id,item);}}
 // Reserve scarce photos/category matches, then supply the largest frames first.
 const slots=runtime.slots.filter(slot=>!assigned.has(slot.id)).sort((a,b)=>Number(b.article.imagePreference==="required")-Number(a.article.imagePreference==="required")||Number(Boolean(b.settings.sandbox.imageBounds))-Number(Boolean(a.settings.sandbox.imageBounds))||Number(b.article.category!=="Any")-Number(a.article.category!=="Any")||b.estimatedCapacityWords-a.estimatedCapacityWords);
 for(const slot of slots){
  const slotLanguage=getSlotLanguage(language,runtime.slots.findIndex(s=>s.id===slot.id));
  const eligible=pool.filter(story=>eligibleFor(slot,story));
  const wants=Boolean(slot.settings.sandbox.imageBounds)&&slot.article.imagePreference!=="none";
  const preferred=eligible.filter(story=>Boolean(story.imageUrl)===wants);
  const candidates=preferred.length?preferred:slot.article.imagePreference==="required"?[]:eligible;
  const target=Math.max(25,slot.estimatedCapacityWords*1.5);
  const score=(story:NewswireStory)=>{const key=story.id+":"+slotLanguage;let words=wordCounts.get(key);
   if(words===undefined){const content=getLocalizedArticleContent(story,slotLanguage,1000);words=(content?.body??story.longBody??story.body).trim().split(/\s+/u).filter(Boolean).length;wordCounts.set(key,words);}
   return words<target?1_000_000_000+target-words:words-target;
  };
  const item=candidates.sort((a,b)=>score(a)-score(b))[0];
  if(!item)throw new Error(wants?"Not enough live stories with photographs for these frames.":"Not enough live stories for these frames and categories.");
  used.add(item.id);assigned.set(slot.id,item);
 }
 return runtime.slots.map(slot=>assigned.get(slot.id)!);
}

export async function fetchSandboxNews(categories:string[],language:PageLanguageMode,count:number,signal?:AbortSignal):Promise<NewswireStory[]> {
 const result=await Promise.all([...new Set(categories)].map(async category=>{
  const response=await fetch(`/api/newswire?${new URLSearchParams({category,language,limit:String(Math.min(150,Math.max(24,count*3)))})}`,{signal});
  const payload=await response.json();
  if(!response.ok||payload.meta?.baseUrl==="fallback"||!Array.isArray(payload.data))throw new Error(payload.error||"Live news is unavailable. Existing work was kept.");
  return payload.data as NewswireStory[];
 }));
 return [...new Map(result.flat().map(item=>[item.id,item])).values()];
}
