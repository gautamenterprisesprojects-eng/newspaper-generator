import { SWADESH_PAGE6_SLOTS, SWADESH_PAGE6_COLORS as C, mm } from "./SwadeshPage6Geometry";

const SOURCES = { header: "/swadesh-jyoti-page6/header.png", press: "/swadesh-jyoti-page6/press-strip.png", editorial: "/swadesh-jyoti-page6/editorial-label.png", flame: "/swadesh-jyoti-page6/flame.png", quote: "/swadesh-jyoti-page6/quote-rule.png", kalash: "/swadesh-jyoti-page6/kalash.png", bodh: "/swadesh-jyoti-page6/bodh.png" } as const;
export type SwadeshPage6Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<SwadeshPage6Artwork> | undefined;
export function loadSwadeshPage6Artwork(): Promise<SwadeshPage6Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, src]) => {
    const image = new Image(); image.src = src; await image.decode(); return [key, image] as const;
  })).then(entries => Object.fromEntries(entries));
}
export function drawSwadeshPage6Chrome(ctx: CanvasRenderingContext2D, images: SwadeshPage6Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, mm(4.98), mm(4.68), mm(325.15), mm(25.03));
  ctx.fillStyle = C.ink; ctx.textBaseline = "top"; ctx.textAlign = "right";
  ctx.font = 'bold 24.48px Arial, sans-serif'; ctx.fillText(String(pageNumber).padStart(2, "0"), mm(329.19), mm(15.47));
  ctx.font = 'bold 11.7px "Cliff Noto Sans Devanagari", sans-serif'; ctx.fillText(date || "भोपाल", mm(318.5), mm(18.21), mm(47.5));
  ctx.strokeStyle = C.ink; ctx.lineWidth = .4; ctx.beginPath(); ctx.moveTo(mm(320.5), mm(15.5)); ctx.lineTo(mm(320.5), mm(24)); ctx.stroke();
  ctx.lineWidth = .4; ctx.setLineDash([1, 2]); ctx.beginPath();
  ctx.moveTo(mm(84.96), mm(29.83)); ctx.lineTo(mm(84.96), mm(517));
  ctx.moveTo(mm(234.88), mm(276.76)); ctx.lineTo(mm(234.88), mm(525)); ctx.stroke(); ctx.setLineDash([]);
  if (images.press) ctx.drawImage(images.press, mm(4.9), mm(514.8), mm(325.2), mm(5.4));
  ctx.restore();
}
export function drawSwadeshPage6Artwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, images: SwadeshPage6Artwork) {
  const slot = SWADESH_PAGE6_SLOTS.find(s => s.number === number); if (!slot) return;
  ctx.save(); ctx.scale(width / mm(slot.width), height / mm(slot.height)); ctx.translate(-mm(slot.x), -mm(slot.y));
  const rect = (x: number, y: number, w: number, h: number, fill: string) => { ctx.fillStyle = fill; ctx.fillRect(mm(x), mm(y), mm(w), mm(h)); };
  const line = (x1: number, y1: number, x2: number, y2: number, strokeWidth = .5) => { ctx.strokeStyle = C.ink; ctx.lineWidth = strokeWidth; ctx.beginPath(); ctx.moveTo(mm(x1), mm(y1)); ctx.lineTo(mm(x2), mm(y2)); ctx.stroke(); };
  const image = (source: CanvasImageSource | undefined, x: number, y: number, w: number, h: number) => { if (source) ctx.drawImage(source, mm(x), mm(y), mm(w), mm(h)); };
  if (number === 1) {
    rect(4.94, 29.77, 78.39, 11.23, C.peach);
    image(images.flame, 5.83, 29.85, 7.27, 10.22);
    line(5.12, 41.65, 82.84, 41.65, 1);
    image(images.editorial, 4.94, 42.58, 78.23, 10.54);
    image(images.quote, 5.11, 148.59, 36.61, 6.12);
    line(5, 203.98, 42.12, 203.98, 1);
  }
  if (number === 2) { line(87.18, 45.36, 329.65, 45.36, .4); rect(87.25, 271.34, 242.55, 4.08, C.footnote); }
  if (number === 5 || number === 6) {
    const kalash = number === 5, top = kalash ? 344.03 : 448.71;
    line(kalash ? 5.18 : 5.4, top, 83.07, top, 1);
    image(kalash ? images.kalash : images.bodh, kalash ? 5.97 : 5.07, kalash ? 345.37 : 450.19, kalash ? 17.02 : 19.33, kalash ? 19.46 : 19.1);
    rect(kalash ? 53.58 : 49.58, kalash ? 348.97 : 453.25, kalash ? 29.67 : 33.67, 2.12, C.gray);
    rect(kalash ? 24.28 : 24.46, kalash ? 346.2 : 450.07, kalash ? 29.2 : 24.66, 9.57, C.red);
    ctx.font = 'bold 20.8px "Cliff Noto Sans Devanagari", sans-serif'; ctx.fillStyle = C.paper; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(kalash ? "अमृत कलश" : "बोध कथा", mm(kalash ? 38.88 : 36.79), mm(kalash ? 347.3 : 451.2), mm(kalash ? 27 : 22.5));
  }
  ctx.restore();
}
