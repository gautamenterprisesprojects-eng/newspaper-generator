import {isNewsLink,newsLinkChildren,newsLinkRuntimeElement} from "./newsLink";
import {semanticFrameChildren,semanticArticleRegions} from "./semanticChildren";
import {imageShapeBounds,shapeFlowBands} from "./shapeGeometry";
import { estimateStoryBoxWordCapacity, selectOptimisticNewswireWordTier } from "@/engines/CustomLayoutGenerator/CustomLayoutGeneratorEngine";
import { EDITORIAL_COLUMN_GAP } from "@/engines/MasterPage/EditorialPageStyle";
import type { StoryPriority } from "@/types/editor";
import { contentBounds, pt, resolveAuto } from "./model";
import { parseSandboxDocument, validateLayout } from "./validator";
import type { RuntimeLayout, RuntimeSlot, SandboxRole } from "./types";

const priorities:Record<SandboxRole,StoryPriority>={hero:"lead",lead:"lead",major:"major",standard:"secondary",secondary:"secondary",brief:"brief",sidebar:"brief",information:"secondary",feature:"major",inset:"secondary"};
export function compileLayout(input:unknown,provenance?:{layoutId:string;id:string;version:number},options?:{allowLayoutErrors?:boolean}):RuntimeLayout {
  const report=validateLayout(input);
  if(!report.valid&&!options?.allowLayoutErrors) throw new Error(report.issues.filter(i=>i.severity==="error").map(i=>i.message).join("\n"));
  const d=parseSandboxDocument(input), area=contentBounds(d);
  const articles=d.elements.filter(e=>e.article&&!e.hidden&&(!isNewsLink(e)||newsLinkChildren(d,e.id).some(c=>c.semantic?.role!=="exclusion"))).map(e=>newsLinkRuntimeElement(d,e)).sort((a,b)=>a.article!.readingOrder-b.article!.readingOrder||a.bounds.y-b.bounds.y||a.bounds.x-b.bounds.x||a.id.localeCompare(b.id));
  const numbers=new Map(articles.map((e,i)=>[e.id,i+1]));
  const slots:RuntimeSlot[]=articles.map((e,index)=>{
    const semanticChildren=semanticFrameChildren(d,e),article=semanticArticleRegions(structuredClone(e.article!),semanticChildren,e.bounds.width), b={...e.bounds}, image=d.elements.find(i=>i.image?.ownerArticleId===e.id&&!i.hidden);
    // A visible non-object frame border remains a text boundary. Alpha masks
    // reclaim transparent space only for automatic newspaper runaround.
    const flowShape=image?.shape?.mode!=="object"&&image?.shape?.contour&&(image.style.borderWidth>0||image.image?.wrap!=="newspaper")?{...image.shape,contour:undefined}:image?.shape;
    const imageFlow=!!flowShape&&(flowShape.mode!=="rectangle"||!!flowShape.contour)&&image?.image?.wrap==="newspaper";
    const padding=resolveAuto(article.padding,pt(1.5)),gutter=resolveAuto(article.gutter,EDITORIAL_COLUMN_GAP);
    const body=article.regions?.regions.body,lineHeight=(body?.style.fontSize??article.typography.bodyFontSize??11)*(body?.style.lineSpacing??article.typography.bodyLineHeight??1.25),flowOrigin=e.bounds.y+(body?.y??0);
    const artwork=d.elements.filter(a=>["artwork","text"].includes(a.kind)&&!a.semantic&&!a.hidden&&a.bounds.x<e.bounds.x+e.bounds.width&&a.bounds.x+a.bounds.width>e.bounds.x&&a.bounds.y<e.bounds.y+e.bounds.height&&a.bounds.y+a.bounds.height>e.bounds.y).map(a=>{const gap=pt(1.2);return {x:a.bounds.x-gap,y:a.bounds.y-gap,width:a.bounds.width+gap*2,height:a.bounds.height+gap*2};});
    const children=articles.filter(c=>c.article!.parentArticleId===e.id);
    const stacked=children.filter(c=>c.article!.insetMode==="stack");
    if(stacked.length) b.height=Math.min(...stacked.map(c=>c.bounds.y))-b.y-resolveAuto(article.insetClearance,pt(2));
    const estimatedCapacityWords=estimateStoryBoxWordCapacity(b.width,b.height,Boolean(image),article.columns,article.typography.bodyFontSize??11,(article.typography.bodyFontSize??11)*(article.typography.bodyLineHeight??1.25));
    const cell=(area.width-(d.pageMaster.columns-1)*d.pageMaster.gutter*72)/d.pageMaster.columns;
    const owner=articles.find(p=>p.id===article.parentArticleId)?.bounds??area;
    const next=d.elements.filter(p=>p.id!==e.id&&!p.hidden&&!isNewsLink(p)&&!p.image&&!p.ownerArticleId&&p.article?.parentArticleId!==e.id&&p.id!==article.parentArticleId&&p.bounds.x<b.x+b.width&&p.bounds.x+p.bounds.width>b.x&&p.bounds.y>=b.y+b.height-.01);
    const semanticHeightLimit=Math.max(b.height,Math.min(owner.y+owner.height,...next.map(p=>p.bounds.y))-b.y);
    return {...b,id:e.id,storyNumber:index+1,priority:priorities[article.role],columnStart:Math.max(1,Math.min(8,Math.floor((b.x-area.x)/(cell+d.pageMaster.gutter*72))+1)),columnSpan:Math.max(1,Math.min(8,Math.round((b.width+d.pageMaster.gutter*72)/(cell+d.pageMaster.gutter*72)))),
      semanticHeightLimit,
      ...(article.parentArticleId?{insetParentStoryNumber:numbers.get(article.parentArticleId)}:{}), article,estimatedCapacityWords,recommendedApiTier:selectOptimisticNewswireWordTier(estimatedCapacityWords),
      settings:{ baselineGridSize:1,headlineMaxLines:article.headlineMaxLines,suppressSubheadline:!article.subheadline,suppressByline:!article.byline,suppressInlineSubheadings:true,
        articleEndBreathingSpaceEnabled:true,articleEndBreathingSpaceMm:resolveAuto(article.endSpace,pt(1))*25.4/72,
        suppressColumnRules:true,suppressArticleContainerBorder:true,
        reservedRegions:[...children.filter(c=>c.article!.insetMode!=="stack").map(c=>{const gap=resolveAuto(c.article!.insetClearance,pt(2));return {x:c.bounds.x-gap,y:c.bounds.y-gap,width:c.bounds.width+gap*2,height:c.bounds.height+gap*2};}),...d.elements.filter(c=>c.kind==="exclusion"&&c.ownerArticleId===e.id&&!c.hidden).flatMap(c=>c.shape?shapeFlowBands(c.bounds,c.shape,lineHeight,flowOrigin):[{...c.bounds}]),...semanticChildren.filter(c=>c.role==="insideArticle").map(c=>({...c.bounds,x:c.bounds.x+e.bounds.x-3,y:c.bounds.y+e.bounds.y-3,width:c.bounds.width+6,height:c.bounds.height+6})),...(image&&imageFlow?shapeFlowBands(image.bounds,flowShape,lineHeight,flowOrigin):[]),...artwork],
        sandbox:{version:1,layoutId:provenance?.layoutId??d.id,layoutVersionId:provenance?.id,layoutVersionNumber:provenance?.version,slotId:e.id,zIndex:e.zIndex,headerMode:d.headerMode,...(isNewsLink(e)?{newsLinkBounds:d.elements.find(p=>p.id===e.id)!.bounds}:{}),padding,gutter,useHousePadding:article.padding==="auto",bylineFontSize:article.appearance?.bylineFontSize,captionFontSize:article.appearance?.captionFontSize,
          ...(artwork.length?{artworkBounds:artwork.map(a=>({...a,x:a.x-e.bounds.x,y:a.y-e.bounds.y}))}:{}),
          articleBorder:{color:e.style.border,width:!isNewsLink(e)&&article.border!==false?Math.max(.5,e.style.borderWidth):0,...(e.style.radius?{radius:e.style.radius}:{})},
          ...(semanticChildren.length||image?.shape||d.elements.some(c=>c.kind==="exclusion"&&c.ownerArticleId===e.id&&c.shape&&!c.hidden)?{semanticFrame:{version:1,article,children:semanticChildren}}:{}),
          ...(image&&(image.semantic||image.shape)?{imageBorder:{color:image.style.border,width:image.style.borderWidth}}:{}),
          ...(image?.shape?{imageShape:flowShape,imageFlowBands:imageFlow}:{}),
          ...(image?{imageBounds:{...imageShapeBounds(image.bounds,image.shape),x:imageShapeBounds(image.bounds,image.shape).x-e.bounds.x,y:imageShapeBounds(image.bounds,image.shape).y-e.bounds.y},wrap:imageFlow?"none":image.image!.wrap,
            imageClearance:Object.fromEntries(Object.entries(image.image!.clearance).map(([k,v])=>[k,resolveAuto(v,pt(1.2))])) as {top:number;right:number;bottom:number;left:number},captionGap:resolveAuto(image.image!.captionGap,pt(.5)),captionEnabled:image.image!.caption||semanticChildren.some(c=>c.role==="caption")}:{}),
        }},
    };
  });
  return {kind:"PAGEMINT_CUSTOM_LAYOUT",schemaVersion:1,sourceLayoutId:provenance?.layoutId??d.id,sourceVersionId:provenance?.id,sourceVersionNumber:provenance?.version,name:d.name,pageKind:d.pageKind,pageMaster:{...d.pageMaster,id:`sandbox-${d.id}`},slots,
    decorations:structuredClone(d.elements.filter(e=>(["artwork","rule","panel"].includes(e.kind)||e.kind==="exclusion"&&e.shape?.visible)&&!e.hidden)),assets:structuredClone(d.assets)};
}
