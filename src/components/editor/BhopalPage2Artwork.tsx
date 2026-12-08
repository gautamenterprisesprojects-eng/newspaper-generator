"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import { drawBhopalPageChrome, loadBhopalArtwork, type BhopalArtwork } from "@/engines/BhopalPage2/BhopalPage2Artwork";
import { drawBhopalArticle } from "@/engines/BhopalPage2/drawBhopalArticle";
import type { ArticleBoxModel, ArticleLayout } from "@/types/editor";

function useArtwork() {
  const [artwork,setArtwork]=useState<BhopalArtwork>({});
  useEffect(()=>{let mounted=true;loadBhopalArtwork().then(images=>{if(mounted)setArtwork(images);}).catch(error=>console.error("Bhopal reference artwork failed to load",error));return()=>{mounted=false;};},[]);
  return artwork;
}
export function BhopalPage2Chrome({pageNumber,date}:{pageNumber:number;date:string}) {
  const images=useArtwork();
  return <Shape listening={false} sceneFunc={ctx=>drawBhopalPageChrome(ctx._context,images,pageNumber,date)} />;
}
export function BhopalPage2StoryContent({box,layout}:{box:ArticleBoxModel;layout:ArticleLayout}) {
  const images=useArtwork();
  const [portrait,setPortrait]=useState<HTMLImageElement|null>(null);
  const portraitSource=layout.bhopalPage2?.portraitSource;
  useEffect(()=>{let current=true;setPortrait(null);if(portraitSource){const image=new Image();image.crossOrigin="anonymous";image.src=portraitSource;image.decode().then(()=>{if(current)setPortrait(image);}).catch(()=>{});}return()=>{current=false;};},[portraitSource]);
  return <Shape listening={false} sceneFunc={ctx=>drawBhopalArticle(ctx._context,box,layout,images,null,portrait)} />;
}
