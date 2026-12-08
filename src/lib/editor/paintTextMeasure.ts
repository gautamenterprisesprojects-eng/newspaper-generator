import {textMeasurementRevision} from "@/engines/TypographyEngine/TextMeasure";
let revision=-1;
const widths=new Map<string,number>();
/** Native canvas redraws remeasure the same body words in every article. Cache
 * exact native widths, including all canvas font/spacing properties. */
export function measurePaintText(context:CanvasRenderingContext2D,text:string){
 if(revision!==textMeasurementRevision()){widths.clear();revision=textMeasurementRevision();}
 const key=JSON.stringify([context.font,context.letterSpacing,context.wordSpacing,context.fontKerning,context.fontStretch,context.fontVariantCaps,context.textRendering,context.direction,(context as CanvasRenderingContext2D&{lang?:string}).lang,text]);
 let width=widths.get(key);if(width===undefined){width=context.measureText(text).width;if(widths.size>=20000)widths.clear();widths.set(key,width);}
 return width;
}
