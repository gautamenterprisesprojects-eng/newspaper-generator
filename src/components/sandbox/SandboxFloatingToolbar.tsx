"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {useSandboxControlsDock} from "./SandboxControlsDock";
import {toolbarPosition,type ToolbarAnchor} from "@/lib/sandbox/contextualTools";
import styles from "./floatingToolbar.module.css";
export type {ToolbarAnchor} from "@/lib/sandbox/contextualTools";
/** One viewport-sized, non-printing shell for semantic, rich-text and object controls. */
export default function SandboxFloatingToolbar({anchor,children,label="Formatting controls",initialOpen=true,openKey,initialPanel=false,placement="auto"}:{anchor:()=>ToolbarAnchor|null;children:ReactNode;label?:string;initialOpen?:boolean;openKey?:number;initialPanel?:boolean;placement?:"auto"|"below"}){
 const dock=useSandboxControlsDock(),reopenToken=dock?.reopenToken;
 useEffect(()=>{if(reopenToken!==undefined)setOpen(!initialPanel);},[reopenToken,initialPanel]);
 const [panelHeight,setPanelHeight]=useState<number>();
 const root=useRef<HTMLDivElement>(null),[open,setOpen]=useState(initialPanel?false:initialOpen),[pinned,setPinned]=useState(false),[point,setPoint]=useState({left:8,top:80});
 useEffect(()=>{if(openKey!==undefined)setOpen(true);},[openKey]);
 useEffect(()=>{let frame=0;const place=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const a=anchor(),b=root.current?.getBoundingClientRect();if(!a||!b)return;const space=window.innerHeight-a.top-a.height-18,limit=placement==="below"&&space>=80?Math.min(window.innerHeight*.65,space):window.innerHeight*.65;setPanelHeight(v=>v===limit?v:limit);const next=toolbarPosition(a,b.width,Math.min(b.height,limit),{width:window.innerWidth,height:window.innerHeight},placement);setPoint(p=>p.left===next.left&&p.top===next.top?p:next);});};place();const observer=new ResizeObserver(place);if(root.current)observer.observe(root.current);window.addEventListener("scroll",place,true);window.addEventListener("resize",place);return()=>{observer.disconnect();window.removeEventListener("scroll",place,true);window.removeEventListener("resize",place);cancelAnimationFrame(frame);};},[anchor,open,placement]);
 useEffect(()=>{const outside=(e:PointerEvent)=>{if(!pinned&&root.current&&!root.current.contains(e.target as Node))setOpen(false);};window.document.addEventListener("pointerdown",outside,true);return()=>window.document.removeEventListener("pointerdown",outside,true);},[pinned]);
 const controls=<button type="button" aria-label="Show contextual controls" title={label} onClick={()=>setOpen(true)}>Controls</button>;
 if(!open&&initialPanel&&dock?.articleToolbarHost)return createPortal(controls,dock.articleToolbarHost);
 return createPortal(<div ref={root} className={styles.floatingPanel} data-sandbox-toolbar="true" data-contextual-toolbar={label} style={{position:"fixed",...point,zIndex:24000,maxWidth:"calc(100vw - 16px)",maxHeight:panelHeight??"65vh",overflow:"auto",font:"12px Arial"}} onPointerDown={e=>e.stopPropagation()}>
 {open?<><div className={styles.floatingTitle} style={{display:"flex",justifyContent:"flex-end",gap:4,background:"#f4faf9",border:"1px solid #a7bebd",borderBottom:0,padding:3}}><button type="button" aria-label="Pin contextual toolbar" aria-pressed={pinned} onClick={()=>setPinned(v=>!v)}>{pinned?"Unpin":"Pin"}</button><button type="button" aria-label="Hide contextual toolbar" onClick={()=>setOpen(false)}>Hide controls</button></div>{children}</>:controls}
 </div>,document.body);
}
