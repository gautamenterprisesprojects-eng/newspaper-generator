"use client";
import {useEffect,useState} from 'react';
export default function SandboxBulletinCopyEditor({text,apply,cancel,generating=false,generate}:{text:string;apply:(points:string[])=>void;cancel:()=>void;generating?:boolean;generate?:()=>void}){
 const [value,setValue]=useState(text),points=value.split(/\r?\n/u).map(t=>t.trim()).filter(Boolean),valid=points.length<=4&&points.every(t=>t.length<=2000);
 useEffect(()=>setValue(text),[text]);
 return <div style={{padding:8,background:'#fff',border:'1px solid #a7bebd'}}>
  <label style={{display:'block'}}>Bulletin points — one point per line<textarea aria-label="Bulletin points" autoFocus rows={5} value={value} disabled={generating} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{e.stopPropagation();if(e.nativeEvent.isComposing)return;if(e.key==='Escape'){e.preventDefault();cancel();}if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&valid&&!generating){e.preventDefault();apply(points);}}} style={{display:'block',width:'100%',minWidth:280,maxWidth:'100%',font:'14px sans-serif'}}/></label>
  {!valid?<div role="status">Use up to 4 points, with at most 2,000 characters per point.</div>:null}
  {generate?<button aria-label="Auto-generate bulletin points" disabled={generating} onClick={generate}>{generating?"Generating bulletins…":"Auto-generate Bulletins"}</button>:null}
  <button disabled={!valid||generating} onClick={()=>apply(points)}>Apply bulletin points</button><button onClick={cancel}>Cancel bulletin editing</button>
 </div>;
}
