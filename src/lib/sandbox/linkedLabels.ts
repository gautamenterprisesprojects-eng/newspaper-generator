import type {SandboxDocument,SandboxElement} from "./types";
import {regionContent} from "./regionContent";
import {EDITORIAL_COLUMN_GAP} from "@/engines/MasterPage/EditorialPageStyle";
import {inlineBulletMetrics} from "./inlineBulletins";

/** Geometry-only edits to attached labels share the original undo operation. */
export function followLinkedLabels(before:SandboxDocument,next:SandboxDocument):SandboxDocument {
 const edits=new Map<string,SandboxElement>();
 const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
 const oldById=new Map(before.elements.map(e=>[e.id,e]));
 for(const parent of next.elements.filter(e=>e.article)){
  const oldParent=oldById.get(parent.id),snap=next.editorial?.assignments[parent.id]?.generatedSnapshot;
  const children=next.elements.filter(e=>(e.image?.ownerArticleId??e.ownerArticleId)===parent.id&&!e.hidden);
  const body=children.find(e=>e.semantic?.role==="body"&&e.text),oldBody=body?oldById.get(body.id):undefined,byline=children.find(e=>e.semantic?.role==="byline"&&e.text),prior=byline?oldById.get(byline.id):undefined;
  // Directly positioning an individual point opts it out of the automatic
  // stack. Parent resizing and column changes remain linked operations.
  if(oldParent&&same(parent.bounds,oldParent.bounds)&&body?.text?.region.columns===oldBody?.text?.region.columns)for(const child of children){
   const old=oldById.get(child.id);
   if(["inlineSubheading","byline"].includes(child.semantic?.role??"")&&child.text?.region.heightMode==="AUTO"&&old&&!same(child.bounds,old.bounds))edits.set(child.id,{...child,text:{...child.text,region:{...child.text.region,heightMode:"MANUAL"}}});
  }
  if(snap&&body?.text&&oldBody?.text&&byline?.text&&prior&&oldParent&&!byline.locked&&!byline.sizeLocked&&same(byline.bounds,prior.bounds)){
   const oldCount=oldBody.text.region.columns??oldParent.article!.columns,count=body.text.region.columns??parent.article!.columns;
   if(count!==oldCount||count!==(snap.baselineSlot.article.regions?.regions.body?.columns??snap.baselineSlot.article.columns)){
    const area=regionContent({...body.text.region,...body.bounds}),oldArea=regionContent({...oldBody.text.region,...oldBody.bounds}),gutter=typeof body.text.region.gutter==="number"?body.text.region.gutter:typeof parent.article!.gutter==="number"?parent.article!.gutter:EDITORIAL_COLUMN_GAP;
    const oldWidth=(oldArea.width-(oldCount-1)*gutter)/oldCount,native=snap.baselineSlot.article.regions?.regions.byline,sx=oldParent.bounds.width/snap.baselineSlot.width;
    const follows=Math.abs(prior.bounds.x-oldArea.x)<1&&Math.abs(prior.bounds.width-oldWidth)<2||native&&Math.abs(prior.bounds.x-oldParent.bounds.x-native.x*sx)<1&&Math.abs(prior.bounds.width-native.width*sx)<1;
    const needsFollow=count!==oldCount||count!==(snap.baselineSlot.article.regions?.regions.body?.columns??snap.baselineSlot.article.columns)&&!!native&&Math.abs(prior.bounds.x-oldParent.bounds.x-native.x*sx)<1&&Math.abs(prior.bounds.width-native.width*sx)<1;
    if(follows&&needsFollow){const width=Math.max(1,(area.width-(count-1)*gutter)/count);edits.set(byline.id,{...byline,bounds:{...byline.bounds,x:area.x,width},text:{...byline.text,region:{...byline.text.region,width,heightMode:"AUTO",maxLines:1}}});}
   }
  }
  // Wizard summary points occupy the first body column. Follow that column
  // only while the imported group is still attached; custom/locked points
  // retain their independently authored geometry.
  if(snap&&body?.text&&oldBody?.text&&oldParent){
   const count=body.text.region.columns??parent.article!.columns,oldCount=oldBody.text.region.columns??oldParent.article!.columns,nativeCount=snap.baselineSlot.article.regions?.regions.body?.columns??snap.baselineSlot.article.columns;
   const resized=Math.abs(parent.bounds.width-oldParent.bounds.width)>.001||Math.abs(parent.bounds.height-oldParent.bounds.height)>.001;
   const carried=(e:SandboxElement,old:SandboxElement)=>same(e.bounds,old.bounds)||resized&&(["x","y","width","height"] as const).every(k=>{
    const horizontal=k==="x"||k==="width",scale=horizontal?parent.bounds.width/oldParent.bounds.width:parent.bounds.height/oldParent.bounds.height;
    const expected=k==="x"?parent.bounds.x+(old.bounds.x-oldParent.bounds.x)*scale:k==="y"?parent.bounds.y+(old.bounds.y-oldParent.bounds.y)*scale:old.bounds[k]*scale;
    return Math.abs(e.bounds[k]-expected)<.1;
   });
   if(count!==oldCount||count!==nativeCount||resized){
    const area=regionContent({...body.text.region,...body.bounds}),oldArea=regionContent({...oldBody.text.region,...oldBody.bounds}),gutter=typeof body.text.region.gutter==="number"?body.text.region.gutter:typeof parent.article!.gutter==="number"?parent.article!.gutter:EDITORIAL_COLUMN_GAP;
    const oldWidth=(oldArea.width-(oldCount-1)*gutter)/oldCount,sx=oldParent.bounds.width/snap.baselineSlot.width,sy=oldParent.bounds.height/snap.baselineSlot.height;
    const points=children.filter(e=>e.text&&e.semantic?.role==="inlineSubheading").sort((a,b)=>(a.semantic!.sourceIndex??0)-(b.semantic!.sourceIndex??0));
    // A photo may enter the first column when the column count is reduced.
    // Keep the points in the free strip beside it, rather than painting over it.
    const available=(width:number,x:number,top:number,bottom:number,photo:SandboxElement|undefined)=>photo&&photo.bounds.y<bottom&&photo.bounds.y+photo.bounds.height>top&&photo.bounds.x>x+36?Math.min(width,Math.max(1,photo.bounds.x-x-2)):width;
    const photo=children.find(e=>e.image),oldPhoto=photo?oldById.get(photo.id):undefined;
    const top=points[0]?.bounds.y??area.y,bottom=byline?byline.bounds.y+byline.bounds.height:points.at(-1)?.bounds.y??top;
    const oldTop=points[0]?oldById.get(points[0].id)?.bounds.y??top:top,oldBottom=prior?prior.bounds.y+prior.bounds.height:bottom;
    const width=available(Math.max(1,(area.width-(count-1)*gutter)/count),area.x,top,bottom,photo),oldAvailable=available(oldWidth,oldArea.x,oldTop,oldBottom,oldPhoto);
    const attached=points.length>0&&!byline?.locked&&!byline?.sizeLocked&&points.every(e=>{
     const old=oldById.get(e.id),native=snap.baselineSlot.settings.sandbox.semanticFrame?.children.find(c=>c.id===e.id),dot=snap.layout.inlineSubheadline?.[e.semantic!.sourceIndex??0]?.lineBoxes[0]?.segments?.find(s=>s.role==="byline-dot");
     return old&&native&&dot&&!e.locked&&!e.sizeLocked&&carried(e,old)&&Math.abs(old.bounds.x-oldArea.x)<1&&(Math.abs(old.bounds.width-oldWidth)<2||Math.abs(old.bounds.width-oldAvailable)<2||Math.abs(old.bounds.width-native.bounds.width*sx)<1)&&(!prior||old.bounds.y+old.bounds.height<=prior.bounds.y+1);
    });
    const nativeGroup=points.every(e=>{const n=snap.baselineSlot.settings.sandbox.semanticFrame?.children.find(c=>c.id===e.id);return n&&Math.abs(e.bounds.width-n.bounds.width*sx)<1;});
    if(attached&&(count!==oldCount||nativeGroup||resized)){
     let bottom=points[0].bounds.y;
     for(let i=0;i<points.length;i++){
      const e=points[i],original=snap.layout.inlineSubheadline![e.semantic!.sourceIndex??0],dot=original.lineBoxes[0].segments!.find(s=>s.role==="byline-dot")!,previous=points[i-1];
      const gap=i?Math.max(2,Math.min(4,e.bounds.y-previous.bounds.y-previous.bounds.height)):0;
      const region={...e.text!.region,width},height=inlineBulletMetrics(region,e.semantic!.override??e.text!.copy??original.text,dot).height;
      const bounds={...e.bounds,x:area.x,y:bottom+gap,width,height:Math.max(1,height)};bottom=bounds.y+bounds.height;
      edits.set(e.id,{...e,bounds,text:{...e.text!,region:{...region,height:bounds.height,heightMode:"AUTO",maxLines:"auto"}}});
     }
     if(byline?.text&&prior&&!byline.locked&&!byline.sizeLocked&&carried(byline,prior)){
      const native=snap.baselineSlot.article.regions?.regions.byline,last=oldById.get(points.at(-1)!.id)!,gap=prior.bounds.y-last.bounds.y-last.bounds.height;
      const followsWidth=Math.abs(prior.bounds.width-oldWidth)<2||Math.abs(prior.bounds.width-oldAvailable)<2||native&&Math.abs(prior.bounds.width-native.width*sx)<1;
      if(native&&gap>=-1&&gap<=36*sy){const label=edits.get(byline.id)??byline;edits.set(byline.id,{...label,bounds:{...label.bounds,y:bottom+3,...(followsWidth?{x:area.x,width}:{})},text:{...label.text!,region:{...label.text!.region,...(followsWidth?{width}:{})}}});}
     }
    }
   }
  }
  const photo=children.find(e=>e.image),oldPhoto=photo?oldById.get(photo.id):undefined;
  if(!photo||!oldPhoto||same(photo.bounds,oldPhoto.bounds)||!oldParent||!same(parent.bounds,oldParent.bounds))continue;
  
  for(const child of children){const old=oldById.get(child.id);if(!child.text||!old||child.locked||child.sizeLocked||!["caption","photoCredit","source"].includes(child.semantic?.role??"")||!same(child.bounds,old.bounds))continue;
   const b=child.bounds,native=snap?.baselineSlot.article.regions?.regions[child.semantic!.role as "caption"|"photoCredit"|"source"],nativePhoto=snap?.baselineSlot.settings.sandbox.imageBounds??snap?.layout.image;
   const px=snap?parent.bounds.width/snap.baselineSlot.width:1,py=snap?parent.bounds.height/snap.baselineSlot.height:1;
   const untouched=!!native&&Math.abs(b.x-parent.bounds.x-native.x*px)<.1&&Math.abs(b.y-parent.bounds.y-native.y*py)<.1&&Math.abs(b.width-native.width*px)<.1&&Math.abs(b.height-native.height*py)<.1;
   const reference=untouched&&nativePhoto?{x:parent.bounds.x+nativePhoto.x*px,y:parent.bounds.y+nativePhoto.y*py,width:nativePhoto.width*px,height:nativePhoto.height*py}:oldPhoto.bounds;
   const sx=photo.bounds.width/reference.width,dy=photo.bounds.y+photo.bounds.height-reference.y-reference.height;
   const bounds={...b,x:photo.bounds.x+(b.x-reference.x)*sx,y:b.y+dy,width:b.width*sx};
   const overlay=b.y<reference.y+reference.height&&b.y+b.height<=reference.y+reference.height+2;
   edits.set(child.id,{...child,bounds,text:{...child.text,region:{...child.text.region,width:bounds.width,...(Math.abs(sx-1)>.00001?{heightMode:"AUTO" as const}:{}),...(overlay?{anchor:"BOTTOM" as const}:{})}}});
  }
 }
 if(!edits.size)return next;
 return {...next,elements:next.elements.map(e=>edits.get(e.id)??e)};
}
