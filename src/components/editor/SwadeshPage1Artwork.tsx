"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";
import { drawSwadeshPage1Chrome, loadSwadeshPage1Artwork, type SwadeshPage1Artwork } from "@/engines/SwadeshPage1/SwadeshPage1Artwork";
import { drawSwadeshPage1Article } from "@/engines/SwadeshPage1/drawSwadeshPage1Article";

function useArtwork() {
  const [artwork,setArtwork] = useState<SwadeshPage1Artwork>({});
  useEffect(() => { let mounted = true; loadSwadeshPage1Artwork().then(value => { if (mounted) setArtwork(value); }).catch(error => console.error("Swadesh page 1 artwork failed",error)); return () => { mounted = false; }; },[]);
  return artwork;
}
export function SwadeshPage1Chrome({ pageNumber, date, editionDetails }: { pageNumber: number; date: string; editionDetails?:string }) {
  const artwork = useArtwork(); return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage1Chrome(ctx._context,artwork,pageNumber,date,editionDetails)} />;
}
export function SwadeshPage1StoryContent({ box, layout, phase }: { box: ArticleBoxModel; layout: ArticleLayout; phase: "background" | "foreground" }) {
  const artwork = useArtwork(), [pictures,setPictures] = useState<Record<string,HTMLImageElement>>({});
  const sources = JSON.stringify(layout.swadeshPage1?.pictures.map(p => [p.key,p.source]) || []);
  useEffect(() => {
    let mounted = true; setPictures({});
    Promise.all((JSON.parse(sources) as Array<[string,string]>).map(async ([key,source]) => { const image = new Image(); image.crossOrigin = "anonymous"; image.src = source; try { await image.decode(); return [key,image] as const; } catch { return null; } }))
      .then(rows => { if (mounted) setPictures(Object.fromEntries(rows.filter((row): row is readonly [string,HTMLImageElement] => Boolean(row)))); });
    return () => { mounted = false; };
  },[sources]);
  return <Shape listening={false} sceneFunc={ctx => drawSwadeshPage1Article(ctx._context,box,layout,artwork,null,pictures,phase)} />;
}
