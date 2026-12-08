import { SHABD_PAGE2_SLOTS, SHABD_PAGE2_COLORS as C } from "./ShabdPage2Geometry";

const SOURCES = { header: "/shabd-today-page2/header.png", footer: "/shabd-today-page2/footer.png" } as const;
export type ShabdPage2Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<ShabdPage2Artwork> | undefined;
export function loadShabdPage2Artwork(): Promise<ShabdPage2Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image] as const;
  })).then(rows => Object.fromEntries(rows));
}
/** Source furniture is separate from article text and photos. Publisher header
 * rendering can replace the upper band without changing any article frame. */
export function drawShabdPage2Chrome(ctx: CanvasRenderingContext2D, images: ShabdPage2Artwork, pageNumber: number, date: string) {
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
export function drawShabdPage2StoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, hasSubheadline: boolean) {
  const slot = SHABD_PAGE2_SLOTS.find(slot => slot.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  if (number === 1 && hasSubheadline) { ctx.fillStyle = C.yellow; ctx.fillRect(17.29, 134, 558.51, 20.8); }
  if (number === 2) { ctx.strokeStyle = C.border; ctx.lineWidth = 1.996; ctx.strokeRect(589.69, 82.86, 326.35, 559.5); }
  if (number === 7 && hasSubheadline) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(250.8, 1120, 3.8, 0, Math.PI * 2); ctx.fill(); }
  if (number === 9) { ctx.fillStyle = C.yellow; ctx.fillRect(473.62, 1366.5, 444.41, 20.8); }
  ctx.restore();
}
