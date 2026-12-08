"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import SandboxLibrary from "./SandboxLibrary";
import { useEditorStore } from "@/store/editorStore";
import { EditorCanvasLoader } from "@/components/editor/EditorCanvasLoader";
import NewsIntakeConsole from "./NewsIntakeConsole";

export default function SandboxStandalone(){
 const params=useSearchParams(),[editor,setEditor]=useState(false);
 const [workspace,setWorkspace]=useState(params.get("workspace")||"");
 if(workspace==="intake"||workspace==="custom-news")return <NewsIntakeConsole admin={workspace==="custom-news"} onClose={()=>setWorkspace("")}/>;
 if(editor)return <EditorCanvasLoader/>;
 return <main style={{position:"fixed",inset:0,zIndex:2000,background:"#f4f7f3",overflow:"auto"}}>
  <SandboxLibrary source="mine" pageKind="inside" initialAdmin={params.get("admin")==="1"} initialCreate={params.get("create")==="1"} initialVersionId={params.get("layoutVersionId")??undefined} onUse={(runtime,articles,languageMode)=>{
   useEditorStore.getState().importNewswireStories("Custom layout",articles,{sandboxRuntime:runtime,pageKind:runtime.pageKind,languageMode,bylineName:"",subheadingStyle:{backgroundColor:"#111111",textColor:"#ffffff",borderColor:"#111111",backgroundOpacity:1}});setEditor(true);
  }}/>
 </main>;
}
