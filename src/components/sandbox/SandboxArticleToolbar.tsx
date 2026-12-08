"use client";
import {useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {toolbarPosition,type ToolbarAnchor} from "@/lib/sandbox/contextualTools";
import styles from "./floatingToolbar.module.css";

/** Intrinsic-width editor UI; never participates in newspaper geometry. */
export default function SandboxArticleToolbar({anchor,children}:{anchor:()=>ToolbarAnchor|null;children:ReactNode}){
 const root=useRef<HTMLDivElement>(null),[point,setPoint]=useState({left:8,top:80});
 useLayoutEffect(()=>{let frame=0;const place=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const a=anchor(),b=root.current?.getBoundingClientRect();if(!a||!b)return;const next=toolbarPosition(a,b.width,b.height,{width:window.innerWidth,height:window.innerHeight});setPoint(p=>p.left===next.left&&p.top===next.top?p:next);});};place();const observer=new ResizeObserver(place);if(root.current)observer.observe(root.current);window.addEventListener("scroll",place,true);window.addEventListener("resize",place);return()=>{observer.disconnect();window.removeEventListener("scroll",place,true);window.removeEventListener("resize",place);cancelAnimationFrame(frame);};},[anchor]);
 return createPortal(<div ref={root} className={styles.articlePanel} data-sandbox-toolbar="true" data-editor-only="true" data-article-toolbar="true" style={{...point}} onPointerDown={e=>e.stopPropagation()}>{children}</div>,document.body);
}
