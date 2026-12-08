const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 const proof=await page.evaluate(async input=>{
  const A=window.SandboxTests,R=window.SandboxRegions,d=A.createSandboxDocument();d.name='Semantic region print verification';d.elements=A.createArticleGrid(d,1,1);const e=d.elements[0];e.bounds.width=A.pt(180);e.bounds.height=A.pt(220);e.article.typography={headlineFontSize:26,subheadlineFontSize:10,bodyFontSize:12};e.article.columns=3;e.article.imagePreference='none';e.article.subheadline=true;
  const binding=structuredClone(Object.values(input.editorial.assignments).find(b=>b.language==='hindi'));binding.edits={...binding.edits,newspaperName:'द क्लिफ न्यूज़',location:'भोपाल'};
  const source=binding.source.localized?.hindi??binding.source;
  source.bulletins=(source.longBody||source.body).match(/[^।.!?]+[।.!?]/gu).slice(0,4).map(t=>t.trim());
  d.editorial={...input.editorial,assignments:{[e.id]:binding},otherPages:[]};
  const compose=()=>{const c=A.composeEditorialPage(d);if(c.error)throw Error(c.error);return c.articles[0];};
  const legacy=compose();e.article.regions=R.deriveRegions(legacy.layout,e.bounds.width);
  const regions=e.article.regions.regions;
  regions.headline.style.backgroundColor='#fff1d6';regions.headline.style.backgroundOpacity=65;
  regions.subheadline.style.backgroundColor='#dcebea';regions.subheadline.style.backgroundOpacity=45;
  regions.body.style.backgroundColor='#eff8ff';regions.body.style.backgroundOpacity=50;
  regions.body.style.textWidth=100;regions.body.style.textOpacity=90;
  const b=regions.body,by=regions.byline;
  regions.bulletin={...R.createRegion({x:b.x,y:by.y+by.height+3,width:b.width,height:150}),padding:5,count:4,gap:8,orientation:'horizontal',bulletStyle:'square',divider:true,dividerColor:'#087d84',dividerWidth:.5,style:{...b.style,fontSize:10,lineSpacing:1.2,backgroundColor:'#fff1d6',backgroundOpacity:60}};
  const cases=[];
  for(const orientation of ['vertical','horizontal','grid']){
   regions.bulletin.orientation=orientation;const c=compose();cases.push({orientation,count:c.layout.factBox.bullets.length,overflow:c.layout.factBox.bullets.some(b=>b.overflow),issues:c.regionIssues,dividers:c.layout.factBox.dividers?.length??0});
  }
  regions.bulletin.orientation='horizontal';const c=compose();R.validateRegions(e.article.regions);const byline=c.layout.byline,first=c.layout.body.columns.flatMap(col=>col.lines).filter(l=>l.x<byline.x+byline.width&&l.x+l.width>byline.x).sort((a,b)=>a.y-b.y)[0];const ctx=document.createElement('canvas').getContext('2d'),ink=(line)=>{ctx.font=`${line.style.fontStyle||'normal'} ${line.style.fontSize}px ${line.style.fontFamily}`;ctx.textBaseline='top';const m=ctx.measureText(line.text);return {top:line.y-m.actualBoundingBoxAscent,bottom:line.y+m.actualBoundingBoxDescent};};const gap=ink(first).top-Math.max(...byline.lineBoxes.map(l=>ink(l).bottom));if(gap<1||gap>5)throw Error('Bulletin separates automatic byline from body: '+gap);
  const draft=await A.createPageDraft(d,d.editorial.publisherId,true);const roundtrip=A.parsePageDraft(JSON.parse(await draft.blob.text()),d.editorial.publisherId);
  if(c.regionIssues.length)throw Error(JSON.stringify({issues:c.regionIssues,headline:legacy.layout.headline,subheadline:legacy.layout.subheadline,regions:e.article.regions}));
  const pdf=await A.exportEditorialPdf(d,false,{fontsReady:true});
  A.show(d);
  return {draftJSON:await draft.blob.text(),cases,bodyOpacity:c.layout.body.fillOpacity,bulletinOpacity:c.layout.factBox.fillOpacity,coloredRuns:c.layout.headline.lineBoxes.flatMap(l=>l.segments??[]).filter(s=>s.style.fill!=='#111111').length,bodyLastLine:c.layout.body.columns.flatMap(c=>c.lines).at(-1)?.text,regionIssues:c.regionIssues,draft:JSON.stringify(roundtrip).includes('backgroundOpacity'),pdfBytes:Array.from(pdf.pdfBytes),pdfPages:pdf.pageCount,preflight:pdf.preflight};
 },input);
 await fs.writeFile(path.join(out,'semantic-regions.pagemint-page'),proof.draftJSON);delete proof.draftJSON;await fs.writeFile(path.join(out,'semantic-regions.pdf'),Buffer.from(proof.pdfBytes));delete proof.pdfBytes;
 await fs.writeFile(path.join(out,'phase4-formatting.json'),JSON.stringify(proof,null,2));
 for(const test of proof.cases){assert.equal(test.count,4);assert.equal(test.overflow,false,JSON.stringify(test));assert.deepEqual(test.issues,[]);}
 assert.equal(proof.bodyOpacity,.5);assert.equal(proof.bulletinOpacity,.6);assert.ok(proof.coloredRuns>0);assert.match(proof.bodyLastLine,/[।.!?]\s*$/u);assert.equal(proof.pdfPages,1);
 await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')!=='true');await page.screenshot({path:path.join(out,'semantic-regions.png'),fullPage:false});console.log(JSON.stringify(proof));
};
