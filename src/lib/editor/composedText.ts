import {measurePaintText} from "./paintTextMeasure";
import type {ArticleLayout,ArticleLayoutTextLine,ArticleTextStyle,EditorObjectType} from "@/types/editor";
import {getReferenceObjectBlock,isReferenceTextObject} from "@/engines/ReferenceEditing/ReferenceEditingModel";
import {createCanvasFontString} from "@/engines/TypographyEngine/TextMeasure";
import {locateVisibleCopy} from "@/lib/sandbox/inlineText";

export type ComposedRun={start:number;end:number;x:number;y:number;width:number;height:number;scaleX:number;style:ArticleTextStyle;right?:number;row?:string};
export function articleTextLines(layout:ArticleLayout,kind:string):ArticleLayoutTextLine[]{
 if(isReferenceTextObject(kind as EditorObjectType))return getReferenceObjectBlock(layout,kind as EditorObjectType)?.lineBoxes??[];
 if(kind.startsWith("inlineSubheading:"))return layout.inlineSubheadline?.find(b=>b.sandboxSemanticId===kind.slice(17))?.lineBoxes??[];
 if(kind==="body")return [...(layout.body.dropCap?[{...layout.body.dropCap,justify:false}]:[]),...layout.body.columns.filter(c=>!c.referenceStreamKey||c.referenceStreamKey==="main").flatMap(c=>c.lines)];
 if(kind==="caption")return layout.caption?.textBlock.lineBoxes??[];
 if(kind==="photoCredit"||kind==="credit")return layout.caption?.creditBlock?.lineBoxes??[];
 if(kind==="source")return layout.caption?.sourceBlock?.lineBoxes??[];
 if(kind==="bulletin"||kind==="factBoxContent")return layout.factBox?.bullets.flatMap(b=>b.lineBoxes)??[];
 if(kind==="factBoxHeading")return layout.factBox?.headline.lineBoxes??[];
 if(kind==="pullQuote")return layout.pullQuote?.textBlock.lineBoxes??[];
 if(kind==="kicker"||kind==="strap")return layout[kind]?.textBlock.lineBoxes??[];
 return layout[kind as "headline"|"subheadline"|"byline"]?.lineBoxes??[];
}
let context:CanvasRenderingContext2D|null=null;
function measure(text:string,style:ArticleTextStyle){
 context??=document.createElement("canvas").getContext("2d");if(!context)return 0;
 context.direction="ltr";
 context.font=createCanvasFontString(style.fontFamily,style.fontSize,style.fontStyle??"normal");
 (context as CanvasRenderingContext2D&{letterSpacing:string}).letterSpacing=`${style.letterSpacing??0}px`;
 return measurePaintText(context,text);
}
/** Read-only caret geometry follows the existing painter, including justified
 * word positions, rich spans and horizontal scale. It never wraps article copy. */
export function composedTextRuns(source:string,lines:ArticleLayoutTextLine[],body=false):ComposedRun[]{
 const result:ComposedRun[]=[];let cursor=0,lineRight=0,lineIndex=0,row="";
 const append=(visible:string,x:number,y:number,width:number,height:number,style:ArticleTextStyle,scaleX:number)=>{
  if(!visible)return;
  let found=locateVisibleCopy(source,visible,cursor);
  if(!found)found=locateVisibleCopy(source,visible.replace(/[\u00ad\-‐‑.।॥]+\s*$/u,""),cursor);
  if(!found){const text=visible.trim();if(text){const at=source.indexOf(text,cursor);if(at>=0)found={start:at,end:at+text.length};}}
  if(!found){const remaining=source.slice(cursor),copy=remaining.trim(),at=copy?visible.indexOf(copy):-1;if(at>=0){const prefix=remaining.length-remaining.trimStart().length;found={start:cursor+prefix,end:cursor+prefix+copy.length};x+=measure(visible.slice(0,at),style)*scaleX;width=measure(copy,style)*scaleX;}}
  if(!found||found.start===found.end)return;
  const shift=!body&&/[\u0900-\u097F]/u.test(visible)&&(style.fontSize>=13||/\b(600|700|800|900|bold)\b/i.test(style.fontStyle??"")||Boolean(style.backgroundColor&&style.backgroundColor!=="transparent"))?Math.min(4,Math.max(2,style.fontSize*.1)):0;
  result.push({...found,x,y:y+shift,width,height,style,scaleX,right:lineRight,row});cursor=found.end;
 };
 for(const line of lines){
  lineRight=line.x+line.width;row=String(lineIndex++);
  const regionScale=body?(line.sandboxTextScaleX??1):(line.scaleX??1),style=line.segments?.[0]?.style??line.style;
  if(body&&line.style.align==="justify"&&line.justify&&!line.segments?.length){
   const words=line.text.trim().split(/\s+/u).filter(Boolean),widths=words.map(w=>measure(w,style)),sum=widths.reduce((a,b)=>a+b,0),available=line.width/regionScale,fit=sum>available&&sum>0?available/sum:1,gap=words.length>1?Math.max(0,((fit<1?sum:available)-sum)/(words.length-1)):0;
   let x=line.x;words.forEach((word,i)=>{append(word,x,line.y,widths[i]*fit*regionScale,line.height,style,fit*regionScale);x+=(widths[i]+gap)*fit*regionScale;});
  }else if(line.segments?.length){
   for(const part of line.segments){const width=measure(part.text,part.style),available=body?part.width/regionScale:part.width,fit=body&&width>available&&available>0?available/width:1;
    const alignment=part.style.align,offset=!body&&part.constrainWidth!==false&&(alignment==="center"||alignment==="right")?Math.max(0,part.width-width)*(alignment==="center"?.5:1):0;
    const x=body?part.x:line.x+(part.x-line.x+offset)*regionScale;
    append(part.text,x,part.y,part.width*(body?1:regionScale),part.height,part.style,regionScale*fit);
   }
  }else{
   const width=measure(line.text,line.style),fit=body&&width>line.width/regionScale&&line.width>0?line.width/regionScale/width:1,alignment=line.style.align??"left",offset=!body&&(alignment==="center"||alignment==="right")?Math.max(0,line.width-width)*(alignment==="center"?.5:1):0;
   append(line.text,line.x+offset*regionScale,line.y,line.width*(!body?regionScale:1),line.height,line.style,regionScale*fit);
  }
 }
 return result;
}

/** Editor-only ink mask. Geometry, backgrounds and other fields stay native. */
export function maskInlineInk(layout:ArticleLayout,kind:string):ArticleLayout{
 const clear=(b:ArticleLayout["headline"])=>({...b,lineBoxes:[],text:""});
 if(kind.startsWith("inlineSubheading:"))return {...layout,inlineSubheadline:layout.inlineSubheadline?.map(b=>b.sandboxSemanticId===kind.slice(17)?clear(b):b)};
 if(kind.startsWith("referenceBody:")){const key=kind.slice(14);return {...layout,body:{...layout.body,columns:layout.body.columns.map(c=>c.referenceStreamKey===key?{...c,lines:[]}:c)},referenceBodyStreams:layout.referenceBodyStreams?.map(stream=>stream.key===key?{...stream,block:clear(stream.block)}:stream)};}
 if(kind.startsWith("referenceText:")){const target=getReferenceObjectBlock(layout,kind as EditorObjectType);return target?Object.fromEntries(Object.entries(layout).map(([key,value])=>[key,value&&typeof value==="object"&&"textBlocks" in value&&Array.isArray(value.textBlocks)?{...value,textBlocks:value.textBlocks.map(block=>block===target?clear(target):block)}:value])) as ArticleLayout:layout;}
 if(kind==="body")return {...layout,body:{...layout.body,columns:layout.body.columns.map(c=>({...c,lines:[]})),dropCap:null}};
 if(kind==="caption"||kind==="credit"||kind==="photoCredit"||kind==="source"){if(!layout.caption)return layout;const field=kind==="caption"?"textBlock":kind==="source"?"sourceBlock":"creditBlock",block=layout.caption[field];return {...layout,caption:{...layout.caption,[field]:block?clear(block):null}};}
 if(kind==="kicker"||kind==="strap"||kind==="pullQuote"){const block=layout[kind];return block?{...layout,[kind]:{...block,textBlock:clear(block.textBlock)}}:layout;}
 if(kind==="bulletin"||kind==="factBoxContent"||kind==="factBoxHeading")return layout.factBox?{...layout,factBox:{...layout.factBox,...(kind==="factBoxHeading"?{headline:clear(layout.factBox.headline)}:{bullets:layout.factBox.bullets.map(clear)})}}:layout;
 if(kind==="headline"||kind==="subheadline"||kind==="byline")return {...layout,[kind]:clear(layout[kind])};
 return layout;
}
