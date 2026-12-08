import {archiveDataURL} from "@/lib/drafts/DraftArchive";
/** Retry transient print-resource failures without changing the requested asset. */
export async function fetchPrintResource(source:string,init:RequestInit={}){
 let last:unknown;
 for(let attempt=0;attempt<3;attempt++){
  try{const response=await fetch(source,{...init,signal:init.signal??AbortSignal.timeout(30000)});
   if(response.ok||![408,425,429,500,502,503,504].includes(response.status)||attempt===2)return response;
   await response.body?.cancel();
  }catch(error){last=error;if(init.signal?.aborted||attempt===2)throw error;}
  await new Promise(resolve=>setTimeout(resolve,150*(attempt+1)));
 }
 throw last??Error("The print resource could not be loaded.");
}
const fonts=new Map<string,Promise<Uint8Array>>();
export function printFontBytes(source:string){
 let pending=fonts.get(source);if(pending)return pending;
 if(fonts.size>=40)fonts.delete(fonts.keys().next().value!);
 pending=(async()=>{const response=await fetchPrintResource(source);if(!response.ok)throw Error("Print font could not be loaded. Check the connection and retry; the page is retained.");return new Uint8Array(await response.arrayBuffer());})();
 fonts.set(source,pending);pending.catch(()=>fonts.delete(source));return pending;
}
export async function decodePrintImage(blob:Blob){
 let failed=false;
 if(typeof createImageBitmap==="function")try{const image=await createImageBitmap(blob);return {source:image as CanvasImageSource,width:image.width,height:image.height,repaired:false,close:()=>image.close()};}catch{failed=true;}
 if(typeof Image==="undefined")throw Error("NATIVE_FALLBACK: Decode this photograph in the editor.");
 const image=new Image();image.src=await archiveDataURL(blob);await image.decode();
 return {source:image as CanvasImageSource,width:image.naturalWidth,height:image.naturalHeight,repaired:failed,close:()=>image.removeAttribute("src")};
}
