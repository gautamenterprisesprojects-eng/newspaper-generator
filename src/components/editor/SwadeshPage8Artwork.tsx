"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawSwadeshPage8Chrome, loadSwadeshPage8Artwork, type SwadeshPage8Artwork } from "@/engines/SwadeshPage8/SwadeshPage8Artwork";
import { drawSwadeshPage8Article } from "@/engines/SwadeshPage8/drawSwadeshPage8Article";

function useArtwork() {
  const [artwork, setArtwork] = useState<SwadeshPage8Artwork>({});
  useEffect(() => { let mounted = true; loadSwadeshPage8Artwork().then(images => { if (mounted) setArtwork(images); }).catch(error => console.error("Swadesh page 8 artwork could not load", error)); return () => { mounted = false; }; }, []);
  return artwork;
}
export function SwadeshPage8Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage8Chrome(ctx._context, artwork, pageNumber, date)} />;
}
export function SwadeshPage8StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const artwork = useArtwork();
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage8Article(ctx._context, box, layout, artwork, null, phase)} />;
}
