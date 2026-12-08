"use client";
import {createContext,useContext,useLayoutEffect,useRef,useSyncExternalStore,type ReactNode} from "react";

/** UI bindings to existing edit callbacks, never a second document/style store. */
export type QuickNumber={value:number;min:number;max:number;step?:number;unit?:string;set:(value:number)=>void;reset?:()=>void};
export type QuickChoice={value:string;options:readonly string[];set:(value:string)=>void};
export type QuickColour={value:string;set:(value:string)=>void;clear?:()=>void;opacity?:QuickNumber};
export type QuickShape={value:string;options:readonly string[];set:(value:string)=>void;radius?:QuickNumber;borderWidth?:QuickNumber;borderColour?:QuickColour};
export type QuickTarget={id:string;label:string;scope?:string;disabled?:boolean;columns?:QuickChoice;shape?:QuickShape;background?:QuickColour;textColour?:QuickColour;fontSize?:QuickNumber;spacing?:QuickNumber;tracking?:QuickNumber;font?:QuickChoice;weight?:QuickChoice;leading?:QuickNumber;leadingMode?:QuickChoice;horizontalScale?:QuickNumber;verticalScale?:QuickNumber;toggles?:Partial<Record<"bold"|"italic"|"underline"|"superscript"|"subscript"|"smallCaps",{value:boolean;set:(value:boolean)=>void}>>};

type Store=ReturnType<typeof createQuickFormattingStore>;
/** A few mounted selection owners publish references. Only the shortcut UI subscribes. */
export function createQuickFormattingStore(){
 const owners=new Map<symbol,{priority:number;target:QuickTarget}>(),listeners=new Set<()=>void>();let current:QuickTarget|null=null;
 const emit=()=>{const next=[...owners.values()].sort((a,b)=>b.priority-a.priority)[0]?.target??null;if(next===current)return;current=next;listeners.forEach(fn=>fn());};
 return {getSnapshot:()=>current,subscribe:(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};},publish:(key:symbol,priority:number,target:QuickTarget|null)=>{if(target)owners.set(key,{priority,target});else owners.delete(key);emit();},remove:(key:symbol)=>{owners.delete(key);emit();}};
}
const Context=createContext<Store|null>(null);
export function QuickFormattingProvider({children}:{children:ReactNode}){const store=useRef<Store|null>(null);if(!store.current)store.current=createQuickFormattingStore();return <Context.Provider value={store.current}>{children}</Context.Provider>;}
export function useQuickFormattingTarget(target:QuickTarget|null,priority=0){
 const store=useContext(Context),key=useRef(Symbol("formatting-selection"));
 useLayoutEffect(()=>{store?.publish(key.current,priority,target);});
 useLayoutEffect(()=>{const owner=key.current;return()=>store?.remove(owner);},[store]);
}
const noopSubscribe=()=>()=>{},empty=()=>null;
export function useQuickFormattingSelection(){const store=useContext(Context);return useSyncExternalStore(store?.subscribe??noopSubscribe,store?.getSnapshot??empty,empty);}
