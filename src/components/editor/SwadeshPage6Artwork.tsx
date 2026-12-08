"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawSwadeshPage6Chrome, loadSwadeshPage6Artwork, type SwadeshPage6Artwork } from "@/engines/SwadeshPage6/SwadeshPage6Artwork";
import { drawSwadeshPage6Article } from "@/engines/SwadeshPage6/drawSwadeshPage6Article";

function useArtwork() {
  const [artwork,setArtwork] = useState<SwadeshPage6Artwork>({});
  useEffect(() => { let mounted = true; loadSwadeshPage6Artwork().then(value => { if (mounted) setArtwork(value); }).catch(error => console.error("Swadesh page 6 artwork failed",error)); return () => { mounted = false; }; },[]);
  return artwork;
}
export function SwadeshPage6Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const artwork = useArtwork(); return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage6Chrome(ctx._context,artwork,pageNumber,date)} />;
}
export function SwadeshPage6StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const artwork = useArtwork(), [portraits,setPortraits] = useState<Record<string,HTMLImageElement>>({});
  const sources = JSON.stringify(layout.swadeshPage6?.portraits.map(p => [p.key,p.source]) || []);
  useEffect(() => {
    let mounted = true; setPortraits({});
    Promise.all((JSON.parse(sources) as Array<[string,string]>).map(async ([key,source]) => { const image = new Image(); image.crossOrigin = "anonymous"; image.src = source; try { await image.decode(); return [key,image] as const; } catch { return null; } }))
      .then(rows => { if (mounted) setPortraits(Object.fromEntries(rows.filter((row): row is readonly [string,HTMLImageElement] => Boolean(row)))); });
    return () => { mounted = false; };
  },[sources]);
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage6Article(ctx._context,box,layout,artwork,null,portraits,phase)} />;
}
