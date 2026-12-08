import { BHOPAL_PAGE2_COLORS as C, BHOPAL_PAGE2_SLOTS, mm } from "./BhopalPage2Geometry";

export const BHOPAL_ARTWORK_SOURCES = {
  header: "/bhopal-city-page2/header.png", devotional: "/bhopal-city-page2/devotional.png",
  agenda: "/bhopal-city-page2/day-events.png", press: "/bhopal-city-page2/press-strip.png",
} as const;
export type BhopalArtwork = Partial<Record<keyof typeof BHOPAL_ARTWORK_SOURCES, CanvasImageSource>>;
let artworkPromise: Promise<BhopalArtwork> | undefined;
export function loadBhopalArtwork(): Promise<BhopalArtwork> {
  return artworkPromise ??= Promise.all(Object.entries(BHOPAL_ARTWORK_SOURCES).map(async ([key, src]) => {
    const image = new Image(); image.src = src;
    await image.decode(); return [key, image] as const;
  })).then(entries => Object.fromEntries(entries));
}

export function drawBhopalPageChrome(ctx: CanvasRenderingContext2D, images: BhopalArtwork, pageNumber: number, date: string) {
  ctx.save();
  if (images.header) ctx.drawImage(images.header, mm(5), mm(5.18), mm(325.11), mm(25.71));
  ctx.fillStyle = C.ink; ctx.textBaseline = "top"; ctx.textAlign = "center";
  ctx.font = 'bold 9px "Cliff Noto Sans Devanagari", sans-serif';
  for (const [text,x] of [["06.10",73.5],["05.48",101.2],["32.4",225.4],["19.4",249.5],["156.0",275]] as const) ctx.fillText(text,mm(x),mm(21));
  ctx.font = 'bold 24px Arial, sans-serif'; ctx.textAlign = "right";
  ctx.fillText(String(pageNumber).padStart(2,"0"),mm(329),mm(9));
  ctx.fillStyle = C.paper; ctx.fillRect(mm(281),mm(19.8),mm(48),mm(6.5));
  ctx.fillStyle = C.ink; ctx.font = 'bold 8px "Cliff Noto Sans Devanagari", sans-serif';
  ctx.fillText(date || "भोपाल",mm(329),mm(21),mm(48));
  ctx.strokeStyle = C.ink; ctx.lineWidth = .4; ctx.beginPath(); ctx.moveTo(mm(320.24),mm(10.25)); ctx.lineTo(mm(320.24),mm(16.27)); ctx.stroke();
  if (images.press) ctx.drawImage(images.press,mm(5.09),mm(515.36),mm(325.09),mm(4.35));
  ctx.restore();
}

/** Shared by the interactive article and the 300-dpi export. Local coordinates. */
export function drawBhopalStoryArtwork(ctx: CanvasRenderingContext2D, number: number, width: number, height: number, images: BhopalArtwork) {
  const slot = BHOPAL_PAGE2_SLOTS.find(s=>s.number===number);
  if (!slot) return;
  ctx.save(); ctx.scale(width / mm(slot.width),height / mm(slot.height));
  const rect = (x:number,y:number,w:number,h:number,color:string) => { ctx.fillStyle=color;ctx.fillRect(mm(x),mm(y),mm(w),mm(h)); };
  if (number === 1 && images.devotional) ctx.drawImage(images.devotional,mm(-.18),mm(18.79),mm(41.72),mm(41.61));
  if (number === 2) {
    if(images.agenda) ctx.drawImage(images.agenda,mm(.45),0,mm(40.13),mm(25.71));
    rect(0,27.02,40.93,94.29,C.agenda);
    ctx.fillStyle=C.red;
    for(const y of [31,56,86]){ctx.beginPath();ctx.moveTo(mm(4.1),mm(y-1.6));ctx.lineTo(mm(5.7),mm(y));ctx.lineTo(mm(4.1),mm(y+1.6));ctx.lineTo(mm(2.5),mm(y));ctx.closePath();ctx.fill();}
  }
  if (number === 4 || number === 8 || number === 9) {
    const gradient = ctx.createLinearGradient(0,0,mm(slot.width),0);
    const color = number===4?C.peach:C.paired;
    gradient.addColorStop(0,color); gradient.addColorStop(.5,C.paper); gradient.addColorStop(1,color);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,mm(slot.width),mm(slot.height));
  }
  if (number === 4) {
    ctx.fillStyle=C.cyan;ctx.beginPath();ctx.moveTo(mm(2.12),mm(.38));ctx.lineTo(mm(45.1),mm(.38));ctx.lineTo(mm(50.4),mm(10.31));ctx.lineTo(mm(2.12),mm(10.31));ctx.closePath();ctx.fill();
    ctx.fillStyle=C.paper;ctx.font='bold 23px "Cliff Noto Sans Devanagari", sans-serif';ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText("नवरात्रि विशेष",mm(24.2),mm(5.35),mm(40));
  }
  if (number === 5) {
    ctx.strokeStyle=C.ink;ctx.lineWidth=.4;ctx.beginPath();ctx.moveTo(mm(41.2),mm(.8));ctx.lineTo(mm(41.2),mm(31));ctx.stroke();
  }
  if (number === 6 || number === 7) {
    ctx.strokeStyle=C.ink;ctx.lineWidth=.8;ctx.beginPath();
    if(number===6) { ctx.moveTo(0,mm(slot.height));ctx.lineTo(0,mm(3));ctx.quadraticCurveTo(0,0,mm(3),0);ctx.lineTo(mm(slot.width-3),0);ctx.quadraticCurveTo(mm(slot.width),0,mm(slot.width),mm(3));ctx.lineTo(mm(slot.width),mm(slot.height)); }
    else { ctx.moveTo(0,0);ctx.lineTo(0,mm(slot.height-3));ctx.quadraticCurveTo(0,mm(slot.height),mm(3),mm(slot.height));ctx.lineTo(mm(slot.width-3),mm(slot.height));ctx.quadraticCurveTo(mm(slot.width),mm(slot.height),mm(slot.width),mm(slot.height-3));ctx.lineTo(mm(slot.width),0); }
    ctx.stroke();
    if(number===7)rect(1.63,0,91.9,6.56,C.orange);
  }
  if (number===8 || number===9) {
    ctx.strokeStyle=C.orange;ctx.lineWidth=2;ctx.beginPath();
    ctx.moveTo(number===8?mm(slot.width):0,0);ctx.lineTo(number===8?0:mm(slot.width),0);ctx.lineTo(number===8?0:mm(slot.width),mm(slot.height));ctx.lineTo(number===8?mm(slot.width):0,mm(slot.height));ctx.stroke();
    if(number===9){ctx.strokeStyle=C.ink;ctx.lineWidth=.4;ctx.beginPath();ctx.moveTo(0,mm(4.38));ctx.lineTo(0,mm(95.82));ctx.stroke();}
  }
  if(number===11)rect(0,0,slot.width,slot.height,C.cream);
  if(slot.replacementAd){
    rect(0,0,slot.width,slot.height,C.paper);
    ctx.strokeStyle=C.orange;ctx.lineWidth=.8;ctx.strokeRect(0,0,mm(slot.width),mm(slot.height));
  }
  if(number===15){
    ctx.fillStyle="#6ACCEE";ctx.beginPath();ctx.moveTo(mm(31),0);ctx.lineTo(mm(160.52),0);ctx.lineTo(mm(157),mm(8.13));ctx.lineTo(mm(32),mm(8.13));ctx.closePath();ctx.fill();
    ctx.fillStyle=C.red;ctx.beginPath();ctx.moveTo(0,mm(8.13));ctx.bezierCurveTo(mm(7),mm(8.13),mm(4),0,mm(11),0);ctx.lineTo(mm(31),0);ctx.bezierCurveTo(mm(37),0,mm(33),mm(8.13),mm(40),mm(8.13));ctx.closePath();ctx.fill();
    ctx.fillStyle=C.paper;ctx.textAlign="center";ctx.textBaseline="middle";ctx.font='bold 16px "Cliff Noto Sans Devanagari", sans-serif';ctx.fillText("प्रस्तुति",mm(21),mm(4.2));
    ctx.fillStyle=C.ink;ctx.font='bold 13px "Cliff Noto Sans Devanagari", sans-serif';ctx.fillText("जनजातीय संग्रहालय में संभावना के तहत नृत्य प्रस्तुतियां",mm(98),mm(4.2),mm(113));
  }
  ctx.restore();
}
