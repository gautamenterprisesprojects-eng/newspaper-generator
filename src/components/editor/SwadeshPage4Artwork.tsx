"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawSwadeshPage4Chrome, loadSwadeshPage4Artwork, type SwadeshPage4Artwork } from "@/engines/SwadeshPage4/SwadeshPage4Artwork";
import { drawSwadeshPage4Article } from "@/engines/SwadeshPage4/drawSwadeshPage4Article";

function useArtwork() {
  const [artwork,setArtwork] = useState<SwadeshPage4Artwork>({});
  useEffect(() => { let mounted = true; loadSwadeshPage4Artwork().then(value => { if (mounted) setArtwork(value); }).catch(error => console.error("Swadesh page 4 artwork failed",error)); return () => { mounted = false; }; },[]);
  return artwork;
}
export function SwadeshPage4Chrome({ pageNumber, date }: { pageNumber: number; date: string }) {
  const artwork = useArtwork(); return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage4Chrome(ctx._context,artwork,pageNumber,date)} />;
}
export function SwadeshPage4StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const artwork = useArtwork(), [portraits,setPortraits] = useState<Record<string,HTMLImageElement>>({});
  const sources = JSON.stringify(layout.swadeshPage4?.portraits.map(p => [p.key,p.source]) || []);
  useEffect(() => {
    let mounted = true; setPortraits({});
    Promise.all((JSON.parse(sources) as Array<[string,string]>).map(async ([key,source]) => { const image = new Image(); image.crossOrigin = "anonymous"; image.src = source; try { await image.decode(); return [key,image] as const; } catch { return null; } }))
      .then(rows => { if (mounted) setPortraits(Object.fromEntries(rows.filter((row): row is readonly [string,HTMLImageElement] => Boolean(row)))); });
    return () => { mounted = false; };
  },[sources]);
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage4Article(ctx._context,box,layout,artwork,null,portraits,phase)} />;
}
