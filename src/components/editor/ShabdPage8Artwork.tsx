"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage8Chrome, loadShabdPage8Artwork, type ShabdPage8Artwork } from "@/engines/ShabdPage8/ShabdPage8Artwork";
import { drawShabdPage8Article } from "@/engines/ShabdPage8/drawShabdPage8Article";

export function ShabdPage8Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const [artwork, setArtwork] = useState<ShabdPage8Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage8Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 8 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage8Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function ShabdPage8StoryContent({ box, layout, phase, imageSource }: { box: ArticleBoxModel; layout: ArticleLayout; imageSource?: string; phase: "background" | "foreground" }) {
  const [photo,setPhoto]=useState<HTMLImageElement|null>(null);
  useEffect(()=>{
    setPhoto(null);if(!imageSource||phase==="background")return;
    let active=true;const image=new Image();image.crossOrigin="anonymous";
    image.onload=()=>{if(active)setPhoto(image);};image.src=imageSource;
    return ()=>{active=false;};
  },[imageSource,phase]);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage8Article(ctx._context, box, layout, photo, phase)} />;
}
