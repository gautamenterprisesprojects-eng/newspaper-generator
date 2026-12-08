"use client";
import { useState } from "react";
import { colorHeadlineWords, sandboxByline } from "@/lib/sandbox/appearance";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { storyContent } from "@/lib/sandbox/newsLibrary";
import type { StoryBinding } from "@/lib/sandbox/pageState";
import type { SandboxArticle } from "@/lib/sandbox/types";
import styles from "./sandbox.module.css";

export default function SandboxArticleAppearance({article,storedArticle=article,binding,disabled,onArticleChange,onBindingChange}:{article:SandboxArticle;storedArticle?:SandboxArticle;binding?:StoryBinding;disabled:boolean;onArticleChange:(patch:Partial<SandboxArticle>)=>void;onBindingChange:(binding:StoryBinding)=>void}) {
 const [selection,setSelection]=useState({text:"",start:0,end:0}),[wordColor,setWordColor]=useState("#b42318");
 const content=binding&&storyContent(binding.source,binding.language),headline=binding?.edits?.headline??content?.headline??"",subheadline=binding?.edits?.subheadline??content?.subheadline??"";
 const credit=binding?sandboxByline(binding):{author:"",location:"",agency:""};
 const change=(patch:NonNullable<SandboxArticle["appearance"]>)=>onArticleChange({appearance:patch});
 const formatting=binding?.headlineFormatting&&richTextToPlainText(binding.headlineFormatting)===headline?binding.headlineFormatting:headline;
 const selected=selection.text===headline&&selection.end>selection.start;
 const captureSelection=(field:HTMLTextAreaElement)=>setSelection({text:headline,start:field.selectionStart,end:field.selectionEnd});
 return <section><h3>Article appearance</h3>
  <label className={styles.field}>Article background<input aria-label="Article background" type="color" disabled={disabled} value={article.appearance?.backgroundColor??"#ffffff"} onChange={e=>change({backgroundColor:e.target.value})}/></label>
  <label className={styles.field}>Headline colour<input aria-label="Headline colour" type="color" disabled={disabled} value={article.appearance?.headlineColor??"#111111"} onChange={e=>change({headlineColor:e.target.value})}/></label>
  {([['Headline background','headlineBackgroundColor'],['Subheadline background','subheadlineBackgroundColor'],['Body background','bodyBackgroundColor']] as const).map(([label,key])=><label key={key} className={styles.field}>{label}<div className={styles.inline}><input aria-label={label} type="color" disabled={disabled} value={article.appearance?.[key]??"#ffffff"} onChange={e=>change({[key]:e.target.value})}/><button disabled={disabled||!article.appearance?.[key]} onClick={()=>change({[key]:undefined})} aria-label={`Clear ${label.toLowerCase()}`}>Clear</button></div></label>)}
  <h3>Font sizes</h3>
  {([['Headline size (pt)','headlineFontSize',6,100],['Subheadline size (pt)','subheadlineFontSize',4,40],['Body size (pt)','bodyFontSize',6,24]] as const).map(([label,key,min,max])=><label key={key} className={styles.field}>{label}<input aria-label={label} type="number" disabled={disabled} min={min} max={max} step="0.5" placeholder="Auto" value={article.typography[key]??""} onChange={e=>{const next=article.regions?{} as SandboxArticle["typography"]:{...storedArticle.typography};if(!e.target.value){if(article.regions)next[key]=undefined;else delete next[key];}else next[key]=Math.max(min,Math.min(max,Number(e.target.value)));onArticleChange({typography:next});}}/></label>)}
  {([['Byline size (pt)','bylineFontSize'],['Caption size (pt)','captionFontSize']] as const).map(([label,key])=><label key={key} className={styles.field}>{label}<input aria-label={label} type="number" disabled={disabled} min="6" max="24" step="0.5" placeholder="Auto" value={article.appearance?.[key]??""} onChange={e=>change({[key]:e.target.value?Math.max(6,Math.min(24,Number(e.target.value))):undefined})}/></label>)}
  <p className={styles.helper}>Sizes reflow the article automatically. The headline fills the text measure; long single-line subheadlines fit within it. Independent regions keep their positions; resolve any overlap warning before export.</p>
  <label className={styles.field}>Body alignment<select aria-label="Body alignment" disabled={disabled} value={article.appearance?.bodyAlignment??"justify"} onChange={e=>change({bodyAlignment:e.target.value as "justify"|"left"|"center"|"right"})}><option value="justify">Newspaper justified</option><option value="left">Left aligned</option><option value="center">Centered</option><option value="right">Right aligned</option></select></label>
  <p className={styles.helper}>Wider columns reduce gaps between words. Left alignment keeps natural word spacing.</p>
  {binding?<>
   <h3>Byline</h3>
   <p className={styles.helper}>Newspaper name <span style={{color:"#b42318"}}>●</span> Place name</p>
   <label className={styles.toggle}><input aria-label="Show byline" type="checkbox" disabled={disabled} checked={article.byline} onChange={e=>onArticleChange({byline:e.target.checked})}/>Show byline</label>
   {([['Newspaper name','newspaperName',credit.author],['Dateline / place','location',credit.location]] as const).map(([label,key,fallback])=><label key={`${binding.canonicalStoryId}:${key}:${binding.edits?.[key]??fallback}`} className={styles.field}>{label}<input aria-label={label} defaultValue={binding.edits?.[key]??fallback} disabled={disabled} onBlur={e=>{if(e.target.value===(binding.edits?.[key]??fallback))return;onBindingChange({...binding,edits:{...binding.edits,[key]:e.target.value}});}}/></label>)}
   <label className={styles.field}>Colour selected headline words<textarea aria-label="Headline words" readOnly value={headline} onSelect={e=>captureSelection(e.currentTarget)} onMouseUp={e=>captureSelection(e.currentTarget)} onKeyUp={e=>captureSelection(e.currentTarget)} onBlur={e=>captureSelection(e.currentTarget)}/></label>
   <p className={styles.helper}>{selected?`Selected: ${headline.slice(selection.start,selection.end)}`:"Select words in the headline above, choose a colour, then apply."}</p>
   <label className={styles.field}>Selected words colour<input aria-label="Selected words colour" type="color" disabled={disabled} value={wordColor} onChange={e=>setWordColor(e.target.value)}/></label>
   <button disabled={disabled||!selected} onClick={()=>onBindingChange({...binding,headlineFormatting:colorHeadlineWords(formatting,selection.start,selection.end,wordColor)})}>Apply word colour</button>
   <button disabled={disabled||!binding.headlineFormatting} onClick={()=>onBindingChange({...binding,headlineFormatting:undefined})}>Clear word colours</button>
   <label className={styles.field}>Subheadline text<textarea key={`${binding.canonicalStoryId}:${subheadline}`} aria-label="Subheadline text" defaultValue={subheadline} disabled={disabled} onBlur={e=>{if(e.target.value===subheadline)return;onBindingChange({...binding,edits:{...binding.edits,subheadline:e.target.value}});if(e.target.value.trim())onArticleChange({subheadline:true});}}/></label>
  </>:null}
 </section>;
}
