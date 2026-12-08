"use client";
import {createContext,useContext,useState,type ReactNode} from "react";

type ControlsDock={host:HTMLDivElement|null;open:boolean;close:()=>void;reopenToken?:number};
type ArticleToolbarDock={articleToolbarHost:HTMLSpanElement|null;setArticleToolbarHost:(host:HTMLSpanElement|null)=>void};
const Context=createContext<(ControlsDock&ArticleToolbarDock)|null>(null);

/** Formatting is editor UI, kept outside the newspaper and its saved document. */
export function SandboxControlsDock({host,open,close,reopenToken,children}:ControlsDock&{children:ReactNode}){
 const [articleToolbarHost,setArticleToolbarHost]=useState<HTMLSpanElement|null>(null);
 return <Context.Provider value={{host,open,close,reopenToken,articleToolbarHost,setArticleToolbarHost}}>{children}</Context.Provider>;
}
export const useSandboxControlsDock=()=>useContext(Context);
