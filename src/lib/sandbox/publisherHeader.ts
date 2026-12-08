import { createDocument, createEditionPage } from "@/engines/DocumentEngine/DocumentEngine";
import { createDefaultHeaderSystemState } from "@/engines/HeaderSystem/HeaderDefaults";
import { FRONT_HEADER_HEIGHT_PT, INSIDE_HEADER_HEIGHT_PT } from "@/engines/HeaderSystem/HeaderGeometry";
import { getPublisherInsideHeaderHeightOverride } from "@/lib/publisherHeaderOverrides";
import type { SandboxDocument } from "./types";
import { contentBounds } from "./model";

/** Only publication artwork/metadata: no credentials or news in header snapshots. */
export type SandboxPublisherHeader = {
 publisherId: string; publicationName: string; city: string; edition: string;
 date: string; pageNumber: number; section: string;
 frontUrl: string; insideUrl: string; frontHeight: number; insideHeight: number;
 price: string; year: string; volume: string; thought: string;
};
export const sandboxToday = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
export function publisherHeaderFromProfile(profile:Record<string,unknown>,params:URLSearchParams):SandboxPublisherHeader {
 const editions=Array.isArray(profile.editions)?profile.editions:[],index=Math.max(0,Number(params.get("editionIndex"))||0);
 const edition=editions[index] as {name?:string;front_header_url?:string;inside_header_url?:string}|undefined;
 const text=(value:unknown,fallback="")=>typeof value==="string"||typeof value==="number"?String(value).slice(0,2000):fallback;
 const publisherId=params.get("publisherId")||"",start=Number(profile.publication_start_year),date=params.get("date")||sandboxToday();
 return {publisherId,publicationName:text(profile.newspaper_name,params.get("newspaperName")||"Newspaper"),city:text(profile.city),edition:text(edition?.name,params.get("edition")||""),date:/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date))?date:sandboxToday(),pageNumber:Math.min(999,Math.max(1,Math.floor(Number(params.get("pageNumber")||params.get("page"))||1))),section:params.get("section")||"",
 frontUrl:String(edition?.front_header_url||profile.front_page_header_url||""),insideUrl:String(edition?.inside_header_url||profile.remaining_page_header_url||""),frontHeight:FRONT_HEADER_HEIGHT_PT,insideHeight:getPublisherInsideHeaderHeightOverride(publisherId)||INSIDE_HEADER_HEIGHT_PT,
 price:text(profile.cover_price),year:Number.isFinite(start)&&start>0?`Year-${new Date().getFullYear()-start+1}`:"",volume:text(profile.last_volume_number),thought:params.get("dailyThought")||text(profile.daily_thought)};
}
export async function loadSandboxPublisherHeader(signal:AbortSignal) {
 const params=new URLSearchParams(window.location.search),id=params.get("publisherId"),token=params.get("authToken");
 if(!id||!token)return publisherHeaderFromProfile({},params);
 const apiBase=(params.get("apiBase")||"https://pagemint1.gautamenterprises.org/api/v1").replace(/\/$/,"");
 const response=await fetch(`${apiBase}/publisher/profile/${encodeURIComponent(id)}`,{headers:{Authorization:`Bearer ${token}`},signal,cache:"no-store"});
 if(!response.ok)throw Error("Publisher header could not be loaded. Retry before exporting.");
 return publisherHeaderFromProfile(await response.json(),params);
}
export function sandboxHeaderHeight(d:SandboxDocument){return d.headerMode==="existing"&&d.header?(d.pageKind==="front"?d.header.frontHeight:d.header.insideHeight):0;}
export function sandboxHeaderKey(d:SandboxDocument){const key=JSON.stringify([d.pageKind,d.headerMode,d.pageMaster.width,d.pageMaster.contentX,d.pageMaster.contentWidth,d.header]);return d.generatedHeader?key+":"+JSON.stringify(d.generatedHeader):key;}
/** Header growth moves the entire printable layout as one proportional unit,
 * including linked semantic children and photographs. Nothing is left under it. */
export function setSandboxHeader(d:SandboxDocument,header:SandboxPublisherHeader,pageKind=d.pageKind,mode=d.headerMode):SandboxDocument {
 const old=contentBounds(d),height=mode==="existing"?(pageKind==="front"?header.frontHeight:header.insideHeight):0;
 const gap=3,newY=mode==="existing"?height+gap:Math.max(3,d.pageMaster.contentX*72),bottom=old.y+old.height,newHeight=bottom-newY;
 if(newHeight<72)throw Error("The header leaves insufficient room for the page. Increase the paper height.");
 const previous=d.header? sandboxHeaderHeight(d)+gap:old.y;
 const changingReservation=Math.abs(newY-previous)>.01||old.y<newY-.01;
 const y=changingReservation?newY:old.y,h=bottom-y,scale=h/old.height;
 const elements=changingReservation?d.elements.map(e=>{
  // Master decorations outside the printable area stay where they were authored.
  if(e.bounds.y<old.y-.1||e.bounds.y+e.bounds.height>bottom+.1)return e;
  const next=structuredClone(e);next.bounds.y=y+(e.bounds.y-old.y)*scale;next.bounds.height=e.bounds.height*scale;
  if(next.article?.regions&&Math.abs(scale-1)>.0001){for(const collection of [next.article.regions.regions,next.article.regions.defaults])if(collection)for(const region of Object.values(collection)){region.y*=scale;region.height*=scale;}if(next.article.regions.referenceImage){next.article.regions.referenceImage.y*=scale;next.article.regions.referenceImage.height*=scale;}}
  if(next.text){next.text.region.height=next.bounds.height;if(next.text.news&&Math.abs(scale-1)>.0001){for(const part of next.text.news.parts){part.region.y*=scale;part.region.height*=scale;if(part.image)part.image.captionRegion.height*=scale;}}}
  return next;
 }):d.elements;
 return {...d,pageKind,header,headerMode:mode,headerArtwork:undefined,generatedHeader:undefined,pageMaster:{...d.pageMaster,headerHeight:height/72,contentY:y/72,contentHeight:h/72},elements};
}
/** A shared layout always receives the launched publisher's own artwork. */
export function attachSandboxPublisher(d:SandboxDocument,publisher:SandboxPublisherHeader):SandboxDocument {
 const saved=d.header?.publisherId===publisher.publisherId?d.header:undefined;
 const header={...publisher,...(saved?{date:saved.date,pageNumber:saved.pageNumber,section:saved.section}:{}),...(!saved&&d.editorial?{pageNumber:d.editorial.pageNumber}:{})};
 const next=setSandboxHeader(d,header);
 return saved&&sandboxHeaderKey(next)===sandboxHeaderKey(d)?{...next,headerArtwork:d.headerArtwork}:next;
}
export function sandboxHeaderDocument(d:SandboxDocument) {
 if(d.generatedHeader){const h=d.generatedHeader;return createDocument({id:d.id,metadata:h.metadata,pages:[{...h.page,masterPage:d.pageMaster}],headerSystem:h.headerSystem});}
 const h=d.header!;
 const metadata={newspaperName:h.publicationName,edition:h.edition,date:h.date,language:"bilingual",version:"1"};
 const headerSystem=createDefaultHeaderSystemState(metadata),set=headerSystem.headerSets[headerSystem.activeHeaderSetId!],profile=headerSystem.publicationProfiles[set.publicationProfileId];
 Object.assign(profile,{city:h.city,price:h.price,establishedText:h.year,volumeLabel:h.volume,dailyThought:h.thought});
 Object.assign(set.front,{height:h.frontHeight,headerImageUrl:h.frontUrl||undefined});Object.assign(set.inside,{height:h.insideHeight,headerImageUrl:h.insideUrl||undefined});
 const page=createEditionPage({id:d.id,pageNumber:h.pageNumber,pageType:d.pageKind==="front"?"front":"city",sectionName:h.section||d.category});page.masterPage=d.pageMaster;
 return createDocument({id:d.id,metadata,pages:[page],headerSystem});
}
export function validateSandboxHeader(d:SandboxDocument){
 const h=d.header;if(h){
  for(const key of ["publisherId","publicationName","city","edition","date","section","frontUrl","insideUrl","price","year","volume","thought"] as const)if(typeof h[key]!=="string"||h[key].length>(key.endsWith("Url")?4_000_000:2000))throw Error("Invalid publisher header.");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(h.date)||Number.isNaN(Date.parse(h.date))||new Date(h.date+"T12:00:00Z").toISOString().slice(0,10)!==h.date||!Number.isInteger(h.pageNumber)||h.pageNumber<1||h.pageNumber>999||![h.frontHeight,h.insideHeight].every(v=>Number.isFinite(v)&&v>=18&&v<=400))throw Error("Invalid header date, page number or height.");
  for(const url of [h.frontUrl,h.insideUrl])if(url&&!/^https?:\/\//i.test(url)&&!/^\/(?!\/)/.test(url)&&!/^data:image\/(png|jpeg|svg\+xml)[;,]/.test(url))throw Error("Unsupported header image URL.");
 }
 if(d.headerArtwork&&(!h||typeof d.headerArtwork.key!=="string"||d.headerArtwork.key.length>8_100_000||typeof d.headerArtwork.dataUrl!=="string"||d.headerArtwork.dataUrl.length>16_000_000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d.headerArtwork.dataUrl)))throw Error("Invalid portable header artwork.");
}
