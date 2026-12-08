import { SHABD_PAGE1_SLOTS, SHABD_PAGE1_PANELS as P, SHABD_PAGE1_COLORS as C } from "./ShabdPage1Geometry";
const SOURCES={header:"/shabd-today-page1/header.png",footer:"/shabd-today-page1/footer.png",briefLabel:"/shabd-today-page1/brief-label.png"} as const;
export type ShabdPage1Artwork=Partial<Record<keyof typeof SOURCES,CanvasImageSource>>;
let promise:Promise<ShabdPage1Artwork>|undefined;
export function loadShabdPage1Artwork(){return promise??=Promise.all(Object.entries(SOURCES).map(async([key,src])=>{const image=new Image();image.src=src;await image.decode();return[key,image] as const;})).then(Object.fromEntries);}
export function drawShabdPage1Chrome(ctx:CanvasRenderingContext2D,images:ShabdPage1Artwork,pageNumber:number,date:string){
 ctx.save();
 if(images.header)ctx.drawImage(images.header,14.173228,14.17,907.086614,177.32);
 if(images.footer)ctx.drawImage(images.footer,14.173228,1480.92,907.08,7.32);
 if(images.briefLabel)ctx.drawImage(images.briefLabel,15.51139,193,163.261422,22.867);
 ctx.strokeStyle=C.border;ctx.lineWidth=.6030038;const p=P.rail;ctx.strokeRect(p.x,p.y,p.width,p.height);
 ctx.strokeStyle=C.rule;ctx.lineWidth=.512;ctx.beginPath();ctx.moveTo(15.192,1478.477);ctx.lineTo(918.902,1478.477);ctx.stroke();
 // Live folio: the source's issue/date is never reused in a generated edition.
 ctx.fillStyle=C.paper;ctx.fillRect(809,29,111,111);
 ctx.fillStyle=C.ink;ctx.textAlign="right";ctx.textBaseline="top";
 ctx.font='bold 17px "Cliff Noto Sans Devanagari",sans-serif';ctx.fillText("रायपुर",915,40,105);
 ctx.font='13px "Cliff Noto Sans Devanagari",sans-serif';ctx.fillText(date,915,75,105);
 ctx.font='11px "Cliff Noto Sans Devanagari",sans-serif';ctx.fillText(`पृष्ठ ${pageNumber}`,915,106,105);ctx.restore();
}
export function drawShabdPage1StoryArtwork(ctx:CanvasRenderingContext2D,number:number,width:number,height:number,_hasSubheadline:boolean){
 const slot=SHABD_PAGE1_SLOTS.find(s=>s.number===number);if(!slot)return;
 ctx.save();ctx.scale(width/slot.width,height/slot.height);ctx.translate(-slot.x,-slot.y);
 if(number===5){ctx.strokeStyle=C.border;ctx.lineWidth=.6030038;const p=P.centre;ctx.strokeRect(p.x,p.y,p.width,p.height);}
 if(number===9){const p=P.yellow;ctx.fillStyle=C.yellow;ctx.fillRect(p.x,p.y,p.width,p.height);}
 const bullets:Record<number,number[][]>={3:[[197.85,279,4.7]],4:[[509,352,4.7],[709,352,4.7]],5:[[208.3,800,4.7],[435.2,800,4.7]],6:[[713,713,4.7],[767,732,4.7]],7:[[57.35,1202,4.7],[247.3,1202,4.7]]};
 ctx.fillStyle=number===5?C.orange:number===4||number===7?C.red:C.ink;
 for(const[x,y,r]of bullets[number]||[]){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
 const rules:Record<number,number[][]>={1:[[26.31,267.18,138.155]],2:[[26.819,717.88,138.154]],3:[[348.021,483.232,116.655]],4:[[821.399,422.5,94.53],[477.627,580.68,440.288]],5:[[542.805,871.493,133.75],[198.429,1004.135,326.023]],7:[[318.371,1253.847,142.041]],8:[[473.702,1199.032,101.083]],9:[[802.096,1314.752,115.819]]};
 ctx.strokeStyle=C.rule;ctx.lineWidth=1.006;for(const[x,y,w]of rules[number]||[]){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w,y);ctx.stroke();}ctx.restore();
}
