import { SWADESH_PAGE7_SLOTS, SWADESH_PAGE7_COLORS as C, mm } from "./SwadeshPage7Geometry";
const SOURCES={header:"/swadesh-jyoti-page7/header.png",rail:"/swadesh-jyoti-page7/rail-label.png",ribbon:"/swadesh-jyoti-page7/report-ribbon.png"} as const;
export type SwadeshPage7Artwork=Partial<Record<keyof typeof SOURCES,CanvasImageSource>>;
let artworkPromise:Promise<SwadeshPage7Artwork>|undefined;
export function loadSwadeshPage7Artwork():Promise<SwadeshPage7Artwork>{
  return artworkPromise??=Promise.all(Object.entries(SOURCES).map(async([key,src])=>{const image=new Image();image.src=src;await image.decode();return[key,image] as const;})).then(rows=>Object.fromEntries(rows));
}
export function drawSwadeshPage7Chrome(ctx:CanvasRenderingContext2D,images:SwadeshPage7Artwork,pageNumber:number,date:string,headerQuote=""){
  ctx.save();
  if(images.header)ctx.drawImage(images.header,mm(5),mm(5),mm(325.11),mm(24.95));
  ctx.fillStyle=C.ink;ctx.textBaseline="top";ctx.textAlign="right";
  ctx.font='bold 24.48px Arial, sans-serif';ctx.fillText(String(pageNumber).padStart(2,"0"),mm(328.67),mm(7));
  ctx.font='bold 11.7px "Cliff Noto Sans Devanagari", sans-serif';ctx.fillText(date||"भोपाल",mm(314.21),mm(9),mm(45.5));
  ctx.strokeStyle=C.ink;ctx.lineWidth=.4;ctx.beginPath();ctx.moveTo(mm(316.8),mm(6.7));ctx.lineTo(mm(316.8),mm(14.5));ctx.stroke();
  if(headerQuote){
    ctx.font='9.75px "Cliff Noto Serif Devanagari ExtraCondensed", serif';ctx.textAlign="left";
    const words=headerQuote.trim().split(/\s+/u),lines:string[]=[];let line="";
    for(const word of words){const next=line?`${line} ${word}`:word;if(line&&ctx.measureText(next).width>mm(116.92)&&lines.length===0){lines.push(line);line=word;}else line=next;}
    if(line)lines.push(line);for(const[text,i]of lines.map((text,i)=>[text,i] as const))ctx.fillText(text,mm(210.63),mm(14.5)+i*10,mm(116.92));
  }
  ctx.strokeStyle=C.ink;ctx.lineWidth=1;ctx.strokeRect(mm(5.18),mm(38.02),mm(48.52),mm(479.3));
  if(images.rail)ctx.drawImage(images.rail,mm(14.69),mm(33.69),mm(30.48),mm(8.7));
  ctx.restore();
}
export function drawSwadeshPage7Artwork(ctx:CanvasRenderingContext2D,number:number,width:number,height:number,images:SwadeshPage7Artwork,hasImage:boolean,afterPhoto=false){
  const slot=SWADESH_PAGE7_SLOTS.find(s=>s.number===number);if(!slot||afterPhoto)return;
  ctx.save();ctx.scale(width/mm(slot.width),height/mm(slot.height));ctx.translate(-mm(slot.x),-mm(slot.y));
  const rect=(x:number,y:number,w:number,h:number,fill:string)=>{ctx.fillStyle=fill;ctx.fillRect(mm(x),mm(y),mm(w),mm(h));};
  const line=(x:number,y:number,right:number,color:string=C.ink,stroke=.5)=>{ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.beginPath();ctx.moveTo(mm(x),mm(y));ctx.lineTo(mm(right),mm(y));ctx.stroke();};
  if(number===6)line(58,74.06,99.21);
  if(number===7){rect(283.31,111,46.69,72.12,C.gray);line(231.5,114.63,278.25);}
  if(number===8){rect(110,240.56,55.5,77.44,C.gray);line(58,244.46,107);for(const y of[258.8,270.88,286.49,305.63])line(111.41,y,164.09,C.rule,1);}
  if(number===10)line(210.62,244.46,247.08);
  if(number===11)line(58,353.99,94.62);
  if(number===12)line(139.87,353.99,191.31);
  if(number===13){line(251.75,hasImage?394.56:354.36,288.38);line(292.88,455.2,330,C.ink,.4);}
  if(number===14){
    if(images.ribbon)ctx.drawImage(images.ribbon,mm(57.75),mm(423.41),mm(190.24),mm(7.94));
    ctx.font='bold 17.54px "Cliff Noto Sans Devanagari", sans-serif';ctx.fillStyle=C.paper;ctx.textBaseline="top";ctx.textAlign="center";ctx.fillText("रिपोर्ट",mm(81.4),mm(424.83),mm(18));
    rect(196.41,446.27,51.34,71.23,C.cream);line(57.81,451.36,100.21);
  }
  ctx.restore();
}
