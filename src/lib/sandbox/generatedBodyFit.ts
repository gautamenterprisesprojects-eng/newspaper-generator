import type {ArticleLayout} from "@/types/editor";
import type {RuntimeSlot} from "./types";
import type {StoryBinding} from "./pageState";
import type {SemanticRegion} from "./regions";

const letters=(text:string)=>text.replace(/[^\p{L}\p{M}\p{N}]/gu,"").length;
const visibleLetters=(layout:ArticleLayout)=>layout.body.columns.reduce((sum,column)=>sum+column.lines.reduce((n,line)=>n+letters(line.text),0),0);
/** A larger imported frame can exhaust its captured copy before reaching the
 * final column. Fit only that resize, retaining the complete visible copy and
 * the native compositor's photo exclusions. Ordinary font edits remain exact. */
export function fitGeneratedBody(slot:RuntimeSlot,binding:StoryBinding,region:SemanticRegion,text:string,initial:ArticleLayout,compose:(fontSize:number)=>ArticleLayout):ArticleLayout {
 const snapshot=binding.generatedSnapshot,prior=snapshot?.baselineSlot.article.regions?.regions.body;
 const size=region.style.fontSize,fill=(layout:ArticleLayout)=>layout.metrics.bodyFillPercent??100;
 if(!snapshot||!prior||slot.article.newsLink?.role==="NEWS_LINK_GROUP"||Math.abs(size-prior.style.fontSize)>.01||
   Math.abs(slot.width-snapshot.baselineSlot.width)<.01&&Math.abs(slot.height-snapshot.baselineSlot.height)<.01||
   !text.trim()||fill(initial)>=94||initial.body.overflow)return initial;
 const count=visibleLetters(initial),source=letters(text);
 // A full frame with additional unpublished source is already sentence fitted.
 // Only copy exhaustion is eligible; never enlarge type by dropping sentences.
 if(source<40||count<source*.995)return initial;
 const heading=slot.article.regions?.regions.headline;
 const max=Math.min(24,size*2.5,heading?.visible?Math.max(size,heading.style.fontSize*.85):24),minimumCount=count;
 let low=size,high=max,best=initial,bestFill=fill(initial);
 for(let pass=0;pass<8&&high-low>.015;pass++){
  const font=pass===0?Math.min(high,Math.max(low+.05,size*Math.sqrt(98/Math.max(1,bestFill)))):(low+high)/2;
  const candidate=compose(font),candidateFill=fill(candidate),complete=!candidate.body.overflow&&visibleLetters(candidate)>=minimumCount;
  if(complete){
   if(candidateFill>bestFill+.01){best=candidate;bestFill=candidateFill;}
   if(candidateFill>=97)break;
   low=font;
  }else high=font;
 }
 return best;
}
