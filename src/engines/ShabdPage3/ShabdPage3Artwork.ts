import { SHABD_PAGE3_SLOTS, SHABD_PAGE3_COLORS as C } from "./ShabdPage3Geometry";

const SOURCES = { header: "/shabd-today-page3/header.png", footer: "/shabd-today-page3/footer.png" } as const;
export type ShabdPage3Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<ShabdPage3Artwork> | undefined;
export function loadShabdPage3Artwork(): Promise<ShabdPage3Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image] as const;
  })).then(rows => Object.fromEntries(rows));
}
/** Source furniture is separate from article text and photos. Publisher header
 * rendering can replace the upper band without changing any article frame. */
export function drawShabdPage3Chrome(ctx: CanvasRenderingContext2D, images: ShabdPage3Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, 14.173228, 16.06, 907.086614, 56.69);
  if (images.footer) ctx.drawImage(images.footer, 14.173228, 1480.98, 907.08, 7.21);
  // The original publication logo and section title remain artwork. The folio
  // is live, so a generated issue never inherits the source PDF's date/number.
  ctx.fillStyle = C.paper; ctx.fillRect(775, 16.06, 102.3, 49.5);
  ctx.fillStyle = C.red; ctx.fillRect(883.33, 15.06, 38.1, 56.69);
  ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.fillStyle = C.ink;
  ctx.font = 'bold 16px "Cliff Noto Sans Devanagari", sans-serif'; ctx.fillText("रायपुर", 875, 22, 98);
  ctx.font = '10px "Cliff Noto Sans Devanagari", sans-serif'; ctx.fillText(date, 875, 51, 98);
  ctx.textAlign = "center"; ctx.fillStyle = C.paper; ctx.font = "bold 28.46px Arial, sans-serif";
  ctx.fillText(String(pageNumber).padStart(2, "0"), 902.38, 30.5);
  ctx.restore();
}
export function drawShabdPage3StoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, hasSubheadline: boolean) {
  const slot = SHABD_PAGE3_SLOTS.find(slot => slot.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  ctx.fillStyle = C.yellow;
  if (number === 2 && hasSubheadline) ctx.fillRect(570.70, 140.36, 347.90, 19.64);
  if (number === 5 && hasSubheadline) ctx.fillRect(590.60, 669.80, 328.00, 19.64);
  if (number === 7) ctx.fillRect(248.71, 1008.54, 441.97, 19.64);
  if (number === 8) { ctx.fillStyle = C.green; ctx.fillRect(slot.x, slot.y, slot.width, slot.height); }
  if ([3, 6].includes(number)) {
    ctx.strokeStyle = "#8A8C8E"; ctx.lineWidth = .295;
    const y = number === 3 ? 637.41 : 1128.91;
    ctx.beginPath(); ctx.moveTo(24.75, y); ctx.lineTo(230.86, y); ctx.stroke();
  }
  ctx.restore();
}
