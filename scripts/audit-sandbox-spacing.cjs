const {build}=require('esbuild'),{chromium}=require('playwright'),{createServer}=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
const out='C:/Users/hp/AppData/Local/pagemint-release-evidence/20261120-sandbox-spacing';
await build({entryPoints:['src/lib/sandbox/SandboxTestHarness.tsx'],bundle:true,outfile:path.join(out,'sandbox.js'),platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"test"'},loader:{'.css':'local-css'},external:['/fonts/*'],logLevel:'warning'});
const source=JSON.parse(await fs.readFile('C:/Users/hp/AppData/Local/pagemint-release-evidence/20261119-draft-pdf-recheck/english.pagemint-page','utf8')).document;
const sources=[...Object.values(source.editorial.assignments),...source.editorial.otherPages.flatMap(p=>Object.values(p.assignments))].map(b=>b.source);
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(u.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end('<meta charset="utf-8"><link rel="stylesheet" href="/sandbox.css"><div id="root"></div><script>window.process={env:{NODE_ENV:"test"}}</script><script src="/sandbox.js"></script>');}if(u.pathname.startsWith('/api/')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(u.pathname==='/api/newswire'?{data:sources.filter(s=>s.language===u.searchParams.get('language')),meta:{baseUrl:'saved-real-agency-source'}}:{data:[],userId:source.editorial.publisherId,isAdmin:false,layouts:[]}));}const file=u.pathname.startsWith('/fonts/')?path.join(process.cwd(),'public',u.pathname):path.join(out,u.pathname);res.setHeader('Content-Type',u.pathname.endsWith('.js')?'text/javascript':u.pathname.endsWith('.css')?'text/css':'application/octet-stream');res.end(await fs.readFile(file));}catch(e){res.statusCode=404;res.end('Unavailable');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',headless:true}),page=await browser.newPage({viewport:{width:1600,height:1100},acceptDownloads:true});
try{
await page.addInitScript(()=>localStorage.setItem('pagemint-sandbox-language','en'));
await page.goto('http://127.0.0.1:'+server.address().port+'/?publisherId='+source.editorial.publisherId);await page.waitForFunction(()=>window.SandboxTests);await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Export PDF')?.disabled);
if(process.argv.includes('--geometry'))await require('./inspect-sandbox-geometry.cjs')({page,source,out,fs,path});
if(!process.argv.includes('--controls-only')&&!process.argv.includes('--print-only')){
const audit=await page.evaluate(({document,tall})=>{
const A=window.SandboxTests,all=[];
for(const original of [{layout:document,assignments:document.editorial.assignments},...document.editorial.otherPages]){
const d={...original.layout,editorial:{...document.editorial,assignments:original.assignments,otherPages:[]}};
if(tall && Object.values(original.assignments)[0].language!=="hindi")continue;
for(const columnCount of tall?[2]:[1,2,3]){
const copy=structuredClone(d);copy.elements.find(e=>e.article).article.columns=columnCount;
if(tall){copy.elements.find(e=>e.article).bounds.height=A.pt(400);copy.elements.find(e=>e.article).bounds.width=A.pt(140);}
const c=A.composeEditorialPage(copy).articles[0];if(!c){all.push({columnCount,error:'Invalid width'});continue;}
const lines=c.layout.body.columns.flatMap(col=>col.lines),advances=c.layout.body.columns.flatMap(col=>col.lines.slice(1).map((l,i)=>l.y-col.lines[i].y));
const ends=lines.filter((l,i)=>i===lines.length-1||lines[i+1].paragraphIndex!==l.paragraphIndex);
all.push({language:c.story.contentLanguage,columns:columnCount,fontSize:c.story.bodyFontSize,lineHeight:c.story.bodyLineHeight,typography:c.story.articleData.typography,flags:c.quality.flags,fill:c.layout.metrics.bodyFillPercent,advances:{min:Math.min(...advances),max:Math.max(...advances)},paragraphEnds:ends.map(l=>({words:l.text.split(/\s+/).length,justified:l.justify,width:l.width,measured:l.measuredWidth,rendered:l.renderedWidth,space:l.style.wordSpacing})),sample:lines.slice(0,2)});
}}
return all;
},{document:source,tall:process.argv.includes('--tall')});
if(process.argv.includes('--tall')){assert.ok(audit.length);assert.ok(audit.every(a=>a.advances.max<=12*1.08+1e-6));assert.ok(audit.every(a=>!a.flags.some(f=>['BODY_OVERFLOW','BAD_SENTENCE_END','HEADLINE_OVERFLOW','IMAGE_COLLISION'].includes(f))));}
await fs.writeFile(path.join(out,process.argv.includes('--tall')?'spacing-tall.json':process.argv.includes('--after')?'spacing-after.json':'spacing-before.json'),JSON.stringify(audit,null,2));console.log(JSON.stringify(audit.map(({language,columns,advances,fill,typography,paragraphEnds,flags})=>({language,columns,advances,fill,justifyMode:typography?.bodyJustifyMode,stretchedEnds:paragraphEnds.filter(l=>l.justified).length,flags})),null,2));
}
if(process.argv.includes('--serve-tests'))await require('./verify-article-controls.cjs')({page,source,out,fs,path});
if(process.argv.includes('--print-only')){
const file=process.argv[process.argv.indexOf('--draft')+1];assert.ok(file);const draft=JSON.parse(await fs.readFile(file,'utf8'));
await page.evaluate(d=>window.SandboxTests.show(d),draft.document);await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Export PDF')?.disabled);
const pending=page.waitForEvent('download',{timeout:90000});pending.catch(()=>{});await page.getByRole('button',{name:'Export PDF',exact:true}).click();await(await pending).saveAs(path.join(out,'mixed-font-check.pdf'));console.log('Six-face bilingual PDF downloaded');
}
}finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
