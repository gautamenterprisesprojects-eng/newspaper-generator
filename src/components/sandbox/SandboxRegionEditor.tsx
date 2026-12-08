"use client";
import UiIcon from "@/components/editor/UiIcon";
import {hideInlineInk} from "@/lib/editor/inlinePreview";
import {articleTextLines} from "@/lib/editor/composedText";
import {articleInlinePreview,endArticleInlinePreview} from "@/lib/sandbox/inlineComposition";
import {replaceReferencePlainText} from "@/engines/ReferenceEditing/ReferenceEditingModel";
import {useState,useEffect,useRef,useMemo} from "react";
import SandboxFloatingToolbar from "./SandboxFloatingToolbar";
import SandboxArticleToolbar from "./SandboxArticleToolbar";
import {useSandboxControlsDock} from "./SandboxControlsDock";
import {deriveRegions,resolveRegions,attachRegionsToImage,editRegion,createRegion,type RegionKind,type SemanticRegion,type ArticleRegions} from "@/lib/sandbox/regions";
import {semanticText} from "@/lib/sandbox/semanticText";
import {semanticOwner} from "@/lib/sandbox/semanticChildren";
import {printRegionStyle,regionCopy} from "@/lib/sandbox/regionComposition";
import {regionBlockBounds} from "@/lib/sandbox/regionInk";
import {sandboxSession} from "@/lib/sandbox/client";
import {requestSandboxBulletins,withGeneratedBulletinSource} from "@/lib/sandbox/bulletinGeneration";
import {colorHeadlineWords} from "@/lib/sandbox/appearance";
import type {SandboxDocument} from "@/lib/sandbox/types";
import type {SandboxSample} from "@/lib/sandbox/sample";
import type {ArticleLayoutTextLine} from "@/types/editor";
import SandboxBulletinCopyEditor from "./SandboxBulletinCopyEditor";
import {sandboxBodyColumns} from "@/lib/sandbox/photoSnap";
import SandboxRegionToolbar from "./SandboxRegionToolbar";
import {useQuickFormattingTarget} from "@/components/editor/quickFormatting";
import {regionQuickTarget,sandboxQuickTarget} from "./quickFormattingBindings";
import SandboxInlineEditor,{type InlinePart,type InlineTextAction} from "./SandboxInlineEditor";

export type RegionRequest={articleId:string;kind:RegionKind;sequence:number;edit?:{x:number;y:number;pointerId?:number};initialAction?:InlineTextAction};
export type RegionSelection={articleId:string;kind:RegionKind};
type Props={document:SandboxDocument;item:SandboxSample;zoom:number;paper:React.RefObject<HTMLDivElement|null>;commit:(document:SandboxDocument)=>void;onEditing:(selection:RegionSelection|null)=>void;onRegionSelected?:(selected:boolean)=>void;onTextSelected?:(kind:RegionKind,click?:{x:number;y:number})=>void;snap:boolean;request?:RegionRequest;previewMode?:boolean;prepareCopy?:(kind:RegionKind,click:{x:number;y:number},initialAction?:InlineTextAction)=>void};
export default function SandboxRegionEditor({document:doc,item,zoom,paper,commit,onEditing,onRegionSelected,onTextSelected,snap,request,prepareCopy,previewMode=false}:Props){
 const dock=useSandboxControlsDock();
 const element=doc.elements.find(e=>e.id===item.story.id)!,binding=previewMode?undefined:doc.editorial?.assignments[item.story.id];
 const model=useMemo(()=>{
  // Selection/handles use the exact resolved rectangles shared by preview/PDF.
  const resolved=item.regions??(element.article?.regions?attachRegionsToImage(resolveRegions(element.article.regions,element.bounds.width),item.layout.image,regionBlockBounds(item.layout.byline)):deriveRegions(item.layout,element.bounds.width)),regions={...resolved.regions};
  for(const key of ["byline","caption","photoCredit","source"] as const){const r=regions[key],printed=item.regions?.regions[key];if(r&&printed){const next={...r};for(const axis of ["x","y","width","height"] as const)if(r[`${axis}Mode`]==="AUTO")next[axis]=printed[axis];regions[key]=next;}}
  return {...resolved,regions};
 },[element.article?.regions,element.bounds.width,item.layout,item.regions]);
 const [selected,setSelected]=useState<RegionKind|null>(null),[editing,setEditing]=useState<{kind:RegionKind;click:{x:number;y:number;pointerId?:number};parts:InlinePart[];text:string;initialAction?:InlineTextAction}|null>(null),[ghost,setGhost]=useState<SemanticRegion|null>(null),[notice,setNotice]=useState("");
 const [openKey,setOpenKey]=useState(0);
 const choose=(kind:RegionKind,click?:{x:number;y:number})=>{setSelected(kind);setOpenKey(v=>v+1);onTextSelected?.(kind,click);window.document.getElementById("pagemint-sandbox")?.focus({preventScroll:true});};
 const [generating,setGenerating]=useState(false),[bulletinEditing,setBulletinEditing]=useState(false);
 const [bulletinSuggestion,setBulletinSuggestion]=useState<{points:string[];version:number}|null>(null),generation=useRef<AbortController|null>(null);
 useEffect(()=>{setGenerating(false);setBulletinSuggestion(null);return()=>{generation.current?.abort();generation.current=null;};},[binding?.canonicalStoryId,binding?.language]);
 const drag=useRef<{x:number;y:number;region:SemanticRegion;resize:boolean;vertical:boolean}|null>(null),raf=useRef(0),latest=useRef({doc,model,selected});latest.current={doc,model,selected};
 const save=(next:ArticleRegions)=>{const d=latest.current.doc;commit({...d,elements:d.elements.map(e=>e.id===item.story.id?{...e,article:{...e.article!,regions:next}}:e)});};
 useEffect(()=>{
  if(!selected||editing)return;
  const move=(event:KeyboardEvent)=>{
   const target=event.target as HTMLElement|null;
   if(!event.key.startsWith("Arrow")||event.ctrlKey||event.metaKey||event.altKey||target?.closest("input,textarea,select,[contenteditable=true]"))return;
   const state=latest.current,key=state.selected,r=key?state.model.regions[key]:undefined;if(!key||!r)return;
   event.preventDefault();event.stopImmediatePropagation();const delta=(event.shiftKey?5:.5)*72/25.4;
   save(editRegion(state.model,key,{x:r.x+(event.key==="ArrowRight"?delta:event.key==="ArrowLeft"?-delta:0),y:r.y+(event.key==="ArrowDown"?delta:event.key==="ArrowUp"?-delta:0)}));
  };
  window.addEventListener("keydown",move,true);return()=>window.removeEventListener("keydown",move,true);
 },[selected,editing]);
 const wordRange=useRef<{start:number;end:number}|null>(null);
 const change=(patch:Partial<SemanticRegion>,explicitTextColour=false)=>{
  // Both shortcut and existing hover boundary inputs must reach the same
  // authored child style on imported pages. Keep all other region edits on
  // their original save/editRegion path.
  if(selected&&Object.keys(patch).length===1&&(patch.cornerRadius!==undefined||patch.borderWidth!==undefined||patch.borderColor!==undefined)){
   const d=latest.current.doc,child=d.elements.find(e=>e.text&&e.semantic?.role===selected&&semanticOwner(e)===element.id&&!e.hidden);
   if(child){commit({...d,elements:d.elements.map(e=>e.id===child.id?{...e,style:{...e.style,...(patch.cornerRadius!==undefined?{radius:patch.cornerRadius}:{}),...(patch.borderWidth!==undefined?{borderWidth:patch.borderWidth}:{}),...(patch.borderColor!==undefined?{border:patch.borderColor}:{})}}:e)});return;}
  }
  const range=wordRange.current,d=latest.current.doc,b=d.editorial?.assignments[item.story.id];
  if(selected==="headline"&&patch.style?.textColor!==undefined&&(explicitTextColour||patch.style.textColor!==model.regions.headline?.style.textColor)&&range&&range.start!==range.end&&b){const text=regionCopy(b,"headline"),start=Math.min(range.start,range.end),end=Math.max(range.start,range.end);if(end<=text.length){const formatting=colorHeadlineWords(b.headlineFormatting??text,start,end,patch.style.textColor);commit({...d,editorial:{...d.editorial!,assignments:{...d.editorial!.assignments,[item.story.id]:{...b,headlineFormatting:formatting}}}});return;}}
  if(selected)save(editRegion(latest.current.model,selected,patch));
 };
 const rawLines=(kind:RegionKind):ArticleLayoutTextLine[]=>kind==="body"?articleTextLines(item.layout,"body"):kind==="caption"?item.layout.caption?.textBlock.lineBoxes??[]:kind==="photoCredit"?item.layout.caption?.creditBlock?.lineBoxes??[]:kind==="source"?item.layout.caption?.sourceBlock?.lineBoxes??[]:kind==="bulletin"?item.layout.factBox?.bullets.flatMap(b=>b.lineBoxes)??[]:kind==="kicker"||kind==="strap"?item.layout[kind]?.textBlock.lineBoxes??[]:item.layout[kind].lineBoxes;
 const flowHeading=(kind:RegionKind)=>(kind==="headline"||kind==="subheadline")&&Boolean((item.layout[kind] as typeof item.layout.headline&{sandboxObstacleFlow?:boolean}).sandboxObstacleFlow);
 const lines=(kind:RegionKind):ArticleLayoutTextLine[]=>flowHeading(kind)?rawLines(kind).flatMap(line=>(line.segments??[]).map(fragment=>({...line,...fragment,x:line.x+(fragment.x-line.x)*(line.scaleX??1),width:fragment.width*(line.scaleX??1),segments:undefined}))):rawLines(kind);
 const begin=(kind:RegionKind,click:{x:number;y:number;pointerId?:number},initialAction?:InlineTextAction)=>{
  if(!binding){prepareCopy?.(kind,click);return;}const child=doc.elements.find(e=>e.semantic?.role===kind&&semanticOwner(e)===element.id&&!e.hidden);const text=child?semanticText(doc,child):regionCopy(binding,kind),r=model.regions[kind];if(!r)return;
  // Edit the entire source once. Printed fragments and columns never own copy.
  const parts:InlinePart[]=[{...r,id:"source",start:0,end:text.length,lines:lines(kind),body:kind==="body"}];
  wordRange.current=null;setSelected(kind);setEditing({kind,click,parts,text,initialAction});onEditing({articleId:item.story.id,kind});
 };
 const handledRequest=useRef<number|undefined>(undefined);
 useEffect(()=>{if(!request||request.articleId!==element.id||handledRequest.current===request.sequence)return;handledRequest.current=request.sequence;choose(request.kind);if(request.edit){if(!binding)prepareCopy?.(request.kind,request.edit,request.initialAction);else begin(request.kind,request.edit,request.initialAction);}},[request,binding]);
 useEffect(()=>{onRegionSelected?.(!!selected);return()=>onRegionSelected?.(false);},[selected,onRegionSelected]);
 useEffect(()=>()=>onEditing(null),[]);
 useEffect(()=>{wordRange.current=null;},[selected]);
 const exit=()=>{setEditing(null);onEditing(null);};
 const startDrag=(event:React.PointerEvent,resize:boolean,vertical=false)=>{if(!selected)return;event.preventDefault();event.stopPropagation();event.currentTarget.setPointerCapture(event.pointerId);drag.current={x:event.clientX,y:event.clientY,region:model.regions[selected]!,resize,vertical};};
 const moveDrag=(event:React.PointerEvent)=>{const d=drag.current;if(!d)return;const x=(event.clientX-d.x)/zoom,y=(event.clientY-d.y)/zoom,step=snap?72/25.4:0,round=(v:number)=>step?Math.round(v/step)*step:v;cancelAnimationFrame(raf.current);raf.current=requestAnimationFrame(()=>setGhost(d.resize?{...d.region,width:d.vertical?d.region.width:Math.max(12,round(d.region.width+x)),height:Math.max(8,round(d.region.height+y))}:{...d.region,x:Math.max(0,round(d.region.x+x)),y:Math.max(0,round(d.region.y+y))}));};
 const endDrag=(event:React.PointerEvent)=>{const d=drag.current;if(!d||!selected)return;cancelAnimationFrame(raf.current);const x=(event.clientX-d.x)/zoom,y=(event.clientY-d.y)/zoom,step=snap?72/25.4:0,round=(v:number)=>step?Math.round(v/step)*step:v;save(editRegion(latest.current.model,selected,d.resize?{...(d.vertical?{}:{width:Math.max(12,round(d.region.width+x))}),height:Math.max(8,round(d.region.height+y))}:{x:Math.max(0,round(d.region.x+x)),y:Math.max(0,round(d.region.y+y))}));drag.current=null;setGhost(null);};
 const reset=(part:"position"|"size"|"typography"|"all")=>{if(!selected)return;const initial=model.defaults?.[selected]??deriveRegions(item.layout,element.bounds.width).regions[selected],old=model.regions[selected];if(!initial||!old)return;if(part==="all"){save({...model,regions:{...model.regions,[selected]:structuredClone(initial)}});return;}save({...model,regions:{...model.regions,[selected]:part==="position"?{...old,x:initial.x,y:initial.y,xMode:"AUTO",yMode:"AUTO"}:part==="size"?{...old,width:initial.width,height:initial.height,widthMode:"AUTO",heightMode:"AUTO"}:{...old,style:initial.style}}});};
 const cancelBulletinEditing=()=>{generation.current?.abort();generation.current=null;setGenerating(false);setBulletinSuggestion(null);setBulletinEditing(false);};
 const generateBulletins=async()=>{
  if(!binding||generation.current)return;const identity=binding.canonicalStoryId,language=binding.language,controller=new AbortController();generation.current=controller;setGenerating(true);setNotice("");
  try{
   const points=await requestSandboxBulletins({token:sandboxSession().token,canonicalStoryId:identity,language,headline:regionCopy(binding,"headline"),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(100000)])});
   const d=latest.current.doc,old=d.editorial?.assignments[item.story.id];
   if(generation.current!==controller||controller.signal.aborted||!old||old.canonicalStoryId!==identity||old.language!==language||latest.current.selected!=="bulletin")return;
   commit({...d,editorial:{...d.editorial!,assignments:{...d.editorial!.assignments,[item.story.id]:withGeneratedBulletinSource(old,points)}}});
   setBulletinSuggestion({points,version:Date.now()});setBulletinEditing(true);setNotice("Automatic bulletin points are ready. Review or edit them, then click Apply bulletin points.");
  }catch(error){if(!controller.signal.aborted)setNotice(error instanceof Error?error.message:"Bulletins are unavailable. Your manual points are unchanged.");}
  finally{if(generation.current===controller){generation.current=null;setGenerating(false);}}
 };

 const previewOwner=useRef(Symbol("region-inline"));
 const editedDocument=(text:string)=>{if(!editing)return latest.current.doc;const d=latest.current.doc,session=d.editorial!,old=session.assignments[element.id];return {...d,elements:d.elements.map(e=>e.id===element.id?{...e,article:{...e.article!,regions:latest.current.model}}:e.semantic?.role===editing.kind&&semanticOwner(e)===element.id?{...e,semantic:{...e.semantic,override:text},...(e.text?{text:{...e.text,copy:text}}:{})}:e),editorial:{...session,assignments:{...session.assignments,[element.id]:editing.kind==="bulletin"?{...old,bulletinOverrides:text.split(/\n/).filter(Boolean).slice(0,4)}:{...old,edits:{...old.edits,[editing.kind]:text},...(editing.kind==="headline"?{headlineFormatting:old.headlineFormatting?replaceReferencePlainText(old.headlineFormatting,text) as typeof old.headlineFormatting:undefined}:{})}}}};};
 const r=selected?(ghost??model.regions[selected]):null;
 const quickTarget=selected&&r?regionQuickTarget(`${element.id}:${selected}`,element.name,r,change,selected):null;
 if(quickTarget&&selected){
  // Imported field outlines are owned by the semantic child's existing box
  // style. Use that same boundary handler rather than a parent-only region.
  const child=doc.elements.find(e=>e.semantic?.role===selected&&semanticOwner(e)===element.id&&!e.hidden);
  if(child){const target=sandboxQuickTarget(doc,child,"body","",patch=>{const d=latest.current.doc;commit({...d,elements:d.elements.map(e=>e.id===child.id?{...e,...patch}:e)});});if(target){quickTarget.shape=target.shape;quickTarget.disabled=target.disabled;}}
 }
 if(quickTarget?.textColour&&selected==="headline"&&r){
  // The existing headline colour command supports word ranges. Read its real
  // rich spans without copying selection into document or React state.
  Object.defineProperty(quickTarget.textColour,"value",{get:()=>{const range=wordRange.current,formatting=latest.current.doc.editorial?.assignments[element.id]?.headlineFormatting;if(range&&range.start!==range.end&&formatting){let end=0;for(const span of formatting.spans){end+=span.text.length;if(end>Math.min(range.start,range.end))return span.color??r.style.textColor;}}return r.style.textColor;}});
  quickTarget.textColour.set=textColor=>change({style:{...r.style,textColor}},true);
 }
 if(quickTarget&&selected!=="body"){const parentTarget=sandboxQuickTarget(doc,{...element,article:{...element.article!,regions:model}},"body","",patch=>{const d=latest.current.doc;commit({...d,elements:d.elements.map(e=>e.id===element.id?{...e,...patch}:e)});});quickTarget.columns=parentTarget?.columns;}
 useQuickFormattingTarget(quickTarget,10);
 const addBulletin=()=>{
  if(model.regions.bulletin){setSelected("bulletin");setBulletinSuggestion(null);setBulletinEditing(true);return;}
  const body=model.regions.body;if(!body)return;const column=sandboxBodyColumns(element,doc.pageMaster.gutter*72,model)[0];
  const x=column?column.x-element.bounds.x:body.x+body.padding,width=column?.width??body.width;
  const obstacles=[item.layout.image,item.layout.caption,model.regions.byline].filter(b=>!!b&&b.x<x+width&&b.x+b.width>x);
  const y=Math.max(body.y+body.padding,...obstacles.map(b=>b!.y+b!.height+3)),height=Math.min(100,body.y+body.height-y);
  if(height<20){setNotice("Make more room in this Article Frame before adding a Bulletin Box.");return;}
  const bulletin={...createRegion({x,y,width,height},item.layout.body.columns[0]?.lines[0]?.style),orientation:"vertical" as const,count:4,gap:4,padding:4,bulletStyle:"disc" as const};
  bulletin.style.fontSize=Math.max(8,bulletin.style.fontSize);save({...model,regions:{...model.regions,bulletin}});setSelected("bulletin");setBulletinEditing(true);
 };
 const applyBulletinPoints=(points:string[])=>{
  const d=latest.current.doc,b=d.editorial?.assignments[element.id];if(!b)return;
  commit({...d,elements:d.elements.map(e=>e.id===element.id?{...e,article:{...e.article!,regions:latest.current.model}}:e),editorial:{...d.editorial!,assignments:{...d.editorial!.assignments,[element.id]:{...b,bulletinOverrides:points}}}});setBulletinEditing(false);setBulletinSuggestion(null);
 };

 return <>
 <div style={{position:"absolute",inset:0,pointerEvents:"none",zIndex:3}}>
 {model.regions.bulletin?.visible?<button aria-label="Select bulletin box" title="Bulletin box: click to select, double-click to edit" style={{position:"absolute",left:(element.bounds.x+model.regions.bulletin.x)*zoom,top:(element.bounds.y+model.regions.bulletin.y)*zoom,width:model.regions.bulletin.width*zoom,height:model.regions.bulletin.height*zoom,padding:0,border:0,background:"transparent",cursor:"text",pointerEvents:"auto",color:"#52677d",fontSize:Math.max(8,10*zoom)}} onClick={e=>{e.stopPropagation();choose("bulletin");}} onDoubleClick={e=>begin("bulletin",{x:e.clientX,y:e.clientY})}>{!(binding?regionCopy(binding,"bulletin"):item.layout.factBox?.bullets.map(b=>b.text).join("\n"))?"Double-click to add bulletin points":""}</button>:null}
 {Object.entries(model.regions).flatMap(([key,region])=>{const kind=key as RegionKind;if(!region.visible||editing?.kind===kind)return[];return lines(kind).map((line,index)=><button key={`${key}-${index}`} aria-label={`Select ${key} text ${index+1}`} title={`${key}: click to select, double-click to edit`} style={{position:"absolute",left:(element.bounds.x+line.x)*zoom,top:(element.bounds.y+line.y)*zoom,width:Math.max(10,line.width*zoom),height:Math.max(6,line.height*zoom),padding:0,border:0,borderRadius:0,background:"transparent",cursor:"text",pointerEvents:"auto"}} onPointerDown={e=>{if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();e.stopPropagation();choose(kind,{x:e.clientX,y:e.clientY});begin(kind,{x:e.clientX,y:e.clientY,pointerId:e.pointerId});}} onClick={e=>e.stopPropagation()} onDoubleClick={e=>begin(kind,{x:e.clientX,y:e.clientY})}/>);})}
 {r&&selected?<div style={{position:"absolute",left:(element.bounds.x+r.x)*zoom,top:(element.bounds.y+r.y)*zoom,width:r.width*zoom,height:r.height*zoom,outline:"1px solid #087d84",pointerEvents:"none"}}><span style={{position:"absolute",top:-17,left:0,font:"11px Arial",background:"#fff",color:"#087d84"}}>{selected}</span><button aria-label={`Move ${selected} region`} style={{position:"absolute",top:-18,right:14,width:18,height:18,padding:0,cursor:"move",pointerEvents:"auto"}} onPointerDown={e=>startDrag(e,false)} onPointerMove={moveDrag} onPointerUp={endDrag}>↔</button><button aria-label={`Resize ${selected} region`} title={`Resize only the ${selected} region`} style={{position:"absolute",bottom:6,right:6,width:9,height:9,padding:0,border:"1px solid #087d84",background:"white",cursor:"nwse-resize",pointerEvents:"auto"}} onPointerDown={e=>startDrag(e,true)} onPointerMove={moveDrag} onPointerUp={endDrag}/>{selected==="headline"||selected==="body"?<button aria-label={`Resize ${selected} height`} style={{position:"absolute",bottom:-4,left:"calc(50% - 12px)",width:24,height:8,padding:0,border:"1px solid #087d84",background:"white",cursor:"ns-resize",pointerEvents:"auto"}} onPointerDown={e=>startDrag(e,true,true)} onPointerMove={moveDrag} onPointerUp={endDrag}/>:null}</div>:null}
 {editing?<SandboxInlineEditor onRange={range=>{wordRange.current=editing.kind==="headline"?range:null;}} key={editing.kind} {...editing} textStyle={printRegionStyle(model.regions[editing.kind]!.style)} zoom={zoom} origin={element.bounds} language={binding?.language} paperColor={model.regions[editing.kind]?.style.backgroundColor} onExit={exit} beginPreview={()=>hideInlineInk(item.story.id,{owner:previewOwner.current,base:item.layout,story:item.story,layout:item.layout},editing.kind)} reflow={(text,isCurrent)=>articleInlinePreview(editedDocument(text),item,editing.kind,text,previewOwner.current,isCurrent)} endPreview={committed=>endArticleInlinePreview(item.story.id,previewOwner.current,committed)} onCommit={text=>commit(editedDocument(text))}/>:null}
 </div>
 {selected&&r?<SandboxFloatingToolbar placement={selected==="caption"?"below":"auto"} key={selected} openKey={openKey} label={`${selected} controls`} anchor={()=>{const rect=paper.current?.getBoundingClientRect();return rect?{left:rect.left+(element.bounds.x+r.x)*zoom,top:rect.top+(element.bounds.y+r.y)*zoom,width:r.width*zoom,height:r.height*zoom}:null;}}><div>
 {selected==="bulletin"?<div role="group" aria-label="Bulletin copy options" style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",padding:8,background:"#eef6f6",border:"1px solid #a7bebd"}}><button disabled={generating} onClick={()=>{setBulletinSuggestion(null);if(!binding){const rect=paper.current!.getBoundingClientRect();begin("bulletin",{x:rect.left,y:rect.top});}else setBulletinEditing(true);}}>Edit manual bulletin points</button><button aria-label="Auto-generate Bulletins" disabled={generating||!binding} onClick={()=>void generateBulletins()}>{generating?"Generating bulletins…":"Auto-generate Bulletins"}</button><span style={{fontSize:12}}>Generate from this story, then review and apply. Manual editing stays available.</span></div>:null}
 <SandboxRegionToolbar articleBorder={element.article?.border!==false} toggleArticleBorder={()=>{const d=latest.current.doc;commit({...d,elements:d.elements.map(e=>e.id===element.id?{...e,article:{...e.article!,border:e.article?.border===false,regions:latest.current.model}}:e)});}} remove={()=>{const next={...model,regions:{...model.regions}};delete next.regions.bulletin;save(next);setSelected(null);}} kind={selected} region={r} model={model} change={change} changeModel={save} reset={reset} close={()=>{exit();cancelBulletinEditing();setSelected(null);}} edit={()=>{if(selected==="bulletin"){setBulletinEditing(true);return;}const rect=paper.current!.getBoundingClientRect();begin(selected,{x:rect.left+(element.bounds.x+r.x)*zoom+5,y:rect.top+(element.bounds.y+r.y)*zoom+5});}}/>
 {selected==="bulletin"&&bulletinEditing&&binding?<SandboxBulletinCopyEditor key={`${element.id}:${bulletinSuggestion?.version??"manual"}`} text={bulletinSuggestion?.points.join("\n")??regionCopy(binding!,"bulletin")} apply={applyBulletinPoints} cancel={cancelBulletinEditing} generating={generating} generate={()=>void generateBulletins()}/>:null}
 {(item.regionIssues??[]).map((issue,i)=><div key={i} role="status" style={{padding:6,background:"#fff0d0",maxWidth:650}}>{issue.message}{issue.other?<button onClick={()=>{const next=model.regions[issue.other!]!,upper=model.regions[issue.region]!;save(editRegion(model,issue.other!,{y:upper.y+upper.height+2}));}}>Move {issue.other} Down</button>:null}<button onClick={()=>setSelected(null)}>Keep Temporarily</button></div>)}

 {selected==="bulletin"&&binding?.bulletinOverrides?<button disabled={generating} onClick={()=>{const d=latest.current.doc,b=d.editorial!.assignments[item.story.id];commit({...d,editorial:{...d.editorial!,assignments:{...d.editorial!.assignments,[item.story.id]:{...b,bulletinOverrides:undefined}}}});}}>Use source bulletins</button>:null}
 </div></SandboxFloatingToolbar>:null}
 <SandboxArticleToolbar anchor={()=>{const rect=paper.current?.getBoundingClientRect();return rect?{left:rect.left+element.bounds.x*zoom,top:rect.top+element.bounds.y*zoom,width:element.bounds.width*zoom,height:element.bounds.height*zoom}:null;}}>
 <span ref={dock?.setArticleToolbarHost}/>
 <select aria-label="Select article text region" value={selected??""} onChange={e=>{if(e.target.value)choose(e.target.value as RegionKind);else setSelected(null);}}><option value="">Text regions...</option>{Object.keys(model.regions).map(kind=><option key={kind} value={kind}>{kind}</option>)}</select>
 <button aria-label="Add Bulletin Box to selected story" disabled={!binding} onClick={addBulletin}>Bulletin Box +</button>
 </SandboxArticleToolbar>
 {notice?<div role="status" style={{position:"fixed",bottom:20,left:220,maxWidth:650,padding:10,background:"#fff5d8",border:"1px solid #bb9",zIndex:11000}}>{notice}<button onClick={()=>setNotice("")}>Close</button></div>:null}
 </>;
}
