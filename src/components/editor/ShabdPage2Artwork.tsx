"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage2Chrome, loadShabdPage2Artwork, type ShabdPage2Artwork } from "@/engines/ShabdPage2/ShabdPage2Artwork";
import { drawShabdPage2Article } from "@/engines/ShabdPage2/drawShabdPage2Article";

export function ShabdPage2Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const [artwork, setArtwork] = useState<ShabdPage2Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage2Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 2 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage2Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function ShabdPage2StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage2Article(ctx._context, box, layout, null, phase)} />;
}
