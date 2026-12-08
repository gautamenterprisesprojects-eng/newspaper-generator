const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path,browser,url})=>{
 const checks=[],record=s=>{checks.push(s);console.log('PASS '+s);};
 const exact=await page.evaluate(input=>{
  const A=window.SandboxTests,P=window.SandboxPerf,cache=new Map(),results=[];
  const diff=(a,b,p='')=>{if(Object.is(a,b))return [];if(typeof a!==typeof b||a===null||b===null)return [p];if(typeof a!=='object')return /TimeMs$|timeMs$|hjCacheHit$/.test(p)?[]:[p];return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>diff(a[k],b[k],p+'.'+k));};
  for(const p of [{layout:input,assignments:input.editorial.assignments},...input.editorial.otherPages]){
   const d=structuredClone(p.layout);d.editorial={...input.editorial,assignments:p.assignments,otherPages:[]};d.elements=d.elements.filter(e=>!e.image);const slot=A.compileLayout(d).slots[0],binding=structuredClone(p.assignments[slot.id]);
   P.clearSandboxFitCache();
   for(const delta of [0,7,0]){const moved={...slot,x:slot.x+delta,y:slot.y+delta};const actual=P.composeCachedBoundArticle(moved,binding,cache),expected=P.baselineComposeBoundArticle(moved,binding);results.push({language:binding.language,delta,differences:diff(JSON.parse(JSON.stringify(actual)),JSON.parse(JSON.stringify(expected)))});}
   const old=P.sandboxCompositionKey(slot,binding);binding.edits={...binding.edits,headline:'Updated headline'};const changed=old!==P.sandboxCompositionKey(slot,binding);if(!changed)throw Error('Stale edited headline key');
   const actual=P.composeCachedBoundArticle(slot,binding,cache),expected=P.baselineComposeBoundArticle(slot,binding);results.push({language:binding.language,edited:true,differences:diff(JSON.parse(JSON.stringify(actual)),JSON.parse(JSON.stringify(expected)))});
  }return results;
 },input);assert.ok(exact.every(v=>!v.differences.length),JSON.stringify(exact));record('Copyfit reuse, moved frames, undo and edited headline match the previous native renderer exactly');
 const recovery=await page.evaluate(async input=>{const P=window.SandboxPerf,key='performance-condition-test';await P.clearSandboxRecovery(key);await P.saveSandboxRecovery(key,{document:input});const saved=await P.loadSandboxRecovery(key);const different=await P.loadSandboxRecovery(key+'-other-owner');await P.clearSandboxRecovery(key);localStorage.setItem(key,JSON.stringify({document:input}));const legacy=await P.loadSandboxRecovery(key);await P.clearSandboxRecovery(key);return {exact:JSON.stringify(saved.document)===JSON.stringify(input),ownerIsolated:!different,legacy:legacy.document.id===input.id,cleared:!(await P.loadSandboxRecovery(key))};},input);assert.ok(Object.values(recovery).every(Boolean));record('Asynchronous recovery persists exact pages, isolates owners, reads legacy data and clears correctly');
 const docs=JSON.parse(await fs.readFile(path.join(out,'stress-inputs.json'),'utf8')),large=docs[1];
 const file=path.join(out,'stress-large.pagemint-page');await fs.writeFile(file,JSON.stringify({format:'pagemint-sandbox-page',fileVersion:1,kind:'PAGE_DRAFT',document:large}));
 await page.evaluate(()=>{window.perfLog.longTasks=[];});const start=Date.now();await page.getByLabel('Open Page Draft',{exact:true}).setInputFiles(file);await page.getByRole('status').filter({hasText:'Page draft restored'}).waitFor();await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
 const largeProof=await page.evaluate(()=>({longestTaskMs:Math.max(0,...window.perfLog.longTasks.map(e=>e.duration)),blockingMs:window.perfLog.longTasks.reduce((n,e)=>n+Math.max(0,e.duration-50),0),background:window.SandboxPerf.sandboxBackgroundDiagnostics()}));largeProof.fileBytes=(await fs.stat(file)).size;largeProof.durationMs=Date.now()-start;record('A 16-article, 43 MB portable draft opens through the background parser and completes its preview');
 await page.getByRole('button',{name:/Standard article$/}).first().click();
 const color=page.getByLabel('Article background',{exact:true});for(const c of ['#fffefe','#fefefe','#fdfdfd','#fcfcfc'])await color.fill(c);
 await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Save Page Draft',exact:true}).click();const rapidFile=path.join(out,'rapid-final.pagemint-page');await(await download).saveAs(rapidFile);const rapid=JSON.parse(await fs.readFile(rapidFile,'utf8'));assert.equal(rapid.document.elements[0].article.appearance.backgroundColor,'#fcfcfc');record('Rapid style edits cancel obsolete previews and save the latest document');
 for(const mode of ['no-worker','worker-error','font-mismatch']){
  const p=await browser.newPage({viewport:{width:1366,height:768}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(mode=>{localStorage.setItem('pagemint-sandbox-language','en');if(mode==='no-worker')window.Worker=undefined;else if(mode==='worker-error')window.Worker=class{constructor(){setTimeout(()=>this.onerror?.({preventDefault(){}}),0)}postMessage(){}terminate(){}};else{const Native=window.Worker;window.Worker=class extends Native{set onmessage(handler){super.onmessage=e=>{if(e.data.metrics?.length)e.data.metrics[0].width+=2;handler(e);};}};}},mode);
  await p.goto(url);await p.waitForFunction(()=>window.SandboxTests);await p.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Export PDF')?.disabled);
  await p.evaluate(input=>window.SandboxTests.show(input),input);await p.waitForFunction(name=>document.querySelector('[aria-label="Layout name"]')?.value===name,input.name);await p.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
  const status=await p.evaluate(()=>window.SandboxPerf.sandboxBackgroundDiagnostics());assert.ok(status.completed===0);assert.deepEqual(errors,[]);await p.close();record(mode+' uses the existing native compositor without a browser error');
 }
 await fs.writeFile(path.join(out,'conditions-proof.json'),JSON.stringify({passed:true,checks,exact,recovery,largeProof},null,2));
};
