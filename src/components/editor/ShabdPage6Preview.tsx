import { SHABD_PAGE6_CONTOURS } from "@/engines/ShabdPage6/ShabdPage6Contours";
import { SHABD_PAGE6_SLOTS as S, SHABD_PAGE6_INSET as I, SHABD_PAGE6_PANELS as P } from "@/engines/ShabdPage6/ShabdPage6Geometry";

/** A schematic of the printed shapes: rectangular frame previews would hide
 * the text-only story behind the overlapping portrait's bounding frame. */
export function ShabdPage6Preview({ onSelectStory }: { onSelectStory?: (number: number) => void }) {
  const bars = (x: number,y: number,w: number,count: number,step=13) => Array.from({length:count},(_,i)=><rect key={`${x}-${y}-${i}`} x={x} y={y+i*step} width={w*(i===count-1?.7:1)} height={step*.45} fill="#686868" />);
  return <svg viewBox="0 79.37 935 1397.3" aria-hidden={onSelectStory ? undefined : true} style={{position:"absolute",inset:0,width:"100%",height:"100%"}}>
    <rect x="0" y="79.37" width="935" height="1397.3" fill="white" />
    {[S[0],S[4],S[5]].map(s=><rect key={s.number} {...s.image!} fill="#B8C4CE" />)}
    {[3,4].map(n=><polygon key={n} points={SHABD_PAGE6_CONTOURS[n].map(p=>p.join(',')).join(' ')} fill={n===3?'#B8C4CE':'#94A6B5'} />)}
    <rect {...I} fill="#B8C4CE" />
    <rect {...P.right} fill="#D3E0E7" /><rect {...P.rightTitle} fill="#CD171E" />
    <rect {...P.bottom} fill="#E2E3E4" /><rect {...P.bottomTitle} fill="#B00241" />
    {S.map(s=><g key={s.number} role={onSelectStory ? "button" : undefined} tabIndex={onSelectStory ? 0 : undefined}
      aria-label={`Article ${s.number}`} style={{cursor:onSelectStory ? "pointer" : undefined}}
      onClick={()=>onSelectStory?.(s.number)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();onSelectStory?.(s.number);}}}>
      {bars(s.headline.x,s.headline.y,s.headline.width,s.headlineLines,s.headline.height/s.headlineLines)}
      <circle cx={s.number===3||s.number===4?280:s.number===2?650:s.number===6?860:s.x+s.width/2}
        cy={s.number===3?560:s.number===4?1020:s.number===2?110:s.number===6?1160:s.headline.y-25} r="26" fill="white" stroke="#231F20" strokeWidth="2" />
      <text x={s.number===3||s.number===4?280:s.number===2?650:s.number===6?860:s.x+s.width/2} y={s.number===3?572:s.number===4?1032:s.number===2?122:s.number===6?1172:s.headline.y-13} fontFamily="Arial" fontWeight="bold" fontSize="34" textAnchor="middle" fill="#231F20">{s.number}</text>
    </g>)}
    {bars(23,478,128,48)}{bars(405,243,122,20)}{bars(541,243,137,20)}
    {bars(432,598,245,4)}{bars(442,663,60,10)}
    {bars(478,922,63,15)}{bars(554,922,129,15)}
    {bars(699,583,100,40)}{bars(812,583,100,18)}{bars(819,881,92,18)}
    {bars(226,1194,161,21)}{bars(400,1194,161,21)}{bars(574,1194,159,8)}{bars(748,1194,159,8)}{bars(583,1342,319,9)}
  </svg>;
}
