"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage5Chrome, loadShabdPage5Artwork, type ShabdPage5Artwork } from "@/engines/ShabdPage5/ShabdPage5Artwork";
import { drawShabdPage5Article } from "@/engines/ShabdPage5/drawShabdPage5Article";

export function ShabdPage5Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const [artwork, setArtwork] = useState<ShabdPage5Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage5Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 5 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage5Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function ShabdPage5StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage5Article(ctx._context, box, layout, null, phase)} />;
}
