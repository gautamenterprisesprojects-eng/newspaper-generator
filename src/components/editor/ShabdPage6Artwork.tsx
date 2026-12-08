"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage6Chrome, loadShabdPage6Artwork, type ShabdPage6Artwork } from "@/engines/ShabdPage6/ShabdPage6Artwork";
import { drawShabdPage6Article } from "@/engines/ShabdPage6/drawShabdPage6Article";

export function ShabdPage6Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const [artwork, setArtwork] = useState<ShabdPage6Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage6Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 6 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage6Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function ShabdPage6StoryContent({ box, layout, phase, imageSource }: { box: ArticleBoxModel; layout: ArticleLayout; imageSource?: string; phase: "background" | "foreground" }) {
  const [photo,setPhoto]=useState<HTMLImageElement|null>(null);
  useEffect(()=>{
    setPhoto(null);if(!imageSource)return;
    let active=true; const image=new Image();image.crossOrigin="anonymous";
    image.onload=()=>{if(active)setPhoto(image);};image.src=imageSource;
    return ()=>{active=false;};
  },[imageSource]);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage6Article(ctx._context, box, layout, photo, phase)} />;
}
