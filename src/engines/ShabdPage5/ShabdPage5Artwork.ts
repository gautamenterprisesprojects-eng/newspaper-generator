import { SHABD_PAGE5_SLOTS, SHABD_PAGE5_PANELS as P, SHABD_PAGE5_COLORS as C } from "./ShabdPage5Geometry";

const SOURCES = { header: "/shabd-today-page5/header.png", footer: "/shabd-today-page5/footer.png", briefLabel: "/shabd-today-page5/brief-label.png" } as const;
export type ShabdPage5Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<ShabdPage5Artwork> | undefined;
export function loadShabdPage5Artwork(): Promise<ShabdPage5Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image] as const;
  })).then(rows => Object.fromEntries(rows));
}
/** Source furniture is separate from article text and photos. Publisher header
 * rendering can replace the upper band without changing any article frame. */
export function drawShabdPage5Chrome(ctx: CanvasRenderingContext2D, images: ShabdPage5Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, 14.173228, 16.06, 907.086614, 56.69);
  if (images.footer) ctx.drawImage(images.footer, 14.173228, 1480.98, 907.08, 7.21);
  if (images.briefLabel) ctx.drawImage(images.briefLabel, 14.93, 82.377, 164.195, 20.870);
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
export function drawShabdPage5StoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, hasSubheadline: boolean) {
  const slot = SHABD_PAGE5_SLOTS.find(slot => slot.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  const panel = (p: { x: number; y: number; width: number; height: number }, fill: string) => { ctx.fillStyle = fill; ctx.fillRect(p.x, p.y, p.width, p.height); };
  if ([1, 2].includes(number)) {
    panel(slot, C.rail); ctx.strokeStyle = C.border; ctx.lineWidth = .975;
    const y = number === 1 ? 163.082 : 759.718;
    ctx.beginPath(); ctx.moveTo(24.412, y); ctx.lineTo(169.922, y); ctx.stroke();
  }
  if (number === 3) panel(P.lead, C.grey);
  if (number === 4) panel(P.company, C.beige);
  if (number === 6) {
    panel(P.comparison, C.grey); panel(P.bullets, C.paper);
    ctx.fillStyle = C.ink;
    for (let index = 0; index < 5; index++) { ctx.beginPath(); ctx.arc(741, 1052 + index * 26, 2.7, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

/** Draw after the photograph, matching the source's intentional overlap. */
export function drawShabdPage5Overlay(ctx: CanvasRenderingContext2D, number: number, width: number, height: number) {
  if (number !== 5) return;
  const slot = SHABD_PAGE5_SLOTS.find(s => s.number === number)!;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  ctx.fillStyle = C.blue; ctx.fillRect(P.planning.x, P.planning.y, P.planning.width, P.planning.height); ctx.restore();
}
