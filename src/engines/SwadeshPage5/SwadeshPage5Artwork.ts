import { SWADESH_PAGE5_SLOTS, SWADESH_PAGE5_COLORS as C, mm } from "./SwadeshPage5Geometry";

const SOURCES = { header: "/swadesh-jyoti-page5/header.png", press: "/swadesh-jyoti-page5/press-strip.png" } as const;
export type SwadeshPage5Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<SwadeshPage5Artwork> | undefined;
export function loadSwadeshPage5Artwork(): Promise<SwadeshPage5Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, src]) => {
    const image = new Image(); image.src = src; await image.decode(); return [key, image] as const;
  })).then(entries => Object.fromEntries(entries));
}
export function drawSwadeshPage5Chrome(ctx: CanvasRenderingContext2D, images: SwadeshPage5Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, mm(5.13), mm(5.13), mm(324.86), mm(26.16));
  ctx.fillStyle = C.ink; ctx.textBaseline = "top"; ctx.textAlign = "right";
  ctx.font = 'bold 24.48px Arial, sans-serif';
  ctx.fillText(String(pageNumber).padStart(2, "0"), mm(327.66), mm(13.02));
  ctx.font = 'bold 11.7px "Cliff Noto Sans Devanagari", sans-serif';
  ctx.fillText(date || "भोपाल", mm(317.4), mm(15.76), mm(47.0));
  ctx.strokeStyle = C.ink; ctx.lineWidth = .4; ctx.beginPath();
  ctx.moveTo(mm(319), mm(13)); ctx.lineTo(mm(319), mm(21.48)); ctx.stroke();
  if (images.press) ctx.drawImage(images.press, mm(5), mm(515.77), mm(325.1), mm(4.23));
  ctx.restore();
}
export function drawSwadeshPage5Artwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, _images: SwadeshPage5Artwork, hasImage: boolean, afterPhoto = false) {
  const slot = SWADESH_PAGE5_SLOTS.find(s => s.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / mm(slot.width), height / mm(slot.height)); ctx.translate(-mm(slot.x), -mm(slot.y));
  const rect = (x: number, y: number, w: number, h: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(mm(x), mm(y), mm(w), mm(h)); };
  const line = (x1: number, y1: number, x2: number, y2: number, color: string = C.ink, strokeWidth = .5) => {
    ctx.strokeStyle = color; ctx.lineWidth = strokeWidth; ctx.beginPath(); ctx.moveTo(mm(x1), mm(y1)); ctx.lineTo(mm(x2), mm(y2)); ctx.stroke();
  };
  if (!afterPhoto) {
    if (number === 1) {
      rect(128.33, 66.17, 160.57, 56.9, C.lavender);
      rect(147.85, 58.49, 124.3, 7.43, C.red);
      line(5, 61.89, 45.41, 61.89);
      line(129.79, 103.47, 165.46, 103.47, C.gray, 1);
      line(170.46, 75.25, 206.12, 75.25, C.gray, 1);
      line(170.46, 94.39, 206.12, 94.39, C.gray, 1);
    }
    if (number === 2) {
      line(53.5, 126.74, 53.5, 143.5, C.ink, .4);
      line(53.5, 143.5, 55.4, 143.5, C.ink, .4);
      line(55.4, 143.5, 53.5, 153.5, C.ink, .4);
      line(53.5, 153.5, 53.5, 159.46, C.ink, .4);
      ctx.strokeStyle = C.ink; ctx.lineWidth = .4; ctx.strokeRect(mm(87.32), mm(159.35), mm(36.98), mm(67.81));
      line(5, hasImage ? 224.17 : 163.37, 41.46, hasImage ? 224.17 : 163.37);
    }
    if (number === 4) line(234.24, 151.15, 279.62, 151.15);
    if (number === 7) line(5, hasImage ? 353.99 : 314.19, 41.62, hasImage ? 353.99 : 314.19);
    if (number === 8) line(128.38, 313.42, 163.99, 313.42);
    if (number === 10) {
      line(5, 422.96, 40.92, 422.96);
      line(53.8, 395, 53.8, 410.6, C.ink, .4);
      line(53.8, 410.6, 55.5, 410.6, C.ink, .4);
      line(55.5, 410.6, 53.8, 416.8, C.ink, .4);
      line(53.8, 416.8, 53.8, 419, C.ink, .4);
    }
    if (slot.replacement) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = .6;
      ctx.strokeRect(mm(slot.x + .15), mm(slot.y + .15), mm(slot.width - .3), mm(slot.height - .3));
      if (number === 11) rect(207.48, 389.91, 121.98, 12.45, C.ink);
    }
  }
  ctx.restore();
}
