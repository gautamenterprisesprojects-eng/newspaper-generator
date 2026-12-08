import {linkHeadlineBody,type ArticleRegions,type SemanticRegion} from "./regions";
import type {SandboxArticle} from "./types";

export const NEWSPAPER_TINT_PADDING=2.5;
export const captionTints=[
 {id:"grey",label:"Grey",background:"#f3f4f2",text:"#555c56"},
 {id:"blue",label:"Blue",background:"#edf3f8",text:"#52677d"},
 {id:"green",label:"Green",background:"#edf4ee",text:"#4d6653"},
 {id:"peach",label:"Peach",background:"#fff1e5",text:"#80614c"},
 {id:"lilac",label:"Lilac",background:"#f3eef8",text:"#715b80"},
] as const;
export function withCaptionTint(region:SemanticRegion,id:string):SemanticRegion {
 const tint=captionTints.find(t=>t.id===id);if(!tint)return region;
 return {...region,padding:Math.max(NEWSPAPER_TINT_PADDING,region.padding),style:{...region.style,backgroundColor:tint.background,backgroundOpacity:100,textColor:tint.text,textOpacity:100}};
}
/** Sandbox-only defaults. Existing native engines and canonical story data are
 * unchanged. A resolved model carries its version so later explicit formatting
 * stays editable rather than being reset on every composition. */
export function newspaperRegions(input:ArticleRegions,article:SandboxArticle):ArticleRegions {
 let model=structuredClone(input);const r=model.regions;
 if(model.newspaperStyleVersion!==1){
  if(r.byline){if(!model.bylineExplicit)r.byline.style={...r.byline.style,bold:true,fontWeight:700};if(r.byline.heightMode==="AUTO")r.byline.maxLines=1;}
  if(r.caption){
   const inherited=!model.defaults?.caption||r.caption.style.backgroundColor===model.defaults.caption.style.backgroundColor;
   if(inherited)r.caption=withCaptionTint(r.caption,"grey");
   r.caption.style.fontSize=Math.max(8,r.caption.style.fontSize);
  }
  if(r.subheadline){r.subheadline.style={...r.subheadline.style,bold:true,fontWeight:700};r.subheadline.maxLines=1;r.subheadline.preferredLines=1;}
  if(model.defaults?.byline&&!model.bylineExplicit)model.defaults.byline={...model.defaults.byline,style:{...model.defaults.byline.style,bold:true,fontWeight:700}};
  if(model.defaults?.caption)model.defaults.caption=withCaptionTint({...model.defaults.caption,style:{...model.defaults.caption.style,fontSize:Math.max(8,model.defaults.caption.style.fontSize)}},"grey");
  model.newspaperStyleVersion=1;
 }
 const head=r.headline,sub=r.subheadline;
 if(!model.semanticIndependent&&head?.visible&&sub?.visible){
  sub.x=head.x;sub.width=head.width;
  sub.style={...sub.style,fontFamily:head.style.fontFamily,fontSize:Math.min(sub.style.fontSize,Math.max(6,head.style.fontSize*.7))};
  // The secondary heading belongs directly below its headline, independently
  // of a native first-column byline or photo package.
  sub.y=head.y+head.height+2;sub.yMode="AUTO";
  if(model.defaults?.subheadline&&model.defaults.headline)model.defaults.subheadline={...model.defaults.subheadline,y:model.defaults.headline.y+model.defaults.headline.height+2};
 }
 // Colour changes are paint-only. Preserve every authored content inset and frame.
 void article;
 if(r.body?.yMode==="AUTO"&&model.defaults?.body){
  const upper=Math.max(0,...[model.defaults.headline,model.defaults.subheadline].filter((v):v is SemanticRegion=>!!v&&v.visible).map(v=>v.y+v.height));
  // The native body pass supplies its own optical inset. Do not inherit a
  // second header/byline allowance into every column of the semantic body.
  model.defaults.body={...model.defaults.body,y:upper+1.5};
 }
 model=linkHeadlineBody(model);
 const body=model.regions.body,byline=model.regions.byline;
 if(body&&byline?.yMode==="AUTO")model.regions.byline={...byline,y:body.y+body.padding};
 return model;
}
