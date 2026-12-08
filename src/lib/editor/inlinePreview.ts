"use client";
import {useCallback,useEffect,useSyncExternalStore} from "react";
import type {ArticleLayout,ArticleBoxModel} from "@/types/editor";

export type InlinePreview={owner:symbol;story:ArticleBoxModel;layout:ArticleLayout;base:ArticleLayout;finished:boolean;mask?:string};
// Transient paint results only. Copy remains in the existing editing transaction
// and is committed through its original article/draft/history handlers.
const previews=new Map<string,InlinePreview>(),listeners=new Map<string,Set<()=>void>>();
const notify=(id:string)=>listeners.get(id)?.forEach(fn=>fn());
export function paintInlinePreview(id:string,preview:Omit<InlinePreview,"finished">){previews.set(id,{...preview,finished:false});notify(id);}
export function hideInlineInk(id:string,preview:Omit<InlinePreview,"finished">,kind:string){const old=previews.get(id);previews.set(id,{...(old??preview),finished:false,mask:kind});notify(id);}
export function finishInlinePreview(id:string,owner:symbol){const p=previews.get(id);if(p?.owner===owner){previews.set(id,{...p,finished:true,mask:undefined});notify(id);}}
export function clearInlinePreview(id:string,owner:symbol){if(previews.get(id)?.owner===owner){previews.delete(id);notify(id);}}
export function useInlinePreview(id:string,layout:ArticleLayout){
 const subscribe=useCallback((fn:()=>void)=>{let set=listeners.get(id);if(!set){set=new Set();listeners.set(id,set);}set.add(fn);return()=>{set!.delete(fn);if(!set!.size)listeners.delete(id);};},[id]);
 const get=useCallback(()=>previews.get(id)??null,[id]);
 const preview=useSyncExternalStore(subscribe,get,()=>null);
 useEffect(()=>{if(preview?.finished&&layout!==preview.base)clearInlinePreview(id,preview.owner);},[id,layout,preview]);
 return preview?.finished&&layout!==preview.base?null:preview;
}
