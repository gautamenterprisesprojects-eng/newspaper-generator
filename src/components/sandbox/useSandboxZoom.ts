"use client";
import {useCallback,useEffect,useLayoutEffect,useRef} from "react";
import {anchoredSandboxScroll,clampSandboxZoom,wheelSandboxZoom} from "@/lib/sandbox/viewportZoom";
export function useSandboxZoom(zoom:number,setZoom:(zoom:number)=>void,viewport:React.RefObject<HTMLElement|null>,paper:React.RefObject<HTMLDivElement|null>){
 const current=useRef(zoom),anchor=useRef<{x:number;y:number;clientX:number;clientY:number}|null>(null),frame=useRef(0);
 current.current=zoom;
 const change=useCallback((value:number,point?:{x:number;y:number})=>{
  const v=viewport.current,p=paper.current;if(!v||!p)return;const next=clampSandboxZoom(value);if(Math.abs(next-current.current)<.00001)return;
  const bounds=v.getBoundingClientRect(),rect=p.getBoundingClientRect(),clientX=point?.x??bounds.left+v.clientWidth/2,clientY=point?.y??bounds.top+v.clientHeight/2;
  anchor.current={x:(clientX-rect.left)/current.current,y:(clientY-rect.top)/current.current,clientX,clientY};setZoom(next);
 },[viewport,paper,setZoom]);
 useLayoutEffect(()=>{const a=anchor.current,v=viewport.current,p=paper.current;if(a&&v&&p){const rect=p.getBoundingClientRect();v.scrollLeft+=anchoredSandboxScroll(rect.left,a.x,zoom,a.clientX);v.scrollTop+=anchoredSandboxScroll(rect.top,a.y,zoom,a.clientY);anchor.current=null;}},[zoom,viewport,paper]);
 useEffect(()=>{
  const v=viewport.current,root=v?.closest('#pagemint-sandbox');if(!v||!root)return;let delta=0,point={x:0,y:0},pinch=false;
  const belongs=(target:EventTarget|null)=>target instanceof Element&&(root.contains(target)||Boolean(target.closest('[data-sandbox-toolbar]')));
  const wheel=(event:Event)=>{const e=event as WheelEvent,target=e.target as Element,inside=v.contains(target);if(!belongs(target)||(!inside&&!e.ctrlKey&&!e.metaKey))return;if(inside&&e.shiftKey&&!e.ctrlKey&&!e.metaKey)return;if(!inside&&target.closest('input,textarea,select,[contenteditable=true]')&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();e.stopPropagation();delta+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?v.clientHeight:1);pinch=e.ctrlKey||e.metaKey;const r=v.getBoundingClientRect();point=inside?{x:e.clientX,y:e.clientY}:{x:r.left+v.clientWidth/2,y:r.top+v.clientHeight/2};if(frame.current)return;frame.current=requestAnimationFrame(()=>{frame.current=0;change(wheelSandboxZoom(current.current,delta,pinch),point);delta=0;});};
  const key=(event:Event)=>{const e=event as KeyboardEvent;if(!belongs(e.target as Element)||!(e.ctrlKey||e.metaKey)||e.altKey||!['+','=','-','0'].includes(e.key))return;e.preventDefault();e.stopPropagation();change(e.key==='0'?1:current.current*(e.key==='-'?1/1.15:1.15));};
  window.addEventListener('wheel',wheel,{passive:false,capture:true});window.addEventListener('keydown',key,true);return()=>{window.removeEventListener('wheel',wheel,true);window.removeEventListener('keydown',key,true);cancelAnimationFrame(frame.current);};
 },[change,viewport]);
 return change;
}
