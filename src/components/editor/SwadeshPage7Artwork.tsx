"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawSwadeshPage7Chrome, loadSwadeshPage7Artwork, type SwadeshPage7Artwork } from "@/engines/SwadeshPage7/SwadeshPage7Artwork";
import { drawSwadeshPage7Article } from "@/engines/SwadeshPage7/drawSwadeshPage7Article";

function useArtwork() {
  const [artwork, setArtwork] = useState<SwadeshPage7Artwork>({});
  useEffect(() => { let mounted = true; loadSwadeshPage7Artwork().then(images => { if (mounted) setArtwork(images); }).catch(error => console.error("Swadesh page 7 artwork could not load", error)); return () => { mounted = false; }; }, []);
  return artwork;
}
export function SwadeshPage7Chrome({ pageNumber, date, headerQuote = "" }: { pageNumber: number; date: string; headerQuote?: string }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage7Chrome(ctx._context, artwork, pageNumber, date, headerQuote)} />;
}
export function SwadeshPage7StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage7Article(ctx._context, box, layout, artwork, null, phase)} />;
}
