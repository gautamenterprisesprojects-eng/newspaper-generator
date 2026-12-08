import { SHABD_PAGE7_SLOTS, SHABD_PAGE7_PANELS as P, SHABD_PAGE7_COLORS as C } from "./ShabdPage7Geometry";

const SOURCES = { header: "/shabd-today-page7/header.png", footer: "/shabd-today-page7/footer.png", briefLabel: "/shabd-today-page7/brief-label.png", printBar: "/shabd-today-page7/print-bar.png" } as const;
export type ShabdPage7Artwork = Partial<Record<keyof typeof SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<ShabdPage7Artwork> | undefined;
export function loadShabdPage7Artwork(): Promise<ShabdPage7Artwork> {
  return artworkPromise ??= Promise.all(Object.entries(SOURCES).map(async ([key, source]) => {
    const image = new Image(); image.src = source; await image.decode(); return [key, image] as const;
  })).then(rows => Object.fromEntries(rows));
}
/** Source furniture is separate from article text and photos. Publisher header
 * rendering can replace the upper band without changing any article frame. */
export function drawShabdPage7Chrome(ctx: CanvasRenderingContext2D, images: ShabdPage7Artwork, pageNumber: number, date: string, publicationName = "शब्द टुडे", edition = "") {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, 14.173228, 16.06, 907.086614, 56.69);
  if (images.footer) ctx.drawImage(images.footer, 14.173228, 1480.98, 907.08, 7.21);
  if (images.briefLabel) ctx.drawImage(images.briefLabel, 16.538, 82.057, 163.812, 19.961);
  if(images.printBar)ctx.drawImage(images.printBar,16.538,1434.456,903.442,6.648);
  ctx.strokeStyle=C.ink;ctx.lineWidth=.841;ctx.strokeRect(P.imprint.x,P.imprint.y,P.imprint.width,P.imprint.height);
  ctx.textAlign="center";ctx.textBaseline="top";ctx.fillStyle=C.ink;
  ctx.font='12px "Cliff Noto Serif Devanagari", serif';
  ctx.fillText([publicationName,edition].filter(Boolean).join(" | "),467.715,1445.5,880);
  ctx.fillText([date,String(pageNumber).padStart(2,"0")].filter(Boolean).join(" | "),467.715,1461.5,880);
  ctx.strokeStyle=C.border;ctx.lineWidth=.509;ctx.beginPath();ctx.moveTo(14.17,1478.56);ctx.lineTo(921.25,1478.56);ctx.stroke();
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
export function drawShabdPage7StoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, hasSubheadline: boolean) {
  const slot = SHABD_PAGE7_SLOTS.find(slot => slot.number === number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / slot.width, height / slot.height); ctx.translate(-slot.x, -slot.y);
  const panel = (p: { x: number; y: number; width: number; height: number }, fill: string) => { ctx.fillStyle = fill; ctx.fillRect(p.x, p.y, p.width, p.height); };
  if(number===1||number===2)panel(slot,C.rail);
  if(number===3)panel(P.pink,C.pink);
  if(number===4)panel(P.banner,C.magenta);
  if(number===6)panel(P.yellow,C.yellow);
  if(number===7||number===8) {
    const p=number===7?P.analysis:P.bottom;
    ctx.strokeStyle=C.ink;ctx.lineWidth=.958;ctx.strokeRect(p.x,p.y,p.width,p.height);
  }
  ctx.restore();
}

