import {measureParagraph} from "@/engines/TypographyEngine/TypographyEngine";
import type {ArticleTextStyle,ArticleLayoutTextLine,ArticleLayoutTextBlock,ArticleBoxModel} from "@/types/editor";
import type {SemanticRegion} from "./regions";
import {regionContent} from "./regionContent";
import {regionLinePositions} from "./regionInk";

/** Native summary points need a hanging indent on every wrapped line. The
 * same measurement drives the editable child and its preview/PDF text. */
export function inlineBulletMetrics(region:SemanticRegion,copy:string,dot:NonNullable<ArticleLayoutTextLine["segments"]>[number]) {
 const s=region.style,area=regionContent(region),indent=Math.max(dot.width*s.fontSize/dot.style.fontSize,s.fontSize*.45)+s.fontSize*.3;
 const style:ArticleTextStyle={fontFamily:s.fontFamily,fontSize:s.fontSize,fontStyle:`${s.italic?"italic ":""}${s.bold?(s.fontWeight??700):400}`,lineHeight:s.lineSpacing,align:s.alignment,letterSpacing:s.letterSpacing,wordSpacing:s.wordSpacing==="auto"?0:s.wordSpacing,fill:s.textColor,wrap:"word"};
 const measured=measureParagraph({text:copy,...style,width:Math.max(1,area.width-indent)/(s.textWidth/100),maxLines:1000});
 return {indent,height:regionLinePositions(measured.wrappedLines,style).height+region.height-area.height};
}

/** Header reflow must not translate a below-photo summary back into the photo.
 * An authored overlay remains an overlay; only an introduced collision moves. */
export function recoverPhotoBulletStack(blocks:ArticleLayoutTextBlock[],photo:ArticleBoxModel,authoredPhoto:ArticleBoxModel,authoredFirstY:number,captionBottom=0,attached=false){
 if(!blocks.length||authoredFirstY<authoredPhoto.y+authoredPhoto.height-.5||!blocks.some(b=>b.x<photo.x+photo.width&&b.x+b.width>photo.x&&(attached||b.y<photo.y+photo.height&&b.y+b.height>photo.y)))return;
 let y=Math.max(photo.y+photo.height,captionBottom)+3;
 const moved=blocks.map(b=>{
  const dy=y-b.y,line=(l:ArticleLayoutTextLine)=>({...l,y:l.y+dy,...(l.segments?{segments:l.segments.map(s=>({...s,y:s.y+dy}))}:{})});
  const next={...b,y,lineBoxes:b.lineBoxes.map(line),...(b.layoutBounds?{layoutBounds:{...b.layoutBounds,y:b.layoutBounds.y+dy}}:{})};y+=b.height+3;return next;
 });
 return {blocks:moved,bylineY:y};
}
