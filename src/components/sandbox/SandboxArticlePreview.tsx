"use client";
import { memo, useMemo } from "react";
import { Group } from "react-konva";
import { ArticleBox } from "@/components/editor/ArticleBox";
import {PhotoTextPreview} from "./SandboxPhotoText";
import type {PhotoTextOverlay} from "@/lib/sandbox/photoText";
import type { SandboxSample } from "@/lib/sandbox/sample";

const ignore = () => {};
/** Selection, guides and inspector edits must not rebuild native text nodes. */
export default memo(function SandboxArticlePreview({ item, editingKind,photoText,editingPhotoText }: { item: SandboxSample; editingKind?: import("@/lib/sandbox/regions").RegionKind;photoText?:PhotoTextOverlay[];editingPhotoText?:string }) {
  const layout=item.layout;
  return <Group listening={false}><ArticleBox articleBox={item.story} layout={layout}
    selected={false} selectedObjectType="body" interactionEnabled={false}
    contentMode showCompositionOverlays={false} imageSource={item.imageSource}
    onSelect={ignore} onSelectObject={ignore} onEditObject={ignore}
    onContextMenu={ignore} onMove={ignore} onResize={ignore}/>{item.story.imageEnabled&&item.layout.image&&photoText?.length?<PhotoTextPreview ownerId={item.story.id} bounds={{x:item.story.x+item.layout.image.x,y:item.story.y+item.layout.image.y,width:item.layout.image.width,height:item.layout.image.height}} overlays={photoText} editing={editingPhotoText}/>:null}</Group>;
});
