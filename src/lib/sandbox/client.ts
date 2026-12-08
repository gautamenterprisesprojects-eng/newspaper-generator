import type { LayoutVersion, SandboxDocument } from "./types";
import { layoutStructure } from "./pageState";
export type LayoutLibrary={userId:string;isAdmin:boolean;layouts:LayoutVersion[]};
export const sandboxSession=()=>{const p=new URLSearchParams(window.location.search);return {token:p.get("authToken")||"",publisherId:p.get("publisherId")||""};};
export async function sandboxNewspaperName(signal: AbortSignal): Promise<string> {
  const params = new URLSearchParams(window.location.search);
  const launchName = params.get("newspaperName")?.trim();
  if (launchName) return launchName;
  const {token, publisherId} = sandboxSession(), apiBase = params.get("apiBase")?.replace(/\/$/, "");
  if (!token || !publisherId || !apiBase) return "";
  const response = await fetch(`${apiBase}/publisher/profile/${encodeURIComponent(publisherId)}`, {
    headers: {Authorization: `Bearer ${token}`}, signal, cache: "no-store",
  });
  if (!response.ok) throw new Error("Newspaper profile unavailable.");
  const profile = await response.json();
  return typeof profile.newspaper_name === "string" ? profile.newspaper_name.trim() : "";
}
export async function layoutRequest<T>(path:string,body?:unknown):Promise<T>{
  const response=await fetch(`/api/sandbox/${path}`,{method:body?"POST":"GET",headers:{Authorization:`Bearer ${sandboxSession().token}`,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store"});
  const data=await response.json();if(!response.ok)throw new Error(data.error||data.message||"Layout request failed.");return data as T;
}
export function reusableLayout(document:SandboxDocument){const {header:_header,headerArtwork:_artwork,generatedOrigin:_origin,generatedHeader:_generatedHeader,...layout}=layoutStructure(document);return {...layout,elements:layout.elements.map(e=>({...e,...(e.semantic?{semantic:{version:1 as const,role:e.semantic.role,...(e.semantic.sourceIndex!==undefined?{sourceIndex:e.semantic.sourceIndex}:{})},...(e.text?{text:{...e.text,copy:""}}:{})}:{}),...(e.shape?.mode==="object"?{shape:{...e.shape,contour:undefined}}:{})}))};}
export const loadLibrary=(admin=false)=>layoutRequest<LayoutLibrary>(`layouts${admin?"?admin=1":""}`);
export const saveLayout=(document:SandboxDocument,previous?:LayoutVersion,draft=false)=>layoutRequest<{id:string;layoutId:string;version:number}>("layouts",{document:reusableLayout(document),layoutId:document.generatedOrigin?undefined:previous?.layoutId,baseVersion:document.generatedOrigin?0:previous?.version??0,createNew:!!document.generatedOrigin,draft});
export const layoutAction=(id:string,action:string,allowedUserIds?:string[],notes="")=>layoutRequest(`layouts/${id}/action`,{action,allowedUserIds,notes});
export function downloadLayoutDraft(document:SandboxDocument){const url=URL.createObjectURL(new Blob([JSON.stringify({format:"pagemint-layout-draft",fileVersion:1,document:reusableLayout(document)})],{type:"application/json"}));const a=window.document.createElement("a");a.href=url;a.download=`${document.name.replace(/[^\p{L}\p{N} _-]/gu,"_")||"layout"}.pagemint-layout`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
