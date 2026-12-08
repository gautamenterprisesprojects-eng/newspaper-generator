"use client";
import { useEffect, useState } from "react";
import { Shape } from "react-konva";
import type { ArticleLayout } from "@/types/editor";
import { drawReferenceImageOverrides } from "@/engines/ReferenceEditing/ReferenceEditingPainter";

export function ReferenceImageOverrides({ layout, imageSource, pageOnly = false }: { layout: ArticleLayout; imageSource?: string; pageOnly?: boolean }) {
  const [images, setImages] = useState<Record<string, HTMLImageElement>>({});
  const sources = JSON.stringify((layout.referenceImageOverrides ?? []).filter(p => Boolean(p.pageArtwork) === pageOnly).map(p => [p.key, p.source ?? imageSource ?? ""]));
  useEffect(() => {
    let active = true; setImages({});
    Promise.all((JSON.parse(sources) as [string, string][]).filter(([, source]) => source).map(async ([key, source]) => {
      const image = new Image(); image.crossOrigin = "anonymous"; image.src = source;
      try { await image.decode(); return [key, image] as const; } catch { return null; }
    })).then(rows => { if (active) setImages(Object.fromEntries(rows.filter((r): r is readonly [string, HTMLImageElement] => Boolean(r)))); });
    return () => { active = false; };
  }, [sources]);
  return <Shape listening={false} sceneFunc={ctx => drawReferenceImageOverrides(ctx._context, layout, images, pageOnly)} />;
}
