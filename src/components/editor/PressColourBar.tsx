"use client";

import { useEffect, useState } from "react";
import { Circle, Group, Image as KonvaImage, Rect } from "react-konva";
import { getPressColourBar } from "@/engines/MasterPage/PressColourBarGeometry";
import { getCliffDemo2PrintLineGeometry, isCliffDemo2PrintLineSessionPage } from "@/engines/MasterPage/CliffDemo2PrintLineGeometry";
import { CLIFFDEMO2_PRINT_LINE_IMAGE_SOURCE } from "@/lib/cliffDemo2PrintLineArtwork";
import type { PageMaster } from "@/types/page";
import { POINTS_PER_INCH } from "@/utils/page";

type PressColourBarProps = {
  pageMaster: PageMaster;
  pageNumber?: number;
};

const toPoints = (inches: number) => inches * POINTS_PER_INCH;

/**
 * Draws the press colour control strip at the foot of the sheet.
 *
 * Geometry comes from `getPressColourBarGeometry` rather than being written out
 * here, because the PDF export rasterises its own canvas instead of this layer
 * tree — the two renderers have to read the same numbers or they drift apart.
 */
export function PressColourBar({ pageMaster, pageNumber = 1 }: PressColourBarProps) {
  const printLineEnabled = isCliffDemo2PrintLineSessionPage(pageNumber);
  const [artwork, setArtwork] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!printLineEnabled) return;
    let active = true;
    const image = new window.Image();
    image.onload = () => { if (active) setArtwork(image); };
    image.onerror = () => { if (active) setArtwork(null); };
    image.src = CLIFFDEMO2_PRINT_LINE_IMAGE_SOURCE;
    return () => { active = false; };
  }, [printLineEnabled]);
  const printLine = printLineEnabled ? getCliffDemo2PrintLineGeometry({
    pageWidth: toPoints(pageMaster.width),
    pageHeight: toPoints(pageMaster.height),
    contentX: toPoints(pageMaster.contentX),
    contentWidth: toPoints(pageMaster.contentWidth),
    contentBottom: toPoints(pageMaster.contentY + pageMaster.contentHeight),
  }) : null;
  const { dots, bars } = printLine?.pressBar ?? getPressColourBar({
    pageWidth: toPoints(pageMaster.width),
    pageHeight: toPoints(pageMaster.height),
    contentBottom: toPoints(pageMaster.contentY + pageMaster.contentHeight),
  });

  return (
    <Group listening={false}>
      {printLine ? <Rect name="cliffdemo2-print-line-rule" {...printLine.rule} /> : null}
      {printLine && artwork ? <KonvaImage name="cliffdemo2-print-line" image={artwork} {...printLine.image} /> : null}
      {bars.map((bar, index) => (
        <Rect
          key={`press-bar-${index}`}
          x={bar.x}
          y={bar.y}
          width={bar.width}
          height={bar.height}
          cornerRadius={bar.cornerRadius}
          fill={bar.fill}
        />
      ))}
      {dots.map((dot, index) => (
        <Circle key={`press-dot-${index}`} x={dot.x} y={dot.y} radius={dot.radius} fill={dot.fill} />
      ))}
    </Group>
  );
}
