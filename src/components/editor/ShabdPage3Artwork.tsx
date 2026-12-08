"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage3Chrome, loadShabdPage3Artwork, type ShabdPage3Artwork } from "@/engines/ShabdPage3/ShabdPage3Artwork";
import { drawShabdPage3Article } from "@/engines/ShabdPage3/drawShabdPage3Article";

export function ShabdPage3Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const [artwork, setArtwork] = useState<ShabdPage3Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage3Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 3 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage3Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function ShabdPage3StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage3Article(ctx._context, box, layout, null, phase)} />;
}
