import { SWADESH_PAGE4_SLOTS, SWADESH_PAGE4_COLORS as C, PAGE4_RAIL_ROWS, mm } from "./SwadeshPage4Geometry";

const SOURCES: Record<string, string> = { header: "/swadesh-jyoti-page4/header.png", press: "/swadesh-jyoti-page4/press-strip.png", legal: "/swadesh-jyoti-page4/legal-label.png", badge: "/swadesh-jyoti-page4/special-badge.png", sun: "/swadesh-jyoti-page4/sun-moon.png",
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`zodiac${i}`, `/swadesh-jyoti-page4/zodiac-${i + 1}.png`])) };
export type SwadeshPage4Artwork = Record<string, CanvasImageSource | undefined>;
let artworkPromise: Promise<SwadeshPage4Artwork> | undefined;
export function loadSwadeshPage4Artwork(): Promise<SwadeshPage4Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image];
  })).then(entries => Object.fromEntries(entries));
}
export function drawSwadeshPage4Chrome(ctx: CanvasRenderingContext2D, artwork: SwadeshPage4Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (artwork.header) ctx.drawImage(artwork.header, mm(5.33), mm(4.85), mm(324.85), mm(28.07));
  ctx.fillStyle = C.ink; ctx.textBaseline = "top"; ctx.textAlign = "right";
  ctx.font = 'bold 24.48px Arial, sans-serif'; ctx.fillText(String(pageNumber).padStart(2, "0"), mm(329.67), mm(11.56));
  ctx.font = 'bold 11.7px "Cliff Noto Sans Devanagari", sans-serif'; ctx.fillText(date || "भोपाल", mm(318.3), mm(15.4), mm(42.8));
  ctx.strokeStyle = C.ink; ctx.lineWidth = .4; ctx.beginPath(); ctx.moveTo(mm(320), mm(12)); ctx.lineTo(mm(320), mm(20.7)); ctx.stroke();
  if (artwork.press) ctx.drawImage(artwork.press, mm(5), mm(516.08), mm(325.1), mm(3.88));
  ctx.restore();
}
const zodiacRects = [
  [252.57,317.74,11.71,10.69],[253.39,334.26,10.95,10.82],[253.37,350.29,10.44,9.94],
  [253.17,366.92,11.2,9.88],[253,382.69,11.21,11.33],[253.16,398.92,11.58,11.07],
  [252.87,415.18,10.95,10.69],[253.18,432.22,11.21,10.25],[252.28,447.33,11.47,12.16],
  [252.58,464.23,11.46,11.02],[253.01,480.43,10.95,10.69],[252.39,496.93,11.71,10.32],
] as const;
export function drawSwadeshPage4Artwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, artwork: SwadeshPage4Artwork) {
  const slot = SWADESH_PAGE4_SLOTS.find(s => s.number === number); if (!slot) return;
  ctx.save(); ctx.scale(width / mm(slot.width), height / mm(slot.height)); ctx.translate(-mm(slot.x), -mm(slot.y));
  const rect = (x: number, y: number, w: number, h: number, fill: string) => { ctx.fillStyle = fill; ctx.fillRect(mm(x), mm(y), mm(w), mm(h)); };
  const line = (x1: number, y: number, x2: number, color: string = C.ink, stroke = .5) => { ctx.strokeStyle = color; ctx.lineWidth = stroke; ctx.beginPath(); ctx.moveTo(mm(x1), mm(y)); ctx.lineTo(mm(x2), mm(y)); ctx.stroke(); };
  if (number === 1) {
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(mm(5.18), mm(37.68), mm(77.89), mm(209.14));
    if (artwork.legal) ctx.drawImage(artwork.legal, mm(5.65), mm(37.92), mm(24.72), mm(28.32));
    if (artwork.badge) ctx.drawImage(artwork.badge, mm(32.84), mm(134.13), mm(20.09), mm(19.97));
  }
  if (number === 2) { rect(87.25,146,79.9,53.72,C.ice); rect(280,61.82,50,137.89,C.ice); line(87.25,65.95,130.57); }
  if (number === 3) line(5,289.08,41.62);
  if (number === 4) line(87.25,264.74,123.62);
  if (number === 6) { rect(5,383,44.3,27,C.cyan); line(5,414.85,49.55); }
  if (number === 7) {
    ctx.strokeStyle = C.blue; ctx.lineWidth = 1; ctx.strokeRect(mm(251.6),mm(262.16),mm(78.57),mm(251.36));
    rect(255.74,260.47,71.19,8.23,C.orange); rect(252.42,306.46,77.44,.38,"#808284");
    rect(251.6,316.63,13.65,196.51,C.zodiac);
    if (artwork.sun) ctx.drawImage(artwork.sun,mm(265),mm(308),mm(10.2),mm(8.4));
    for (let i = 0; i < 12; i++) {
      line(252.2,PAGE4_RAIL_ROWS[i],329.85,C.ink,.4);
      const [x,y,w,h] = zodiacRects[i];
      if (artwork[`zodiac${i}`]) ctx.drawImage(artwork[`zodiac${i}`]!,mm(x),mm(y),mm(w),mm(h));
    }
  }
  ctx.restore();
}
