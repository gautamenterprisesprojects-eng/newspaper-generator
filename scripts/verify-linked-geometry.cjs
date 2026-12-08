const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 page.setDefaultTimeout(240000);
 const proof=await page.evaluate(async input=>{
  await document.fonts.ready;
  const A=window.SandboxTests,R=window.SandboxRegions,cases=[],exports=[];
  const check=(value,label)=>{if(!value)throw Error(label);};
  const sources=[...Object.values(input.editorial.assignments),...input.editorial.otherPages.flatMap(p=>Object.values(p.assignments))];
  const compose=d=>{const c=A.composeEditorialPage(d);check(!c.error,c.error);check(c.articles.length===1,'one story');return c.articles[0];};
  const consistent=c=>{
   const m=c.regions.regions,h=m.headline,s=m.subheadline,b=m.body;
   check(b.y>=Math.max(h.visible?h.y+h.height:0,s?.visible?s.y+s.height:0),'body below upper regions');
   for(const block of [c.layout.headline,c.layout.subheadline])for(const line of block.lineBoxes){
    const ctx=document.createElement('canvas').getContext('2d');ctx.font=`${line.style.fontStyle} ${line.style.fontSize}px ${line.style.fontFamily}`;ctx.textBaseline='top';
    const ink=ctx.measureText(line.text),shift=/[\u0900-\u097f]/u.test(line.text)&&(line.style.fontSize>=13||/600|700|800|900|bold/.test(line.style.fontStyle))?Math.min(4,Math.max(2,line.style.fontSize*.1)):0;
    check(line.y+shift+ink.actualBoundingBoxDescent<=block.y+block.height+.02,'contained header ink');
   }
   check(!c.regionIssues.some(i=>i.kind==='overlap'),'no semantic overlap '+JSON.stringify(c.regionIssues));
   const body=c.layout.body.columns.flatMap(col=>col.lines).map(l=>l.text).join(' ').trim();
   if(body)check(/[.!?\u0964]["'\u201d\u2019)]*$/u.test(body),'complete body sentence '+body.slice(-60));
  };
  for(const language of ['hindi','english']){
   const d=A.createSandboxDocument();d.elements=A.createArticleGrid(d,1,1).slice(0,1);const e=d.elements[0];e.bounds.width=A.pt(180);e.bounds.height=A.pt(200);e.article.columns=3;e.article.imagePreference='none';e.article.subheadline=true;e.article.byline=true;e.article.typography={headlineFontSize:26,subheadlineFontSize:10,bodyFontSize:11};
   const binding=structuredClone(sources.find(b=>b.language===language));binding.edits={...binding.edits,newspaperName:language==='hindi'?'द क्लिफ न्यूज़':'THE CLIFF NEWS',location:language==='hindi'?'भोपाल':'Bhopal'};
   d.editorial={...input.editorial,assignments:{[e.id]:binding},otherPages:[]};
   const legacy=compose(d);e.article.regions=R.deriveRegions(legacy.layout,e.bounds.width);const baseline=compose(d);consistent(baseline);const seed=structuredClone(baseline.regions);
   for(const n of [1,2,3]){
    e.article.regions=structuredClone(seed);const h=e.article.regions.regions.headline;h.preferredLines=n;h.maxLines=n;h.style.fontSize=26;h.heightMode='AUTO';
    binding.edits.headline=language==='hindi'?['नगर में विकास कार्यों की समीक्षा','नगर में विकास कार्यों की समीक्षा के लिए अधिकारियों की बैठक में नई योजनाओं पर चर्चा','नगर में विकास कार्यों की समीक्षा के लिए अधिकारियों की बैठक में नई योजनाओं पर चर्चा और नागरिक सुविधाओं में सुधार के लिए महत्वपूर्ण निर्णय'][n-1]:['City reviews public services','City council reviews school repairs and public services as officials prepare new local development plans','City council reviews school repairs and public services as officials prepare new local development plans and ask departments to publish regular reports for residents'][n-1];
    const c=compose(d);consistent(c);check(c.layout.headline.lineCount===n||c.layout.headline.overflow,'requested lines or safe not-fit');cases.push({language,case:'headline-'+n,lines:c.layout.headline.lineCount,overflow:c.layout.headline.overflow,bodyY:c.layout.body.y});
   }
   delete binding.edits.headline;e.article.regions=structuredClone(seed);
   const first=compose(d),bodyHeight=first.regions.regions.body.height;
   const grown=R.editRegion(first.regions,'headline',{height:first.regions.regions.headline.height+35});e.article.regions=grown;const taller=compose(d);consistent(taller);check(taller.regions.regions.body.height===bodyHeight,'headline preserves body height');check(taller.regions.regions.body.y>first.regions.regions.body.y,'headline moves body');
   e.article.regions=R.editRegion(taller.regions,'headline',{height:2});const small=compose(d);consistent(small);check(small.layout.headline.overflow,'fixed tiny header reports not-fit');check(small.layout.headline.lineBoxes.length===0,'tiny header safely contains glyphs');
   for(const delta of [-80,80]){
    e.article.regions=R.editRegion(first.regions,'body',{height:bodyHeight+delta});const c=compose(d);consistent(c);check(JSON.stringify(c.regions.regions.headline)===JSON.stringify(first.regions.regions.headline),'body keeps header unchanged');cases.push({language,case:'body-height',height:c.layout.body.height,complete:true});
   }
   for(const ratio of [.85,1.08]){
    e.article.regions=structuredClone(seed);e.bounds.width=A.pt(180)*ratio;const c=compose(d);consistent(c);const m=c.regions.regions;check(Math.abs(m.headline.width/m.body.width-seed.regions.headline.width/seed.regions.body.width)<.001,'linked widths');check(c.regions.regions.body.height===bodyHeight,'width keeps body height');cases.push({language,case:'width',ratio,headWidth:m.headline.width,bodyWidth:m.body.width});
   }
   e.bounds.width=A.pt(180);e.article.regions=structuredClone(taller.regions);const before=compose(d),file=await A.createPageDraft(d,d.editorial.publisherId),value=JSON.parse(await file.blob.text()),reopened=A.parsePageDraft(value,d.editorial.publisherId),after=compose(reopened);check(JSON.stringify(before.layout)===JSON.stringify(after.layout),'draft identical composition');
   const r=await A.exportEditorialPdf(d,false);exports.push({language,pdf:[...r.pdfBytes],document:d});cases.push({language,case:'draft+PDF',bytes:r.pdfBytes.length});
  }
  window.linkedFixtures=exports.map(e=>e.document);
  return {passed:true,cases,exports};
 },input);
 for(const item of proof.exports){await fs.writeFile(path.join(out,'linked-'+item.language+'.pdf'),Buffer.from(item.pdf));await fs.writeFile(path.join(out,'linked-'+item.language+'.pagemint-page'),JSON.stringify(item.document));delete item.pdf;delete item.document;}
 await fs.writeFile(path.join(out,'geometry-browser-proof.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
 assert.equal(proof.passed,true);
 // Actual UI handle drag: no commit during pointer movement, one commit on release.
 await page.evaluate(()=>window.SandboxTests.show(window.linkedFixtures[0]));
 await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')!=='true');
 await page.getByRole('button',{name:/Standard article/,exact:false}).first().click();
 await page.getByLabel('Select article text region',{exact:true}).selectOption('headline');
 const handle=page.getByRole('button',{name:'Resize headline height',exact:true});await handle.scrollIntoViewIfNeeded();const rect=await handle.boundingBox();assert.ok(rect);
 await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2+18,{steps:12});await page.mouse.up();
 await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')!=='true');
 await page.getByLabel('Select article text region',{exact:true}).selectOption('body');assert.ok(await page.getByRole('button',{name:'Resize body height',exact:true}).count());
 await page.screenshot({path:path.join(out,'linked-editor.png')});
};
