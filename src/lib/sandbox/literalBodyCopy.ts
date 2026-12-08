import type {ArticleLayoutBodyRegion} from "@/types/editor";

/** Ordinary news composition adds a finishing full stop. A manually typed
 * text box prints exactly its author's copy. Remove only a proven synthetic
 * final mark after the ENTIRE original source has fitted; never trim words. */
export function retainLiteralBodyEnding(body:ArticleLayoutBodyRegion,source:string){
 const normal=(s:string)=>s.replace(/\s+/gu," ").trim(),lines=body.columns.flatMap(c=>c.lines),printed=normal(lines.map(l=>l.text).join(" ")),copy=normal(source);
 if(!copy||printed===copy||normal(printed.replace(/\s*[.।॥]\s*$/u,""))!==copy)return;
 const last=lines.filter(l=>l.text.trim()).at(-1);if(!last)return;
 last.text=last.text.replace(/\s*[.।॥]\s*$/u,"");
 if(last.segments){let pending=true;last.segments=last.segments.map(s=>({...s}));for(let i=last.segments.length-1;i>=0&&pending;i--){const s=last.segments[i];if(!s.text.trim())continue;if(/[.।॥]\s*$/u.test(s.text)){s.text=s.text.replace(/\s*[.।॥]\s*$/u,"");pending=false;}}last.segments=last.segments.filter(s=>s.text.trim());}
 for(const c of body.columns)c.lines=c.lines.filter(l=>l.text.trim());
 body.wrappedLines=body.columns.flatMap(c=>c.lines).map(l=>l.text);body.lineCount=body.wrappedLines.length;body.text=source;
}
