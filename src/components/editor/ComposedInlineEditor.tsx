"use client";
import styles from "./composedInline.module.css";
import {releaseInlineWorker} from "@/lib/editor/inlineWorker";
import {useLayoutEffect,useRef} from "react";
import type {ArticleLayoutTextLine,ArticleTextStyle} from "@/types/editor";
import {graphemeBoundaries,selectTextOffsets,snapGrapheme,textOffset} from "@/lib/sandbox/inlineText";
import {composedTextRuns,type ComposedRun} from "@/lib/editor/composedText";

export type InlinePart={id:string;start:number;end:number;lines:ArticleLayoutTextLine[];x:number;y:number;width:number;height:number;body?:boolean;dx?:number;dy?:number};
export type InlineTextAction={text?:string;delete?:"backward"|"forward"};
export type InlineEditorProps={initialAction?:InlineTextAction;text:string;parts:InlinePart[];zoom:number;origin:{x:number;y:number};click:{x:number;y:number;pointerId?:number};onCommit:(text:string)=>void;onExit:()=>void;onRange?:(range:{start:number;end:number}|null)=>void;literalCopy?:boolean;paperColor?:string;language?:string;textStyle?:ArticleTextStyle;beginPreview?:()=>void;reflow?:(text:string,isCurrent:()=>boolean)=>InlinePart[]|Promise<InlinePart[]>;endPreview?:(committed:boolean)=>void;onHorizontalScale?:(step:number,start:number,end:number,copy:string)=>void};
type Selection={start:number;end:number};
type Snapshot={text:string;selection:Selection};

/** DOM owns source selection/IME at native line positions; the existing canvas
 * paints newspaper ink. No browser wrapping, opaque box or per-key page state. */
export default function ComposedInlineEditor(props:InlineEditorProps){
 const root=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;
 const initialGeometry=useRef({zoom:props.zoom,origin:{...props.origin}}).current;
 useLayoutEffect(()=>{
  const el=root.current!;let value=props.text,parts=props.parts,runs:ComposedRun[]=[],done=false,composing=false,pendingFinish=false,frame=0,revision=0,drag:number|null=null,anchor=0,preferredRight:number|null=null;
  const history:Snapshot[]=[],redo:Snapshot[]=[],waiting:(()=>void)[]=[];
  const selection=():Selection=>{const s=window.getSelection();return s?.anchorNode&&s.focusNode&&el.contains(s.anchorNode)&&el.contains(s.focusNode)?{start:textOffset(el,s.anchorNode,s.anchorOffset),end:textOffset(el,s.focusNode,s.focusOffset)}:{start:value.length,end:value.length};};
  const report=()=>latest.current.onRange?.(selection());
  const remember=()=>{const state={text:value,selection:selection()};if(history.at(-1)?.text!==value){history.push(state);if(history.length>100)history.shift();redo.length=0;}else if(history.length)history[history.length-1].selection=state.selection;};
  const gap=(copy:string)=>{const span=document.createElement("span");span.textContent=copy;Object.assign(span.style,{position:"absolute",fontSize:"0",lineHeight:"0",width:"0",height:"0",overflow:"hidden",whiteSpace:"pre"});return span;};
  const render=(keep?:Selection)=>{
   runs=parts.flatMap(p=>composedTextRuns(value.slice(p.start,p.end),p.lines,p.body).map(r=>({...r,row:`${p.id}:${r.row??0}`,start:r.start+p.start,end:r.end+p.start,x:r.x+(p.dx??0),y:r.y+(p.dy??0),right:r.right===undefined?undefined:r.right+(p.dx??0)})));
   if(!runs.length){const p=parts[0],s=props.textStyle??p?.lines[0]?.style;if(p&&s)runs=[{start:0,end:value.length,x:p.x,y:p.y,width:p.width,height:Math.max(s.fontSize,p.height),scaleX:1,style:s}];}
   const fragment=document.createDocumentFragment();let from=0;
   for(const [runIndex,run] of runs.entries()){if(run.start<from)continue;if(run.start>from){const between=value.slice(from,run.start),previous=fragment.lastChild as HTMLElement|null;if(previous?.dataset?.copyStart!==undefined&&/^\s+$/u.test(between)){previous.textContent+=between;previous.dataset.copyEnd=String(run.start);}else fragment.append(gap(between));}const span=document.createElement("span"),s=run.style;
    span.dataset.copyStart=String(run.start);span.dataset.copyEnd=String(run.end);span.append(document.createTextNode(value.slice(run.start,run.end)));
    const following=runs[runIndex+1],right=following&&Math.abs(following.y-run.y)<.1&&following.x>run.x?following.x:(run.right??run.x+run.width);span.dataset.capacity=String(Math.max(1,right-run.x)*props.zoom);span.dataset.nativeScale=String(run.scaleX);
    Object.assign(span.style,{position:"absolute",left:`${(props.origin.x+run.x)*props.zoom}px`,top:`${(props.origin.y+run.y)*props.zoom}px`,fontFamily:s.fontFamily,fontSize:`${s.fontSize*props.zoom}px`,fontWeight:s.fontStyle?.match(/[1-9]00/)?.[0]??(/bold/.test(s.fontStyle??"")?"700":"400"),fontStyle:/italic/.test(s.fontStyle??"")?"italic":"normal",lineHeight:"1",letterSpacing:`${(s.letterSpacing??0)*props.zoom}px`,whiteSpace:"pre",transform:`scaleX(${run.scaleX})`,transformOrigin:"top left",color:"transparent",WebkitTextFillColor:"transparent","--ink-color":s.fill,textDecoration:s.textDecoration??"none",userSelect:"text",pointerEvents:"auto",cursor:"text"});
    span.style.setProperty("--ink-color",s.fill);
    fragment.append(span);from=run.end;
   }
   if(from<value.length)fragment.append(gap(value.slice(from)));if(!value.length)fragment.append(document.createTextNode(""));
   el.replaceChildren(fragment);if(keep)selectTextOffsets(el,Math.min(value.length,keep.start),Math.min(value.length,keep.end));
  };
  const hit=(x:number,y:number)=>{
   const box=el.getBoundingClientRect();if(!runs.length)return 0;
   const distance=(run:ComposedRun)=>{const left=box.left+(props.origin.x+run.x)*latest.current.zoom,top=box.top+(props.origin.y+run.y)*latest.current.zoom,dy=Math.max(top-y,0,y-top-run.height*latest.current.zoom),dx=Math.max(left-x,0,x-left-run.width*latest.current.zoom);return dy*dy*100+dx*dx;};
   const run=runs.reduce((a,b)=>distance(a)<=distance(b)?a:b),span=el.querySelector<HTMLElement>(`[data-copy-start="${run.start}"]`);if(!span)return run.start;
   const walker=document.createTreeWalker(span,NodeFilter.SHOW_TEXT);let node:Node|null,best=run.start,d=Infinity;
   while((node=walker.nextNode()))for(const offset of graphemeBoundaries(node.textContent??"")){const range=document.createRange();range.setStart(node,offset);range.collapse(true);const delta=Math.abs(range.getBoundingClientRect().left-x);if(delta<d){d=delta;best=textOffset(el,node,offset);}}
   return snapGrapheme(value,best);
  };
  const paint=()=>{frame=0;if(done)return;const version=revision;Promise.resolve(latest.current.reflow?.(value,()=>!done&&version===revision)??parts).then(next=>{if(done||version!==revision)return;const saved=selection();parts=next;if(!composing){render(saved);delete el.dataset.ink;}}).catch(()=>{/* Compatibility fallback is handled by each native adapter. */});};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(paint);};
  const finish=(commit=true)=>{if(done)return;if(composing){pendingFinish=true;return;}done=true;cancelAnimationFrame(frame);const next=el.textContent??value;latest.current.endPreview?.(commit&&next!==props.text);if(commit&&next!==props.text)latest.current.onCommit(next);latest.current.onExit();waiting.splice(0).forEach(resolve=>resolve());};
  const showInk=()=>{revision++;el.dataset.ink="true";latest.current.beginPreview?.();};
  // Immediate ink stays inside its existing line until the native composer
  // returns. Only the mutated run is measured; no page geometry is recomputed.
  const pendingInk=()=>{const selected=window.getSelection();let node=selected?.focusNode;if(!node)return;let span=node.nodeType===Node.TEXT_NODE?node.parentElement:node as HTMLElement;
   if(span===el&&node.nodeType===Node.TEXT_NODE){const template=el.querySelector<HTMLElement>("[data-copy-start]");if(template){const wrapped=template.cloneNode(false) as HTMLElement;const saved=selection();node.parentNode!.replaceChild(wrapped,node);wrapped.append(node);span=wrapped;selectTextOffsets(el,saved.start,saved.end);}}
   if(!span?.dataset.copyStart)return;span.style.setProperty("white-space-collapse","preserve-spaces");const capacity=Number(span.dataset.capacity),scale=Number(span.dataset.nativeScale)||1,width=span.scrollWidth;if(width>0&&capacity>0)span.style.transform=`scaleX(${Math.min(scale,capacity/width)})`;
  };
  const replace=(copy:string,start?:number,end?:number)=>{preferredRight=null;showInk();const r=selection(),a=Math.min(start??r.start,end??r.end),b=Math.max(start??r.start,end??r.end),insert=copy.replace(/\r\n?/g,"\n");remember();value=value.slice(0,a)+insert+value.slice(b);selectTextOffsets(el,a,b);const selected=window.getSelection(),range=selected?.getRangeAt(0);if(range){range.deleteContents();const node=document.createTextNode(insert);range.insertNode(node);range.setStart(node,insert.length);range.collapse(true);selected!.removeAllRanges();selected!.addRange(range);}pendingInk();remember();schedule();};
  const before=(event:InputEvent)=>{if(composing||event.isComposing)return;
   if(event.inputType==="insertText"&&event.data!==null){event.preventDefault();replace(event.data);}
   else if(["insertParagraph","insertLineBreak"].includes(event.inputType)){event.preventDefault();replace("\n");}
   else if(event.inputType.startsWith("delete")){event.preventDefault();const r=selection();if(r.start!==r.end)replace("");else{const back=event.inputType.includes("Backward"),b=event.inputType.includes("Word")?[...new Intl.Segmenter(props.language??"hi",{granularity:"word"}).segment(value)].map(s=>s.index).concat(value.length):graphemeBoundaries(value);replace("",back?(b.filter(n=>n<r.end).at(-1)??0):r.end,back?r.end:(b.find(n=>n>r.end)??value.length));}}
  };
  const input=()=>{showInk();value=el.textContent??"";if(!composing){pendingInk();remember();}schedule();};
  const compositionStart=()=>{remember();composing=true;};
  const compositionEnd=()=>{composing=false;value=el.textContent??"";remember();schedule();if(pendingFinish)finish();};
  const key=(event:KeyboardEvent)=>{
   event.stopPropagation();if(composing||event.isComposing)return;if(!["ArrowUp","ArrowDown"].includes(event.key))preferredRight=null;const control=event.ctrlKey||event.metaKey,r=selection();
   if(event.key==="Escape"){event.preventDefault();finish(false);return;}if(event.key==="Enter"&&control){event.preventDefault();finish();return;}
   if(control&&event.key.toLowerCase()==="a"){event.preventDefault();selectTextOffsets(el,0,value.length);report();return;}
   if(control&&["z","y"].includes(event.key.toLowerCase())){event.preventDefault();const forward=event.key.toLowerCase()==="y"||event.shiftKey;const state=forward?redo.pop():history.length>1?(redo.push(history.pop()!),history.at(-1)):undefined;if(state){if(forward)history.push(state);showInk();value=state.text;render(state.selection);schedule();}return;}
   if(control&&["[","]"].includes(event.key)&&latest.current.onHorizontalScale){event.preventDefault();latest.current.onHorizontalScale(event.key==="["?-5:5,Math.min(r.start,r.end),Math.max(r.start,r.end),value);return;}
   if(!control&&!event.altKey&&["ArrowLeft","ArrowRight"].includes(event.key)){event.preventDefault();const b=graphemeBoundaries(value),left=event.key==="ArrowLeft",at=r.end,next=!event.shiftKey&&r.start!==r.end?(left?Math.min(r.start,r.end):Math.max(r.start,r.end)):left?(b.filter(n=>n<at).at(-1)??0):(b.find(n=>n>at)??value.length);selectTextOffsets(el,event.shiftKey?r.start:next,next);return;}
   if(!event.altKey&&["ArrowUp","ArrowDown","Home","End"].includes(event.key)){
    // Follow native composed rows, rather than treating each justified word as
    // a separate line. Keep a preferred column through short/obstructed rows.
    const s=window.getSelection();if(!s?.rangeCount||!s.focusNode)return;
    if(control&&["ArrowUp","ArrowDown"].includes(event.key)){preferredRight=null;return;}
    const caret=document.createRange();caret.setStart(s.focusNode,s.focusOffset);caret.collapse(true);const rect=caret.getBoundingClientRect();
    const node=s.focusNode.nodeType===Node.TEXT_NODE?s.focusNode.parentElement:s.focusNode as HTMLElement;let span=node?.closest<HTMLElement>("[data-copy-start]");
    if(span&&span.lastChild===s.focusNode&&s.focusOffset===(s.focusNode.textContent??"").length){const next=span.nextElementSibling as HTMLElement|null;if(next?.dataset.copyStart!==undefined&&textOffset(el,next,0)===r.end)span=next;}
    const current=runs.find(run=>span&&run.start===Number(span.dataset.copyStart))??runs.find(run=>run.start<=r.end&&run.end>=r.end);if(!current)return;
    const rows:ComposedRun[][]=[];for(const run of runs){const last=rows.at(-1);if(last&&last[0].row===run.row)last.push(run);else rows.push([run]);}
    const index=rows.findIndex(row=>row.includes(current)),row=rows[index];if(!row)return;
    event.preventDefault();let next=r.end;
    const offset=(run:ComposedRun,end=false)=>{const span=el.querySelector<HTMLElement>(`[data-copy-start="${run.start}"]`);return span?textOffset(el,span,0)+(end?(span.textContent??"").trimEnd().length:0):(end?run.end:run.start);};
    if(event.key==="Home"||event.key==="End")next=control?(event.key==="Home"?0:value.length):(event.key==="Home"?offset(row[0]):offset(row.at(-1)!,true));
    else{const target=rows[index+(event.key==="ArrowUp"?-1:1)];if(target){const box=el.getBoundingClientRect(),right=Math.max(...row.map(run=>run.right??run.x+run.width)),targetRight=Math.max(...target.map(run=>run.right??run.x+run.width));preferredRight??=right-((rect.left-box.left)/latest.current.zoom-props.origin.x);next=hit(box.left+(props.origin.x+targetRight-preferredRight)*latest.current.zoom,box.top+(props.origin.y+target[0].y)*latest.current.zoom+target[0].height*latest.current.zoom/2);}}
    selectTextOffsets(el,event.shiftKey?r.start:next,snapGrapheme(value,Math.min(value.length,next)));return;
   }
  };
  const paste=(event:ClipboardEvent)=>{event.preventDefault();replace(event.clipboardData?.getData("text/plain")??"");};
  const copy=(event:ClipboardEvent)=>{const r=selection();event.preventDefault();event.clipboardData?.setData("text/plain",value.slice(Math.min(r.start,r.end),Math.max(r.start,r.end)));if(event.type==="cut")replace("");};
  const down=(event:PointerEvent)=>{if(event.button!==0)return;preferredRight=null;event.preventDefault();event.stopPropagation();const at=hit(event.clientX,event.clientY),r=selection();anchor=event.shiftKey?r.start:at;drag=event.pointerId;selectTextOffsets(el,anchor,at);};
  const move=(event:PointerEvent)=>{if(drag!==event.pointerId||!event.buttons)return;event.preventDefault();selectTextOffsets(el,anchor,hit(event.clientX,event.clientY));};
  const up=()=>{drag=null;report();};
  const blur=(event:FocusEvent)=>{
   // The quick-formatting panel is part of this editing interaction. Its inputs
   // may take focus while the source transaction and text range stay active.
   if((event.relatedTarget as HTMLElement|null)?.closest?.("[data-quick-formatting]"))return;
   finish();
  };
  const flush=()=>{if(!composing&&frame){cancelAnimationFrame(frame);paint();}};
  const finishRequested=(event:Event)=>{const resolve=(event as CustomEvent<()=>void>).detail;if(done){resolve();return;}waiting.push(resolve);finish();};
  const handlers={"pagemint-finish-inline":finishRequested,beforeinput:before,input,compositionstart:compositionStart,compositionend:compositionEnd,keydown:key,keyup:report,paste,copy,cut:copy,pointerdown:down,blur};
  for(const [type,handler] of Object.entries(handlers))el.addEventListener(type,handler as EventListener);
  window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);window.addEventListener("pagemint-flush-inline",flush);
  render();el.focus({preventScroll:true});const at=props.click.x<0?value.length:hit(props.click.x,props.click.y);selectTextOffsets(el,at);anchor=at;drag=props.click.pointerId??null;remember();
  if(props.initialAction?.text!==undefined)replace(props.initialAction.text);else if(props.initialAction?.delete){const b=graphemeBoundaries(value);replace("",props.initialAction.delete==="backward"?(b.filter(n=>n<at).at(-1)??0):at,props.initialAction.delete==="forward"?(b.find(n=>n>at)??value.length):at);}
  return()=>{releaseInlineWorker();cancelAnimationFrame(frame);for(const [type,handler] of Object.entries(handlers))el.removeEventListener(type,handler as EventListener);window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("pagemint-flush-inline",flush);if(!done){done=true;latest.current.endPreview?.(value!==props.text);if(value!==props.text)latest.current.onCommit(value);}waiting.splice(0).forEach(resolve=>resolve());};
 },[]);
 return <div ref={root} className={styles.surface} data-editor-only="true" data-composed-inline="true" lang={props.language==="hindi"?"hi":props.language==="english"?"en":props.language} role="textbox" aria-label="Inline newspaper text" aria-multiline="true" contentEditable suppressContentEditableWarning spellCheck={false} style={{position:"absolute",inset:0,width:`${100*initialGeometry.zoom/props.zoom}%`,height:`${100*initialGeometry.zoom/props.zoom}%`,transformOrigin:"top left",transform:`translate(${(props.origin.x-initialGeometry.origin.x)*props.zoom}px,${(props.origin.y-initialGeometry.origin.y)*props.zoom}px) scale(${props.zoom/initialGeometry.zoom})`,zIndex:8,pointerEvents:"none",outline:0,background:"transparent",overflow:"visible",caretColor:"#b42318",color:"transparent",whiteSpace:"pre"}}/>;
}
