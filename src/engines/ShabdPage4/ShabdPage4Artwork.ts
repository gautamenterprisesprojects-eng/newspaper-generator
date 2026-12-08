import { SHABD_PAGE4_SLOTS, SHABD_PAGE4_FURNITURE, SHABD_PAGE4_COLORS as C } from "./ShabdPage4Geometry";

const SOURCES = { header: "/shabd-today-page4/header.png", footer: "/shabd-today-page4/footer.png", thoughtLabel: "/shabd-today-page4/thought-label.png", bottom: "/shabd-today-page4/bottom-features.png" } as const;
export type ShabdPage4Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let cachedArtwork: ShabdPage4Artwork = {};
export const getShabdPage4Artwork = () => cachedArtwork;
let artworkPromise: Promise<ShabdPage4Artwork> | undefined;
export function loadShabdPage4Artwork(): Promise<ShabdPage4Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image] as const;
  })).then(rows => cachedArtwork = Object.fromEntries(rows));
}
/** Source furniture is separate from article text and photos. Publisher header
 * rendering can replace the upper band without changing any article frame. */
export function drawShabdPage4Chrome(ctx: CanvasRenderingContext2D, images: ShabdPage4Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, 14.173228, 16.06, 907.086614, 56.69);
  if (images.footer) ctx.drawImage(images.footer, 14.173228, 1480.98, 907.08, 7.21);
  if (images.bottom) {
    const f = SHABD_PAGE4_FURNITURE.bottom;
    ctx.drawImage(images.bottom, f.x, f.y, f.width, f.height);
  }
  ctx.strokeStyle = C.ink; ctx.lineWidth = .971;
  ctx.beginPath(); ctx.moveTo(658.318, 365.287); ctx.lineTo(658.318, 1058.651); ctx.stroke();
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
export function drawShabdPage4StoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, artwork: ShabdPage4Artwork) {
  const slot = SHABD_PAGE4_SLOTS.find(slot => slot.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  if (number === 1) {
    ctx.strokeStyle = C.ink; ctx.lineWidth = .971;
    ctx.strokeRect(15.785, 82.228, 903.701, 276.182);
    // The source's side borders are interrupted through the text area.
    ctx.fillStyle = C.paper; ctx.fillRect(15.294, 137.214, 8.357, 184.32); ctx.fillRect(909.66, 135.294, 10.311, 184.32);
    ctx.fillStyle = C.grey; ctx.fillRect(244.414, 91.777, 665.796, 53.462);
    if (artwork.thoughtLabel) { const f = SHABD_PAGE4_FURNITURE.thoughtLabel; ctx.drawImage(artwork.thoughtLabel, f.x, f.y, f.width, f.height); }
  }
  if (number === 3) { ctx.fillStyle = C.peach; ctx.fillRect(664.229, 367.614, 255.742, 69.120); }
  if (number === 4) { ctx.strokeStyle = C.ink; ctx.lineWidth = .971; ctx.strokeRect(15.785, 886.516, 636.478, 171.834); }
  if ([2, 3].includes(number)) {
    ctx.strokeStyle = C.ink; ctx.lineWidth = .485;
    const x = number === 2 ? 16.619 : 664.823, y = number === 2 ? 427.393 : 450.432;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(number === 2 ? 133.125 : 785.727, y); ctx.stroke();
  }
  ctx.restore();
}
