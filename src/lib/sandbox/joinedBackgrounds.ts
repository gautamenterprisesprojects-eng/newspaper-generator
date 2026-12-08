import type {ArticleBoxModel,ArticleLayout,ArticleLayoutTextBlock} from "@/types/editor";

export type StackBackground = {
 id:string; kind:"headline"|"subheadline"|"body"; bounds:ArticleBoxModel;
 painted:boolean;
};

/** Extend paint only. Text frames, line positions, wrapping and saved geometry
 * remain independent. An uncoloured subheadline between two coloured sections
 * sits on the upper section's extended colour instead of a paper-white strip. */
export function joinedStackBackgrounds(stack:StackBackground[]){
 const extensions=new Map<string,number>();
 const painted=stack.filter(s=>s.painted).sort((a,b)=>a.bounds.y-b.bounds.y);
 for(let i=0;i+1<painted.length;i++){
  const upper=painted[i],lower=painted[i+1],bottom=upper.bounds.y+upper.bounds.height;
  if(upper.kind==="body"||lower.bounds.y<=bottom+.000001)continue;
  const sharedWidth=Math.min(upper.bounds.x+upper.bounds.width,lower.bounds.x+lower.bounds.width)-Math.max(upper.bounds.x,lower.bounds.x);
  if(sharedWidth<=0)continue;
  extensions.set(upper.id,lower.bounds.y);
 }
 return {extensions};
}

/** Native frame layout uses a separate text rectangle. Extending the top-aligned
 * background frame therefore adds no padding and moves no glyphs. */
export function extendTextBackground(block:ArticleLayoutTextBlock,bottom:number){
 const bounds=block.sandboxBackground?.bounds??block.frameBounds??block.containerBounds;
 if(block.sandboxBackground&&bottom>block.sandboxBackground.bounds.y+block.sandboxBackground.bounds.height)return {...block,sandboxBackground:{...block.sandboxBackground,bounds:{...block.sandboxBackground.bounds,height:bottom-block.sandboxBackground.bounds.y}}};
 if(!bounds||!block.containerStyle||bottom<=bounds.y+bounds.height)return block;
 const expanded={...bounds,height:bottom-bounds.y};
 // ArticleBox clips its painter to block.height. Grow that display window too;
 // layoutBounds and lineBoxes keep the authored text geometry unchanged.
 return {...block,height:Math.max(block.height,bottom-block.y),containerBounds:expanded,...(block.frameBounds?{frameBounds:expanded}:{})};
}

/** Share the same seam treatment for imported paint-only edits and composed
 * articles. Only background rectangles grow; saved frames and glyphs do not. */
export function joinArticleBackgrounds(layout:ArticleLayout):ArticleLayout {
 const stack:StackBackground[]=(["headline","subheadline"] as const).map(kind=>{
  const b=layout[kind],paint=b.sandboxBackground;
  return {id:kind,kind,bounds:paint?.bounds??b.frameBounds??b.containerBounds??b,painted:!!paint&&paint.fill!=="transparent"&&paint.opacity>0||!!b.containerStyle&&b.containerStyle.containerBackgroundColor!=="transparent"&&(b.containerStyle.containerOpacity??1)>0};
 });
 stack.push({id:"body",kind:"body",bounds:layout.body,painted:!!layout.body.fill&&(layout.body.fillOpacity??1)>0});
 const extensions=joinedStackBackgrounds(stack).extensions,result={...layout};
 for(const kind of ["headline","subheadline"] as const){const bottom=extensions.get(kind);if(bottom!==undefined)result[kind]=extendTextBackground(layout[kind],bottom);}
 return result;
}
