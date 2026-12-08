"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawSwadeshPage5Chrome, loadSwadeshPage5Artwork, type SwadeshPage5Artwork } from "@/engines/SwadeshPage5/SwadeshPage5Artwork";
import { drawSwadeshPage5Article } from "@/engines/SwadeshPage5/drawSwadeshPage5Article";

function useArtwork() {
  const [artwork, setArtwork] = useState<SwadeshPage5Artwork>({});
  useEffect(() => { let mounted = true; loadSwadeshPage5Artwork().then(images => { if (mounted) setArtwork(images); }).catch(error => console.error("Swadesh page 5 artwork could not load", error)); return () => { mounted = false; }; }, []);
  return artwork;
}
export function SwadeshPage5Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage5Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function SwadeshPage5StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage5Article(ctx._context, box, layout, artwork, null, phase)} />;
}
