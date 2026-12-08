const {build}=require('esbuild'),{chromium}=require('playwright'),{createServer}=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const out='C:/Users/hp/AppData/Local/pagemint-release-evidence/20261123-sandbox-topflow',label=process.argv.includes('--constrained')?'constrained':process.argv.includes('--after')?'after':'before';
 await build({entryPoints:['src/lib/sandbox/SandboxTestHarness.tsx'],bundle:true,outfile:path.join(out,'sandbox.js'),platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},loader:{'.css':'local-css'},external:['/fonts/*'],logLevel:'warning'});
 const input=JSON.parse(await fs.readFile('C:/Users/hp/AppData/Local/pagemint-release-evidence/20261120-sandbox-spacing/public-Hindi-styled.pagemint-page','utf8')).document;
 const sources=[...Object.values(input.editorial.assignments),...input.editorial.otherPages.flatMap(p=>Object.values(p.assignments))].map(b=>b.source);
 const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(u.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end('<meta charset="utf-8"><link rel="stylesheet" href="/sandbox.css"><div id="root"></div><script>window.process={env:{NODE_ENV:"production"}}</script><script src="/sandbox.js"></script>');}if(u.pathname.startsWith('/api/')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(['/api/newswire','/api/sandbox/newswire'].includes(u.pathname)?{data:sources.filter(s=>s.language===u.searchParams.get('language'))}:{data:[],userId:input.editorial.publisherId,isAdmin:false,layouts:[]}));}const file=u.pathname.endsWith('/sandbox-worker/compose.js')?path.join(out,'compose-worker.js'):u.pathname.startsWith('/fonts/')?path.join(process.cwd(),'public',u.pathname):path.join(out,u.pathname);res.setHeader('Content-Type',u.pathname.endsWith('.js')?'text/javascript':u.pathname.endsWith('.css')?'text/css':'application/octet-stream');res.end(await fs.readFile(file));}catch{res.statusCode=404;res.end('Unavailable');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',headless:true}),page=await browser.newPage({viewport:process.argv.includes('--constrained')?{width:1366,height:768}:{width:1600,height:1100},deviceScaleFactor:process.argv.includes('--constrained')?2:1,acceptDownloads:true}),cdp=await page.context().newCDPSession(page),errors=[];
 if(process.argv.includes('--constrained'))await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('pagemint-sandbox-language','en');window.perfLog={longTasks:[],frames:[]};new PerformanceObserver(list=>window.perfLog.longTasks.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});let last=performance.now();function tick(now){window.perfLog.frames.push({start:last,duration:now-last});last=now;requestAnimationFrame(tick);}requestAnimationFrame(tick);});
 page.setDefaultTimeout(90000);
 const results=[],measure=async(name,run)=>{const start=await page.evaluate(()=>performance.now());await run();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const result=await page.evaluate(({name,start})=>{const end=performance.now(),tasks=window.perfLog.longTasks.filter(t=>t.start>=start&&t.start<end),frames=window.perfLog.frames.filter(f=>f.start>=start&&f.start<end);return {name,duration:end-start,longTasks:tasks.length,blockingMs:tasks.reduce((s,t)=>s+Math.max(0,t.duration-50),0),longestTaskMs:Math.max(0,...tasks.map(t=>t.duration)),longestFrameMs:Math.max(0,...frames.map(f=>f.duration))};},{name,start});results.push(result);console.log(JSON.stringify(result));};
 const readDocument=()=>page.evaluate(()=>{const el=document.getElementById('pagemint-sandbox');let f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f){let h=f.memoizedState;while(h&&Object.hasOwn(h,'memoizedState')){if(h.memoizedState?.kind==='LAYOUT_DRAFT')return h.memoizedState;h=h.next;}f=f.return;}throw Error('No editor state');});
 try{
 await page.goto('http://127.0.0.1:'+server.address().port+'/?publisherId='+input.editorial.publisherId);await page.waitForFunction(()=>window.SandboxTests);await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Export PDF')?.disabled);
 if(process.argv.includes('--canvas-upgrade')){await require('./verify-canvas-upgrade.cjs')({page,input,out,fs,path});return;}if(process.argv.includes('--layout-variety')){await require('./verify-layout-variety.cjs')({page,input,out,fs,path});return;}if(process.argv.includes('--topflow-probe')){await require('./verify-topflow.cjs')({page,input,out,fs,path});return;}if(process.argv.includes('--newspaper-check')){await require('./verify-newspaper.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--linked-extra')){await require('./verify-linked-boundary.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--linked-check')){await require('./verify-linked-geometry.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--inline-check')){await require('./verify-inline-regions.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--region-ui')){await require('./verify-region-ui.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--region-lines')){await require('./verify-region-lines.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--region-perf')){await require('./verify-region-performance.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--region-probe')){await require('./verify-region-probe.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--region-photos')){await require('./verify-region-photos.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--region-formatting')){await require('./verify-region-formatting.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--regions-check')){await require('./verify-regions.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--conditions-check')){await require('./verify-performance-conditions.cjs')({page,input,out,fs,path,browser,url:'http://127.0.0.1:'+server.address().port+'/?publisherId='+input.editorial.publisherId});return;}
 if(process.argv.includes('--file-errors-check')){await require('./verify-file-errors.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--first-pdf')){await require('./verify-first-column-pdf.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--type-check')){await require('./verify-first-column.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--photo-check')){await require('./verify-type-photo.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--worker-check')){await require('./verify-sandbox-worker.cjs')({page,input,out,fs,path});return;}
 if(process.argv.includes('--files-check')){await require('./verify-worker-files.cjs')({page,input,out,fs,path});return;}
 const docs=await page.evaluate(input=>{const A=window.SandboxTests,K=window.SandboxPerf.Konva,make=count=>{const d=A.createSandboxDocument();d.name=`Performance ${count} articles`;d.elements=A.createArticleGrid(d,count===16?4:2,4);d.editorial={...input.editorial,assignments:{},otherPages:[]};const bindings=[...Object.values(input.editorial.assignments),...input.editorial.otherPages.flatMap(p=>Object.values(p.assignments))];for(const[i,e]of d.elements.entries()){const b=structuredClone(bindings[i%bindings.length]);b.source.id=`performance-${count}-${i}`;b.canonicalStoryId=b.source.id;b.source.sourceType='agency';e.article.columns=1;e.article.subheadline=true;e.article.byline=true;e.article.caption=false;e.article.imagePreference='none';d.editorial.assignments[e.id]=b;}return d;};return [make(8),make(16)];},input);
 await fs.writeFile(path.join(out,'stress-inputs.json'),JSON.stringify(docs));
 for(const d of docs){
  const n=d.elements.length;
  await measure(`${n}:open`,async()=>{await page.evaluate(d=>window.SandboxTests.show(d),d);await page.waitForFunction(name=>document.querySelector('[aria-label="Layout name"]')?.value===name,d.name);await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Export PDF')?.disabled);await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')!=='true');});
  console.log('Background status: '+JSON.stringify(await page.evaluate(()=>window.SandboxPerf.sandboxBackgroundDiagnostics())));
  await cdp.send('Profiler.enable');await cdp.send('Profiler.start');
  await measure(`${n}:select`,()=>page.getByRole('button',{name:'â—‰ Standard article',exact:true}).first().click());
  await measure(`${n}:zoom`,async()=>{for(const z of ['1','1.5','0.55'])await page.getByLabel('Zoom',{exact:true}).selectOption(z);});
  const beforeDrag=await readDocument();
  await measure(`${n}:drag`,async()=>{const rect=await page.evaluate(id=>{const K=window.SandboxPerf.Konva,s=K.stages.find(s=>s.container().isConnected),node=s.findOne('#'+id),r=s.container().getBoundingClientRect(),p=node.getAbsolutePosition();return {x:r.x+p.x+20,y:r.y+p.y+25};},d.elements[0].id);await page.mouse.move(rect.x,rect.y);await page.mouse.down();await page.mouse.move(rect.x+25,rect.y+18,{steps:35});await page.mouse.up();});
  const profile=(await cdp.send('Profiler.stop')).profile;await fs.writeFile(path.join(out,`${label}-${n}.cpuprofile`),JSON.stringify(profile));
  await fs.writeFile(path.join(out,`${label}-${n}-drag-documents.json`),JSON.stringify({before:beforeDrag,after:await readDocument()}));
  await measure(`${n}:resize-input`,async()=>{const width=page.getByLabel('Width',{exact:true});await width.fill(''+(d.elements[0].bounds.width*25.4/72-2));await width.blur();});
  await measure(`${n}:undo-redo`,async()=>{await page.getByRole('button',{name:'Undo',exact:true}).click();await page.getByRole('button',{name:'Redo',exact:true}).click();});
  await measure(`${n}:library-toggle`,async()=>{await page.getByRole('tab',{name:'News Library',exact:true}).click();await page.getByRole('tab',{name:'Properties',exact:true}).click();});
  await measure(`${n}:guides`,async()=>{await page.getByLabel('Guides',{exact:true}).uncheck();await page.getByLabel('Guides',{exact:true}).check();});
 }
 assert.deepEqual(errors,[]);
 }finally{await fs.writeFile(path.join(out,`profile-${label}.json`),JSON.stringify({results,errors,fixtureOnly:true},null,2));await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
