"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawSwadeshPage3Chrome, loadSwadeshPage3Artwork, type SwadeshPage3Artwork } from "@/engines/SwadeshPage3/SwadeshPage3Artwork";
import { drawSwadeshPage3Article } from "@/engines/SwadeshPage3/drawSwadeshPage3Article";

function useArtwork() {
  const [artwork, setArtwork] = useState<SwadeshPage3Artwork>({});
  useEffect(() => { let mounted = true; loadSwadeshPage3Artwork().then(images => { if (mounted) setArtwork(images); }).catch(error => console.error("Swadesh page 3 artwork could not load", error)); return () => { mounted = false; }; }, []);
  return artwork;
}
export function SwadeshPage3Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage3Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function SwadeshPage3StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage3Article(ctx._context, box, layout, artwork, null, phase)} />;
}
