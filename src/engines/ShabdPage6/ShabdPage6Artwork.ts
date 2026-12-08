import { SHABD_PAGE6_SLOTS, SHABD_PAGE6_PANELS as P, SHABD_PAGE6_COLORS as C } from "./ShabdPage6Geometry";

const SOURCES = { header: "/shabd-today-page6/header.png", footer: "/shabd-today-page6/footer.png" } as const;
export type ShabdPage6Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<ShabdPage6Artwork> | undefined;
export function loadShabdPage6Artwork(): Promise<ShabdPage6Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image] as const;
  })).then(rows => Object.fromEntries(rows));
}
/** Source furniture is separate from article text and photos. Publisher header
 * rendering can replace the upper band without changing any article frame. */
export function drawShabdPage6Chrome(ctx: CanvasRenderingContext2D, images: ShabdPage6Artwork, pageNumber: number, date: string) {
  ctx.save();
  ctx.strokeStyle = C.divider;
  for (const [x, width] of [[162.636, .497], [687.502, .995]]) {
    ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x,82.273); ctx.lineTo(x,1122.856); ctx.stroke();
  }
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
export function drawShabdPage6StoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, hasSubheadline: boolean) {
  const slot = SHABD_PAGE6_SLOTS.find(slot => slot.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  const panel = (p: { x: number; y: number; width: number; height: number }, fill: string) => { ctx.fillStyle = fill; ctx.fillRect(p.x, p.y, p.width, p.height); };
  if (number === 1 || number === 5) {
    ctx.strokeStyle = C.divider; ctx.lineWidth = number === 1 ? .497 : .995;
    const x = number === 1 ? 162.636 : 687.502;
    ctx.beginPath(); ctx.moveTo(x,82.273); ctx.lineTo(x,1122.856); ctx.stroke();
  }
  if (number === 5) { panel(P.right,C.blue); panel(P.rightTitle,C.calloutRed); }
  if (number === 6) {
    panel(P.bottom,C.grey); panel(P.bottomTitle,C.magenta);
    ctx.strokeStyle=C.ink; ctx.lineWidth=.496;
    ctx.strokeRect(15.338,1128.229,903.859,347.135);
  }
  ctx.restore();
}

