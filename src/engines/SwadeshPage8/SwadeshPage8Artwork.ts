import { SWADESH_PAGE8_SLOTS, SWADESH_PAGE8_COLORS as C, mm } from "./SwadeshPage8Geometry";
const SOURCES={header:"/swadesh-jyoti-page8/header.png",rail:"/swadesh-jyoti-page8/rail-label.png",footer:"/swadesh-jyoti-page8/footer.png"} as const;
export type SwadeshPage8Artwork=Partial<Record<keyof typeof SOURCES,CanvasImageSource>>;
let artworkPromise:Promise<SwadeshPage8Artwork>|undefined;
export function loadSwadeshPage8Artwork():Promise<SwadeshPage8Artwork>{
  return artworkPromise??=Promise.all(Object.entries(SOURCES).map(async([key,src])=>{const image=new Image();image.src=src;await image.decode();return[key,image] as const;})).then(rows=>Object.fromEntries(rows));
}
export function drawSwadeshPage8Chrome(ctx:CanvasRenderingContext2D,images:SwadeshPage8Artwork,pageNumber:number,date:string){
  ctx.save();
  if(images.header)ctx.drawImage(images.header,mm(5.08),mm(5.16),mm(324.85),mm(25.53));
  if(images.footer)ctx.drawImage(images.footer,mm(5),mm(515.77),mm(325.1),mm(4.23));
  ctx.fillStyle=C.ink;ctx.textBaseline="top";ctx.textAlign="right";
  ctx.font='bold 24.48px Arial, sans-serif';ctx.fillText(String(pageNumber).padStart(2,"0"),mm(327.35),mm(15));
  ctx.font='bold 11.7px "Cliff Noto Sans Devanagari", sans-serif';ctx.fillText(date||"भोपाल",mm(316.8),mm(16),mm(47.35));
  ctx.strokeStyle=C.ink;ctx.lineWidth=.4;ctx.beginPath();ctx.moveTo(mm(318.69),mm(12.71));ctx.lineTo(mm(318.69),mm(21.03));ctx.stroke();
  ctx.strokeStyle=C.blue;ctx.lineWidth=1.5;ctx.strokeRect(mm(5.34),mm(35.42),mm(46.47),mm(476.87));
  if(images.rail)ctx.drawImage(images.rail,mm(9.39),mm(33.35),mm(38.63),mm(11));
  ctx.strokeStyle=C.ink;ctx.lineWidth=.4;ctx.beginPath();ctx.moveTo(mm(135.82),mm(312.65));ctx.lineTo(mm(135.82),mm(380.65));ctx.moveTo(mm(272.7),mm(311.33));ctx.lineTo(mm(272.7),mm(382.77));ctx.stroke();
  ctx.restore();
}
export function drawSwadeshPage8Artwork(ctx:CanvasRenderingContext2D,number:number,width:number,height:number,images:SwadeshPage8Artwork,hasImage:boolean,afterPhoto=false){
  const slot=SWADESH_PAGE8_SLOTS.find(s=>s.number===number);if(!slot||afterPhoto)return;
  ctx.save();ctx.scale(width/mm(slot.width),height/mm(slot.height));ctx.translate(-mm(slot.x),-mm(slot.y));
  const rect=(x:number,y:number,w:number,h:number,fill:string)=>{ctx.fillStyle=fill;ctx.fillRect(mm(x),mm(y),mm(w),mm(h));};
  const line=(x:number,y:number,right:number)=>{ctx.strokeStyle=C.ink;ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(mm(x),mm(y));ctx.lineTo(mm(right),mm(y));ctx.stroke();};
  if(number===6){rect(55.65,33.78,274.35,98.22,C.cream);rect(57.72,35.37,43.34,14.63,C.lime);line(57.72,53.78,98.87);}
  if(number===7){
    line(56.73,171.43,95.93);ctx.strokeStyle=C.ink;ctx.lineWidth=.4;ctx.beginPath();
    ctx.moveTo(231.789,383.428);ctx.lineTo(231.789,419.428);ctx.lineTo(254.932,422.428);ctx.lineTo(233.075,432.285);ctx.lineTo(233.075,472.143);ctx.stroke();
  }
  if(number===8)line(251.83,hasImage?220.11:166.38,288.45);
  if(number===10){rect(138.58,309.26,26.92,18.36,C.red);line(138.71,333.71,177.01);}
  if(number===13){rect(128.45,387.1,201.63,7.59,C.gray);rect(283.8,396.15,46.28,116.41,C.lime);line(128.45,427.3,175.11);}
  ctx.restore();
}
