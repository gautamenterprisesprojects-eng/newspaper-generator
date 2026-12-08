import { SWADESH_PAGE1_SLOTS, SWADESH_PAGE1_COLORS as C, mm } from "./SwadeshPage1Geometry";
const SOURCES={header:"/swadesh-jyoti-page1/header.png",rail:"/swadesh-jyoti-page1/rail-label.png",ribbon:"/swadesh-jyoti-page1/ribbon.png",left:"/swadesh-jyoti-page1/left-marks.png",right:"/swadesh-jyoti-page1/right-marks.png"} as const;
export type SwadeshPage1Artwork=Partial<Record<keyof typeof SOURCES,CanvasImageSource>>;
let promise:Promise<SwadeshPage1Artwork>|undefined;
export function loadSwadeshPage1Artwork():Promise<SwadeshPage1Artwork>{return promise??=Promise.all(Object.entries(SOURCES).map(async([key,src])=>{const image=new Image();image.src=src;await image.decode();return[key,image] as const;})).then(Object.fromEntries);}
export function drawSwadeshPage1Chrome(ctx:CanvasRenderingContext2D,images:SwadeshPage1Artwork,pageNumber:number,date:string,editionDetails=""){
 ctx.save();if(images.header)ctx.drawImage(images.header,mm(5),mm(5),mm(325.17),mm(70.31));
 if(images.left)ctx.drawImage(images.left,0,0,mm(5),mm(525));if(images.right)ctx.drawImage(images.right,mm(330.3),0,mm(4.7),mm(525));
 ctx.font='11px "Cliff Noto Sans Devanagari", sans-serif';ctx.fillStyle=C.ink;ctx.textAlign="center";ctx.textBaseline="top";ctx.fillText([date,editionDetails].filter(Boolean).join('  ■  '),mm(167.5),mm(70.9),mm(310));
 ctx.strokeStyle=C.ink;ctx.lineWidth=1;ctx.strokeRect(mm(5.18),mm(269.09),mm(36.77),mm(149.35));if(images.rail)ctx.drawImage(images.rail,mm(8.89),mm(264.76),mm(29.97),mm(9.08));ctx.restore();
}
export function drawSwadeshPage1Artwork(ctx:CanvasRenderingContext2D,number:number,width:number,height:number,images:SwadeshPage1Artwork,hasImage:boolean,afterPhoto=false,photoKeys:readonly string[]=[]){
 const s=SWADESH_PAGE1_SLOTS.find(s=>s.number===number);if(!s)return;ctx.save();ctx.scale(width/mm(s.width),height/mm(s.height));ctx.translate(-mm(s.x),-mm(s.y));
 const rect=(x:number,y:number,w:number,h:number,fill:string)=>{ctx.fillStyle=fill;ctx.fillRect(mm(x),mm(y),mm(w),mm(h));};
 const line=(x:number,y:number,right:number)=>{ctx.strokeStyle=C.ink;ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(mm(x),mm(y));ctx.lineTo(mm(right),mm(y));ctx.stroke();};
 if(afterPhoto){
  if(number===1){rect(46.12,193.85,160.51,21.15,C.gray);for(const x of [46.83,128.32]){ctx.fillStyle=C.red;ctx.beginPath();ctx.moveTo(mm(x),mm(191.2));ctx.lineTo(mm(x+5.97),mm(191.2));ctx.lineTo(mm(x+5.97),mm(202.37));ctx.lineTo(mm(x),mm(199.5));ctx.fill();}}
  if(number===2){rect(225.82,78.14,89.5,8.32,C.blue);rect(210.62,150.75,119.38,25.75,C.peach);}
  ctx.restore();return;
 }
 if(number===1){rect(5,122.87,201.63,11.63,C.cream);for(let i=0;i<4;i++)rect(5.71+i*51.3,125.3,2,2,C.red);line(5,138.98,41.46);}
 if(number===3)line(210.62,212,247.08);
 if(number===6){line(46.12,297.2,82.75);rect(87.25,335,37.12,10.12,C.gray);line(87.25,397.5,124.37);}
 if(number===7){line(128.38,313.42,164.83);rect(128.38,295,2,2,C.red);}
 if(number===8)rect(128.05,374.3,119.7,8.41,C.cream);
 if(number===9){line(251.75,297.2,288.38);rect(292.88,321.5,37.12,69,C.paleBlue);}
 if(number===10){line(5,455.42,45.45);for(const [key,x] of [['main',50.35],['second',69.52],['third',87.95]] as const)if(key==='main'?hasImage:photoKeys.includes(key))rect(x,474.5,18.29,5.68,C.gray);}
 if(number===11){if(images.ribbon)ctx.drawImage(images.ribbon,mm(139.96),mm(423.55),mm(190.24),mm(7.93));rect(283.65,447.15,46.06,70.76,C.paleBlue);line(140.03,451.36,172.19);}
 ctx.restore();
}
