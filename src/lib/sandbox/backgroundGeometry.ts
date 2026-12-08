import type {ArticleBoxModel,ArticleLayout,ArticleLayoutTextBlock} from "@/types/editor";

export type SandboxBackgroundPaint=NonNullable<ArticleLayoutTextBlock["sandboxBackground"]>;
/** Clip paint alone to the containing article. Glyphs, captions and images are
 * deliberately outside this clip. Canvas and PDF consume the same geometry. */
export function sandboxBackgroundClip(frame:ArticleBoxModel,layout:ArticleLayout){
 const style=layout.containerStyles?.article,border=Math.max(0,style?.containerBorderWidth??0)/2;
 const inset=Math.min(border,frame.width/2,frame.height/2);
 return {x:inset,y:inset,width:Math.max(0,frame.width-2*inset),height:Math.max(0,frame.height-2*inset),radius:Math.max(0,(style?.containerBorderRadius??0)-inset)};
}
export function resolveSandboxBackgrounds(frame:ArticleBoxModel,layout:ArticleLayout,clipOverride?:ArticleBoxModel&{radius:number}):ArticleLayout {
 const clip=clipOverride??sandboxBackgroundClip(frame,layout),withClip=(b:ArticleLayoutTextBlock)=>b.sandboxBackground?{...b,sandboxBackground:{...b.sandboxBackground,clip}}:b;
 const result={...layout,headline:withClip(layout.headline),subheadline:withClip(layout.subheadline),byline:withClip(layout.byline)};
 for(const key of ["kicker","strap"] as const){const label=layout[key];if(label)result[key]={...label,textBlock:withClip(label.textBlock)};}
 if(layout.caption)result.caption={...layout.caption,textBlock:withClip(layout.caption.textBlock),creditBlock:layout.caption.creditBlock?withClip(layout.caption.creditBlock):null,sourceBlock:layout.caption.sourceBlock?withClip(layout.caption.sourceBlock):null};
 result.inlineSubheadline=layout.inlineSubheadline?.map(withClip);
 if(layout.body.fill){const b=layout.body;result.sandboxBodyBackground={bounds:{x:b.x,y:b.y,width:b.width,height:b.height},fill:layout.body.fill,opacity:b.fillOpacity??1,radius:layout.sandboxBodyBackground?.radius??0,clip};}
 else result.sandboxBodyBackground=undefined;
 return result;
}
