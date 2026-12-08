import { SWADESH_PAGE3_SLOTS, SWADESH_PAGE3_COLORS as C, mm } from "./SwadeshPage3Geometry";

const SOURCES = { header: "/swadesh-jyoti-page3/header.png", press: "/swadesh-jyoti-page3/press-strip.png", ribbon: "/swadesh-jyoti-page3/ribbon.png", badge: "/swadesh-jyoti-page3/special-badge.png" } as const;
export type SwadeshPage3Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<SwadeshPage3Artwork> | undefined;
export function loadSwadeshPage3Artwork(): Promise<SwadeshPage3Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, src]) => {
    const image = new Image(); image.src = src; await image.decode(); return [key, image] as const;
  })).then(entries => Object.fromEntries(entries));
}
export function drawSwadeshPage3Chrome(ctx: CanvasRenderingContext2D, images: SwadeshPage3Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, mm(5), mm(5.31), mm(325.11), mm(27.81));
  ctx.fillStyle = C.ink; ctx.textBaseline = "top";
  ctx.textAlign = "right"; ctx.font = 'bold 24.48px Arial, sans-serif';
  ctx.fillText(String(pageNumber).padStart(2, "0"), mm(327.92), mm(13.02));
  ctx.font = 'bold 11.7px "Cliff Noto Sans Devanagari", sans-serif';
  ctx.fillText(date || "भोपाल", mm(317.4), mm(15.76), mm(42.77));
  ctx.strokeStyle = C.ink; ctx.lineWidth = .4; ctx.beginPath();
  ctx.moveTo(mm(319), mm(13)); ctx.lineTo(mm(319), mm(21.48)); ctx.stroke();
  if (images.press) ctx.drawImage(images.press, mm(4.97), mm(515.77), mm(325.09), mm(4.23));
  ctx.restore();
}

/** Millimetre positions are absolute in the PDF; each package is independently scalable. */
export function drawSwadeshPage3Artwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, images: SwadeshPage3Artwork, hasImage: boolean, afterPhoto = false) {
  const slot = SWADESH_PAGE3_SLOTS.find(s => s.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / mm(slot.width), height / mm(slot.height)); ctx.translate(-mm(slot.x), -mm(slot.y));
  const rect = (x: number, y: number, w: number, h: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(mm(x), mm(y), mm(w), mm(h)); };
  const line = (x1: number, y1: number, x2: number, y2: number, color = C.ink, strokeWidth = .5) => {
    ctx.strokeStyle = color; ctx.lineWidth = strokeWidth; ctx.beginPath(); ctx.moveTo(mm(x1), mm(y1)); ctx.lineTo(mm(x2), mm(y2)); ctx.stroke();
  };
  if (!afterPhoto) {
    if (number === 1) {
      line(5, hasImage ? 114.63 : 81.63, 41.46, hasImage ? 114.63 : 81.63);
      rect(5, hasImage ? 92.2 : 59.2, 1.8, 1.8, C.red);
    }
    if (number === 2) {
      rect(128.38, 37.6, 201.62, 8.61, C.sand);
      rect(128.38, 106.54, 95.62, 7.83, C.cyan);
      line(128.38, 118.69, 173.79, 118.69);
    }
    if (number === 3) {
      rect(5, 159.25, 58.43, 31.53, C.cyan);
      rect(5, 301.27, 201.63, 36.25, C.cream);
      rect(5, 291.22, 201.63, 9.52, C.deepRed);
      line(5, 203.89, 41.33, 203.89);
    }
    if (number === 4) {
      rect(251.75, 298.76, 78.25, 38.63, C.ice);
      line(210.62, hasImage ? 272.85 : 210.75, 247.08, hasImage ? 272.85 : 210.75);
      rect(210.62, hasImage ? 247.1 : 185, 2, 2, C.red);
    }
    if (number === 5) line(5, 410.79, 41.62, 410.79);
    if (number === 6) {
      if (images.ribbon) ctx.drawImage(images.ribbon, mm(87.25), mm(341.5), mm(242.05), mm(10.09));
      ctx.fillStyle = C.paper; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.font = 'bold 17.54px "Cliff Noto Sans Devanagari", sans-serif'; ctx.fillText("मंजूरी", mm(109.2), mm(343.85), mm(22));
      line(121.27, 353.5, 121.27, 369.2, C.ink, .4);
      line(121.27, 369.2, 126.43, 372.5, C.ink, .4);
      line(126.43, 372.5, 126.43, 384.5, C.ink, .4);
      line(87.25, 390.51, 128.97, 390.51);
      ctx.strokeStyle = C.yellow; ctx.lineWidth = 4;
      ctx.strokeRect(mm(273.85), mm(387.28), mm(55.44), mm(123.9));
      ctx.lineWidth = 1; ctx.strokeRect(mm(180.98), mm(439.75), mm(88.02), mm(59.79));
    }
  } else {
    // These source panels intentionally mask a small part of their photographs.
    if (number === 3) {
      rect(87.25, 269, 78.25, 7, C.gray);
      if (images.badge) ctx.drawImage(images.badge, mm(22.39), mm(229.58), mm(19.81), mm(19.63));
    }
    if (number === 5) rect(5, 366, 24.19, 40.31, C.gray);
  }
  ctx.restore();
}
