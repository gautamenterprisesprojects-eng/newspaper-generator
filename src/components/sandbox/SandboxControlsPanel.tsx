"use client";
import {type ReactNode} from "react";
import {createPortal} from "react-dom";
import {useSandboxControlsDock} from "./SandboxControlsDock";
import {BoxBoundaryControls} from "./SandboxSemanticControls";
import type {SandboxElement} from "@/lib/sandbox/types";

/** Large object properties use the explicit left button, never the hover bar. */
export default function SandboxControlsPanel({children,label="Box properties"}:{children:ReactNode;label?:string}){
 const dock=useSandboxControlsDock();
 if(!dock?.open||!dock.host)return null;
 return createPortal(<div data-sandbox-toolbar="true" data-editor-only="true" data-sandbox-panel="true" role="toolbar" aria-label={label} style={{background:"white",border:"1px solid #a7bebd",padding:8,borderRadius:5,color:"#173d46",font:"12px Arial"}} onPointerDown={e=>e.stopPropagation()}>{children}</div>,dock.host);
}
export function SandboxBoundaryDock({element,disabled,change}:{element:SandboxElement;disabled:boolean;change:(patch:Partial<SandboxElement>)=>void}){
 return <SandboxControlsPanel label="Box border and corners"><BoxBoundaryControls element={element} disabled={disabled} change={change}/></SandboxControlsPanel>;
}
