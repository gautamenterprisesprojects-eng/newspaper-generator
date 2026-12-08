"use client";
import dynamic from "next/dynamic";
import {useRef,useState} from "react";
import {createPortal} from "react-dom";
import {PanelsTopLeft} from "lucide-react";
import {cloneGeneratedPage,prepareGeneratedPageCapture,type GeneratedPageCapture} from "@/lib/sandbox/generatedPage";
import {sandboxSession} from "@/lib/sandbox/client";
import {useSandboxLanguage} from "@/lib/sandbox/i18n";
import type {SandboxDocument} from "@/lib/sandbox/types";
const Workbench=dynamic(()=>import("@/components/sandbox/SandboxWorkbench"),{ssr:false});
type Props=Omit<GeneratedPageCapture,"publisherId">&{disabled?:boolean};
export default function OpenGeneratedPageInSandbox(props:Props){
 const {t}=useSandboxLanguage(),[busy,setBusy]=useState(false),[copy,setCopy]=useState<SandboxDocument|null>(null),[error,setError]=useState("");
 const latest=useRef(props);latest.current=props;
 const open=async()=>{
  if(busy)return;setBusy(true);setError("");const captured=latest.current;
  try{
   const session=sandboxSession();
   const response=await fetch("/api/sandbox/generated-page",{method:"POST",headers:{Authorization:`Bearer ${session.token}`,"Content-Type":"application/json"},body:JSON.stringify({sourcePublisherId:session.publisherId,sourceDocumentId:captured.document.id,sourcePageId:captured.pageId}),cache:"no-store",signal:AbortSignal.timeout(20000)});
   const permission=await response.json() as {publisherId:string;sandboxDocumentId:string;editorPageId:string};
   if(!response.ok||permission.publisherId!==session.publisherId||latest.current.document!==captured.document||latest.current.pageId!==captured.pageId)throw Error("The current page or authenticated session changed.");
   const prepared=await prepareGeneratedPageCapture({...captured,publisherId:permission.publisherId,documentId:permission.sandboxDocumentId,editorPageId:permission.editorPageId});
   if(latest.current.document!==captured.document||latest.current.pageId!==captured.pageId)throw Error("The current page changed.");
   const document=cloneGeneratedPage(prepared);
   setCopy(document);
  }catch{setError(t("Unable to open this page in Sandbox. Your generated page has not been changed."));}
  finally{setBusy(false);}
 };
 return <>
  <button type="button" className="publisher-action-button" data-action="OPEN_IN_SANDBOX" data-tour="editor-open-sandbox" disabled={props.disabled||busy||!props.articles.length} onClick={()=>void open()} aria-label={t("Open in Sandbox Mode")}><PanelsTopLeft size={20}/><span>{busy?t("Opening layout studio…"):t("Open in Sandbox Mode")}</span></button>
  {error?<div role="alert" style={{position:"fixed",right:150,top:90,zIndex:2300,background:"#fff1d6",padding:12,maxWidth:360}}>{error}<button type="button" onClick={()=>setError("")}>{t("Close")}</button></div>:null}
  {copy?createPortal(<Workbench key={copy.id} initialDocument={copy} onClose={()=>setCopy(null)} onSaved={()=>{}}/>,window.document.body):null}
 </>;
}
