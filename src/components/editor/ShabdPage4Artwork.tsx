"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawShabdPage4Chrome, loadShabdPage4Artwork, type ShabdPage4Artwork } from "@/engines/ShabdPage4/ShabdPage4Artwork";
import { drawShabdPage4Article } from "@/engines/ShabdPage4/drawShabdPage4Article";

export function ShabdPage4Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const [artwork, setArtwork] = useState<ShabdPage4Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage4Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 4 artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage4Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function ShabdPage4StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const [artwork, setArtwork] = useState<ShabdPage4Artwork>({});
  useEffect(() => {
    let active = true;
    loadShabdPage4Artwork().then(images => { if (active) setArtwork(images); }).catch(error => console.error("Shabd page 4 story artwork could not load", error));
    return () => { active = false; };
  }, []);
  return <Shape listening={false} sceneFunc={ctx => drawShabdPage4Article(ctx._context, box, layout, null, phase, artwork)} />;
}
