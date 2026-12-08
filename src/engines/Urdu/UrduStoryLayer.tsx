import { memo, useEffect, useMemo, useState } from "react";
import { Shape } from "react-konva";
import type Konva from "konva";
import type { StoryFrame } from "@/types/editor";
import { composeUrduPage, paintUrduPage } from "./drawUrduPage";
import { loadUrduImage, waitForUrduFonts } from "./UrduAssets";

/**
 * The Urdu page, drawn on the editor canvas.
 *
 * Stands in for StoryLayer when a page is in Urdu mode; the two are never
 * mounted together, so the Hindi/English render path executes exactly the
 * instructions it did before Urdu existed.
 *
 * All composition and drawing lives in drawUrduPage, which the PDF export
 * calls too. This component only decodes the page's photographs and hands the
 * work over — deliberately, because the export builds its own 2D canvas and
 * every preview-vs-PDF bug in this repo has come from one path being updated
 * and the other left behind.
 *
 * Everything is painted by ONE Konva.Shape with a custom sceneFunc rather than
 * per-line Konva.Text nodes: it draws with the exact calls the standalone
 * harness verified, and one shape per page is also what keeps the canvas
 * responsive — per-line Konva shapes are a measured cost here.
 */

export type UrduStoryLayerProps = {
  stories: StoryFrame[];
  /** Canvas units per inch. The editor canvas draws in points, so 72. */
  pointsPerInch: number;
  /** Image URL per story id, exactly as the Hindi layer receives it. */
  imageSourcesByStoryId?: Record<string, string>;
  layoutId?: string;
  /** Front reserves the masthead band; inside reserves the thin folio. */
  pageKind?: "front" | "inside";
};

export const UrduStoryLayer = memo(function UrduStoryLayer({
  stories,
  pointsPerInch,
  imageSourcesByStoryId,
  layoutId,
  pageKind,
}: UrduStoryLayerProps) {
  /**
   * Decode the page's photographs into elements the canvas can draw.
   *
   * The canvas hands this layer image URLs, not elements. The composer needs
   * each picture's real aspect ratio before it can place it, so composition
   * waits on the load rather than guessing a ratio and re-flowing the copy
   * under the reader once the true one arrives.
   */
  const [loaded, setLoaded] = useState<Record<string, HTMLImageElement>>({});
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    waitForUrduFonts().then(() => {
      if (!cancelled) setFontsReady(true);
    }).catch((error) => console.error("Urdu preview fonts:", error));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const pending = Object.entries(imageSourcesByStoryId ?? {}).filter(([, url]) => url);

    Promise.all(
      pending.map(
        async ([id, url]) => [id, await loadUrduImage(url)] as const,
      ),
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, HTMLImageElement> = {};
      for (const [id, img] of entries) if (img) next[id] = img;
      setLoaded(next);
    });

    return () => {
      cancelled = true;
    };
  }, [imageSourcesByStoryId]);

  const composed = useMemo(
    () => fontsReady ? composeUrduPage({ stories, pointsPerInch, images: loaded, layoutId, pageKind }) : null,
    [stories, pointsPerInch, loaded, layoutId, pageKind, fontsReady],
  );

  if (!composed) return null;

  return (
    <Shape
      listening={false}
      /* Konva cannot derive bounds for a custom sceneFunc and reported this
         node as 0x0. It still drew, but a zero-size node is a standing
         invitation for the renderer to cull it; give it the page's extent. */
      x={0}
      y={0}
      width={composed.pageWidthPx}
      height={composed.pageHeightPx}
      sceneFunc={(context: Konva.Context) => {
        paintUrduPage(context._context, composed);
      }}
    />
  );
});
