"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage1Chrome, loadShabdPage1Artwork, type ShabdPage1Artwork } from "@/engines/ShabdPage1/ShabdPage1Artwork";
import { drawShabdPage1Article } from "@/engines/ShabdPage1/drawShabdPage1Article";

export function ShabdPage1Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const [artwork, setArtwork] = useState<ShabdPage1Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage1Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 1 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage1Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function ShabdPage1StoryContent({ box, layout, phase, imageSource }: { box: ArticleBoxModel; layout: ArticleLayout; imageSource?: string; phase: "background" | "foreground" }) {
  const [photo,setPhoto]=useState<HTMLImageElement|null>(null);
  useEffect(()=>{
    setPhoto(null);if(!imageSource||phase==="background")return;
    let active=true;const image=new Image();image.crossOrigin="anonymous";
    image.onload=()=>{if(active)setPhoto(image);};image.src=imageSource;
    return ()=>{active=false;};
  },[imageSource,phase]);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage1Article(ctx._context, box, layout, photo, phase)} />;
}
