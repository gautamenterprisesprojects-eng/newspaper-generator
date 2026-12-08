import type {SandboxDocument} from "./types";

export type SandboxPhotoOverride={dataUrl:string;name:string;mimeType:"image/png"|"image/jpeg"};
export function validatePhotoOverride(value:unknown):asserts value is SandboxPhotoOverride {
 const photo=value as SandboxPhotoOverride;
 if(!photo||!["image/png","image/jpeg"].includes(photo.mimeType)||typeof photo.name!=="string"||photo.name.length>250||typeof photo.dataUrl!=="string"||photo.dataUrl.length>3_400_000||!photo.dataUrl.startsWith(`data:${photo.mimeType};base64,`)||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(photo.dataUrl))throw Error("Use a portable PNG or JPEG smaller than 2.5 MB.");
}
/** A page-only replacement never changes canonical agency/publisher news. The
 * existing image frame, caption, story ID, cropping and layout remain attached. */
export function replaceSandboxPhoto(document:SandboxDocument,articleId:string,photo:SandboxPhotoOverride):SandboxDocument {
 validatePhotoOverride(photo);
 const binding=document.editorial?.assignments[articleId],article=document.elements.find(e=>e.id===articleId&&e.article);
 if(!binding||!article||article.locked||article.hidden)throw Error("Select an unlocked placed story to replace its photo.");
 const image=document.elements.find(e=>e.image?.ownerArticleId===articleId&&!e.hidden);
 if(!image||image.locked)throw Error("Select an unlocked existing photo box.");
 return {...document,editorial:{...document.editorial!,assignments:{...document.editorial!.assignments,[articleId]:{...binding,imageOverride:photo}}}};
}
