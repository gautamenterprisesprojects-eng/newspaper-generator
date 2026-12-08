export const MIN_SANDBOX_ZOOM=.2,MAX_SANDBOX_ZOOM=3;
export const clampSandboxZoom=(value:number)=>Math.max(MIN_SANDBOX_ZOOM,Math.min(MAX_SANDBOX_ZOOM,Number.isFinite(value)?value:1));
export function wheelSandboxZoom(current:number,delta:number,pinch=false){return clampSandboxZoom(current*Math.exp(-Math.max(-160,Math.min(160,delta))*(pinch ? .008 : .0018)));}
export function anchoredSandboxScroll(paperStart:number,documentPoint:number,nextZoom:number,clientPoint:number){return paperStart+documentPoint*nextZoom-clientPoint;}
