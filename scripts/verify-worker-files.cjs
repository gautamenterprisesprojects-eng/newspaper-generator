module.exports=async({page,input,out,fs,path})=>{
 const assert=require('node:assert/strict'),proof=[];
 await page.evaluate(d=>window.SandboxTests.show(d),input);
 await page.waitForFunction(name=>document.querySelector('[aria-label="Layout name"]')?.value===name,input.name);
 await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
 const measure=async(name,run)=>{const start=await page.evaluate(()=>performance.now());await run();const value=await page.evaluate(({start,name})=>{const tasks=window.perfLog.longTasks.filter(e=>e.start>=start);return {name,duration:performance.now()-start,blockingMs:tasks.reduce((n,e)=>n+Math.max(0,e.duration-50),0),longestTaskMs:Math.max(0,...tasks.map(e=>e.duration)),background:window.SandboxPerf.sandboxBackgroundDiagnostics()};},{start,name});proof.push(value);console.log(JSON.stringify(value));};
 await measure('bilingual-worker-pdf',async()=>{const pending=page.waitForEvent('download',{timeout:180000});pending.catch(()=>{});await page.getByRole('button',{name:'Export PDF',exact:true}).click();await(await pending).saveAs(path.join(out,'worker-bilingual.pdf'));});
 await measure('bilingual-worker-draft-save',async()=>{const pending=page.waitForEvent('download',{timeout:180000});pending.catch(()=>{});await page.getByRole('button',{name:'Save Page Draft',exact:true}).click();await(await pending).saveAs(path.join(out,'worker-bilingual.pagemint-page'));});
 await measure('bilingual-worker-draft-open',async()=>{await page.getByLabel('Open Page Draft',{exact:true}).setInputFiles(path.join(out,'worker-bilingual.pagemint-page'));await page.getByRole('status').filter({hasText:'Page draft restored'}).waitFor();await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');});
 const saved=JSON.parse(await fs.readFile(path.join(out,'worker-bilingual.pagemint-page'),'utf8'));assert.deepEqual(saved.document.elements,input.elements);assert.deepEqual(saved.document.editorial,input.editorial);
 const result={passed:true,cases:proof};await fs.writeFile(path.join(out,'worker-files-proof.json'),JSON.stringify(result,null,2));
};
