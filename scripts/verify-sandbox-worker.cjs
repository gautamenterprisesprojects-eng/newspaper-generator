module.exports=async({page,input,out,fs,path})=>{
 const result=await page.evaluate(async input=>{
  const worker=new Worker('/compose-worker.js'),requests=new Map(),progress=[];let seq=0;
  worker.onmessage=event=>{if(event.data.debug){progress.push(event.data.debug);return;}const pending=requests.get(event.data.id);requests.delete(event.data.id);if(event.data.error)pending.reject(Error(event.data.error));else pending.resolve(event.data);};
  worker.onerror=event=>{for(const p of requests.values())p.reject(Error(event.message));requests.clear();};
  const call=payload=>new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>reject(Error('Worker timeout: '+payload.kind+' '+progress.join(','))),45000);requests.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});worker.postMessage({id,...payload});});
  try{
   const probe=await call({kind:'probe'}),context=document.createElement('canvas').getContext('2d'),mismatches=[];
   for(const p of probe.metrics){context.font=p.font;context.textBaseline='top';const m=context.measureText(p.text);for(const[k,value]of Object.entries({width:m.width,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent}))if(Math.abs(p[k]-value)>.01)mismatches.push({font:p.font,key:k,main:value,worker:p[k]});}
   if(mismatches.length)return {passed:false,mismatches};
   const A=window.SandboxTests,cases=[];
   const diff=(a,b,path='')=>{if(Object.is(a,b))return [];if(typeof a!==typeof b||a===null||b===null)return [path];if(typeof a!=='object')return /TimeMs$|timeMs$/.test(path)?[]:[path];let found=[];for(const k of new Set([...Object.keys(a),...Object.keys(b)])){found.push(...diff(a[k],b[k],path+'.'+k));if(found.length>15)break;}return found;};
   for(const p of [{layout:input,assignments:input.editorial.assignments},...input.editorial.otherPages])for(const photo of [false,true])for(const delta of [0,3]){
    const d=structuredClone(p.layout);d.editorial={...input.editorial,assignments:structuredClone(p.assignments),otherPages:[]};const frame=d.elements.find(e=>e.article);frame.bounds.x+=delta;frame.bounds.y+=delta;if(!photo)d.elements=d.elements.filter(e=>!e.image);else for(const e of d.elements)if(e.image){e.bounds.x+=delta;e.bounds.y+=delta;}
    const slot=A.compileLayout(d).slots[0],binding=d.editorial.assignments[slot.id];
    const before=window.SandboxPerf.baselineComposeBoundArticle(slot,binding),response=await call({kind:'editorial',slot,binding}),differences=diff(JSON.parse(JSON.stringify(before)),response.value);
    cases.push({language:binding.language,photo,delta,differences});
   }
   return {passed:cases.every(c=>!c.differences.length),fontProbes:probe.metrics.length,cases};
  }finally{worker.terminate();}
 },input);
 await fs.writeFile(path.join(out,'worker-equivalence.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));require('node:assert/strict').equal(result.passed,true);
};
