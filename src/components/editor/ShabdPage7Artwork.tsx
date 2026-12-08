"use client";
import { useEffect, useState } from "react";
import { useEditorStore } from "@/store/editorStore";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage7Chrome, loadShabdPage7Artwork, type ShabdPage7Artwork } from "@/engines/ShabdPage7/ShabdPage7Artwork";
import { drawShabdPage7Article } from "@/engines/ShabdPage7/drawShabdPage7Article";

export function ShabdPage7Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const metadata=useEditorStore(state=>state.document.metadata);
  const [artwork, setArtwork] = useState<ShabdPage7Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage7Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 7 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage7Chrome(ctx._context, artwork, pageNumber, date, metadata.newspaperName, metadata.edition)} />;
}
export function ShabdPage7StoryContent({ box, layout, phase, imageSource }: { box: ArticleBoxModel; layout: ArticleLayout; imageSource?: string; phase: "background" | "foreground" }) {
  const [photo,setPhoto]=useState<HTMLImageElement|null>(null);
  useEffect(()=>{
    setPhoto(null);if(!imageSource||phase==="background")return;
    let active=true;const image=new Image();image.crossOrigin="anonymous";
    image.onload=()=>{if(active)setPhoto(image);};image.src=imageSource;
    return ()=>{active=false;};
  },[imageSource,phase]);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage7Article(ctx._context, box, layout, photo, phase)} />;
}
