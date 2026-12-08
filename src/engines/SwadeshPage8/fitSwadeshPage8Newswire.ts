import type { StoryFrame } from "@/types/editor";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
/** Fit source sentence endings using the closest size, without changing article
 * text or any measured frame. Manual/reference typography remains untouched. */
export function fitSwadeshPage8Newswire(story:StoryFrame,manualPinned?:boolean):StoryFrame{
  if(manualPinned||richTextToPlainText(story.articleData.body).split(/\s+/u).length<600)return story;
  const fill=(frame:StoryFrame)=>composeArticleBox(frame,frame.articleData,frame.compositionSettings).metrics.bodyFillPercent;
  const initial=fill(story);if(initial>=90)return story;
  let best=story,bestFill=initial;
  for(let step=1;step<=8;step++)for(const direction of[-1,1]){
    const candidate={...story,bodyFontSize:story.bodyFontSize+direction*step/10};
    const candidateFill=fill(candidate);if(candidateFill>bestFill){best=candidate;bestFill=candidateFill;}
    if(candidateFill>=90)return candidate;
  }
  return best;
}
