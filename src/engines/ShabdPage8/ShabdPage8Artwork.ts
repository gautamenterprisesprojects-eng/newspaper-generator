import { SHABD_PAGE8_SLOTS, SHABD_PAGE8_PANELS as P, SHABD_PAGE8_COLORS as C } from "./ShabdPage8Geometry";

const SOURCES = { header: "/shabd-today-page8/header.png", footer: "/shabd-today-page8/footer.png", briefLabel: "/shabd-today-page8/brief-label.png" } as const;
export type ShabdPage8Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<ShabdPage8Artwork> | undefined;
export function loadShabdPage8Artwork(): Promise<ShabdPage8Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image] as const;
  })).then(rows => Object.fromEntries(rows));
}
/** Source furniture is separate from article text and photos. Publisher header
 * rendering can replace the upper band without changing any article frame. */
export function drawShabdPage8Chrome(ctx: CanvasRenderingContext2D, images: ShabdPage8Artwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, 14.173228, 16.06, 907.086614, 56.69);
  if (images.footer) ctx.drawImage(images.footer, 14.173228, 1480.98, 907.08, 7.21);
  if (images.briefLabel) ctx.drawImage(images.briefLabel, 15.916, 80.612, 163.977, 20.676);
  ctx.strokeStyle=C.border;
  for(const [x,y,width,lineWidth] of [[14.17,1478.56,907.08,.509],[15.918,1479.105,904.39,.497]]){
    ctx.lineWidth=lineWidth;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+width,y);ctx.stroke();
  }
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
export function drawShabdPage8StoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, hasSubheadline: boolean) {
  const slot = SHABD_PAGE8_SLOTS.find(slot => slot.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  const panel = (p: { x: number; y: number; width: number; height: number }, fill: string) => { ctx.fillStyle = fill; ctx.fillRect(p.x, p.y, p.width, p.height); };
  if(number===1||number===2)panel(slot,C.rail);
  if(number===3)panel(P.lead,C.rail);
  if(number===5)panel(P.case,C.pink);
  if(number===9){const p=P.brief;ctx.strokeStyle=C.ink;ctx.lineWidth=.976017;ctx.strokeRect(p.x,p.y,p.width,p.height);}
  ctx.restore();
}

/** The source portrait has a separate 0.293 pt rule, offset slightly from its bitmap. */
export function drawShabdPage8PhotoBorder(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const slot=SHABD_PAGE8_SLOTS[5],p=P.photoBorder;
  ctx.save();ctx.scale(width/slot.width,height/slot.height);ctx.translate(-slot.x,-slot.y);
  ctx.strokeStyle=C.ink;ctx.lineWidth=.293;
  ctx.strokeRect(p.x,p.y,p.width,p.height);ctx.restore();
}

