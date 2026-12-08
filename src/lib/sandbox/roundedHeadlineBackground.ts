import type {ArticleBoxModel,ArticleCompositionSettings,ArticleLayout} from "@/types/editor";

export type HeadlineBackgroundPaint={
 bounds:ArticleBoxModel;
 clip:ArticleBoxModel&{radius:number};
 fill?:string;opacity?:number;radius?:number;
};

/** Paint-only repair for coloured headlines in rounded Sandbox articles.
 * Authored text frames, glyphs, wrapping, body geometry and saved data stay exact.
 * Only the normal outer inset is covered; a deliberately detached heading or
 * another element above it keeps its authored spacing. */
export function roundedHeadlineBackground(article:ArticleBoxModel&{compositionSettings?:ArticleCompositionSettings},layout:ArticleLayout):HeadlineBackgroundPaint|undefined{
 const sandbox=article.compositionSettings?.sandbox,style=layout.headline.containerStyle;
 const paint=layout.headline.sandboxBackground;
 const frame=paint?.bounds??layout.headline.frameBounds??layout.headline.containerBounds;
 const radius=layout.containerStyles?.article?.containerBorderRadius??0;
 // An edited Wizard import keeps its native StoryFrame settings. Its derived
 // semantic outlines identify the Sandbox adaptation without changing that frame.
 if((!sandbox&&layout.semanticOutlines===undefined)||!frame||(!paint&&!style)||!(paint?.fill??style?.containerBackgroundColor)||["none","transparent"].includes(paint?.fill??style?.containerBackgroundColor??"")||(paint?.opacity??style?.containerOpacity??1)<=0)return;
 if(![article.width,article.height,frame.x,frame.y,frame.width,frame.height,radius].every(Number.isFinite)||article.width<=0||article.height<=0||frame.width<=0||frame.height<=0)return;
 const inset=Math.min(Math.max(0,layout.containerStyles?.article?.containerBorderWidth??0)/2,article.width/2,article.height/2);
 const clip={x:inset,y:inset,width:article.width-inset*2,height:article.height-inset*2,radius:Math.max(0,radius-inset)};
 if(clip.width<=0||clip.height<=0)return;
 // Imported Wizard frames can retain their native 8 pt optical inset even
 // when the Sandbox article's numeric padding is zero.
 const bounds={...frame},padding=Math.max(8,sandbox?.padding??0);
 const above=[layout.kicker?.textBlock,layout.strap?.textBlock,layout.subheadline,layout.byline,layout.image,layout.body].some(box=>box&&box.height>0&&box.y<frame.y-.01&&box.y+box.height>0&&box.x<frame.x+frame.width&&box.x+box.width>frame.x);
 if(!above&&frame.y>=0&&frame.y<=padding+.1&&frame.x<=padding+.1&&frame.x+frame.width>=article.width-padding-.1){
  bounds.x=0;bounds.width=article.width;bounds.y=0;bounds.height=frame.y+frame.height;
 }
 return {bounds,clip,fill:paint?.fill??style?.containerBackgroundColor,opacity:paint?.opacity??style?.containerOpacity,radius:paint?.radius??style?.containerBorderRadius};
}
