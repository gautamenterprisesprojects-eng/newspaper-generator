import type { PageMaster, PageType } from "@/types/page";
import type { ResolvedPageHeader } from "@/types/header";
import { getHeaderBandHeight, resolveHeaderKind } from "./HeaderGeometry";

/** The eight measured layouts retain their article geometry and reserve their
 * own header band. Only that band uses the publisher's normal header system. */
export function getReferencePublisherHeaderPlacement(master: PageMaster, pageType: PageType, resolved: ResolvedPageHeader | null) {
  const bodyTop = master.contentY * 72;
  const top = 5 * 72 / 25.4;
  const bottom = bodyTop - 1.5 * 72 / 25.4;
  const kind = resolved?.header.kind ?? resolveHeaderKind(pageType);
  const nativeTop = kind === "front" ? master.contentX * 72 : 0;
  const nativeBottomGap = kind === "front" ? .05 * 72 : 0;
  const height = resolved?.header.height ?? getHeaderBandHeight(kind);
  const nativeHeight = Math.max(1, height - nativeTop - nativeBottomGap);
  const available = Math.max(1, bottom - top);
  const scaleY = Math.min(1, available / nativeHeight);
  return { bodyTop, top, bottom, scaleY,
    y: top + (available - nativeHeight * scaleY) / 2 - nativeTop * scaleY,
    width: master.width * 72, height: master.height * 72 };
}

/** A publisher without an uploaded header gets their own name, never the
 * reference newspaper's brand. Shared by the editor and print export. */
export function drawReferencePublisherFallback(ctx: CanvasRenderingContext2D, master: PageMaster, pageType: PageType,
  name: string, date: string, pageNumber: number, section: string) {
  const frame = getReferencePublisherHeaderPlacement(master, pageType, null);
  const x = master.contentX * 72, width = master.contentWidth * 72;
  ctx.save(); ctx.fillStyle = "#231F20"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `bold ${pageType === "front" ? 36 : 23}px "Cliff Noto Sans Devanagari", sans-serif`;
  ctx.fillText(name, x + width / 2, frame.top + (frame.bottom - frame.top) * .4, width);
  ctx.font = '11px "Cliff Noto Sans Devanagari", sans-serif';
  ctx.fillText([section, date, String(pageNumber).padStart(2, "0")].filter(Boolean).join("  |  "), x + width / 2, frame.bottom - 10, width);
  ctx.strokeStyle = "#231F20"; ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(x, frame.bottom); ctx.lineTo(x + width, frame.bottom); ctx.stroke(); ctx.restore();
}
