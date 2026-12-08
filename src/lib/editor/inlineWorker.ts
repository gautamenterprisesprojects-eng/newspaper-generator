import {matchingFonts} from "@/lib/sandbox/backgroundComposition";
// The same native composer/font proof as existing background preview. This
// channel validates the faces actually used by the active field; it never
// relaxes the existing whole-page/PDF worker's font checks.
const url=`${process.env.NEXT_PUBLIC_PAGEMINT_SANDBOX_ASSET_PREFIX||""}/_next/static/sandbox-worker/compose.js`;
let worker:Worker|null=null,sequence=0,active=0,queued:{id:number;payload:object}|null=null,idle:ReturnType<typeof setTimeout>|undefined;
const diagnostics={workers:0,completed:0,coalesced:0,fallback:""};
export const inlineWorkerDiagnostics=()=>({...diagnostics,pending:jobs.size});
const jobs=new Map<number,{resolve:(value:any)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
function stop(){worker?.terminate();worker=null;active=0;queued=null;for(const job of jobs.values()){clearTimeout(job.timer);job.reject(new Error("Native inline preview is unavailable."));}jobs.clear();}
export function releaseInlineWorker(){clearTimeout(idle);idle=setTimeout(stop,30000);}
export function composeInlineWorker<T>(payload:object):Promise<T>{
 clearTimeout(idle);
 if(typeof Worker==="undefined"||typeof OffscreenCanvas==="undefined")return Promise.reject(new Error("Use native inline preview."));
 if(!worker){worker=new Worker(url);diagnostics.workers++;worker.onerror=e=>{e.preventDefault();stop();};worker.onmessageerror=stop;worker.onmessage=e=>{const reply=e.data,job=jobs.get(reply.id);if(!job)return;jobs.delete(reply.id);clearTimeout(job.timer);active=0;const next=queued;queued=null;if(next){active=next.id;worker!.postMessage({id:next.id,...next.payload});}if(reply.error||!reply.value||!matchingFonts(reply.metrics)){diagnostics.fallback=reply.error??"Inline font metrics require native composition.";job.reject(new Error(diagnostics.fallback));}else{diagnostics.completed++;job.resolve(reply.value);}};}
 const id=++sequence;
 return new Promise((resolve,reject)=>{const timer=setTimeout(stop,30000);jobs.set(id,{resolve,reject,timer});if(active){if(queued){diagnostics.coalesced++;const old=jobs.get(queued.id);if(old){clearTimeout(old.timer);old.reject(new DOMException("Superseded inline preview.","AbortError"));jobs.delete(queued.id);}}queued={id,payload};}else{active=id;worker!.postMessage({id,...payload});}});
}
/** Let immediate DOM ink paint before a compatibility fallback's native work. */
export function afterInlinePaint(){return new Promise<void>(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));}
