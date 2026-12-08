module.exports=async({page,source,out,fs,path})=>{
 await page.evaluate(()=>document.fonts.ready);
 const result=await page.evaluate(document=>{
  const A=window.SandboxTests, results=[],docs=[];
  const ctx=window.document.createElement('canvas').getContext('2d');
  const edges=block=>block?.lineBoxes?.flatMap(l=>(l.segments?.length?l.segments:[l]).map(r=>{
   ctx.font=`${r.style.fontStyle||'normal'} ${r.style.fontSize}px ${r.style.fontFamily}`;ctx.textBaseline='top';const m=ctx.measureText(r.text);
   return {text:r.text,x:r.x,y:r.y,width:r.width,top:r.y-m.actualBoundingBoxAscent,bottom:r.y+m.actualBoundingBoxDescent,size:r.style.fontSize};
  }))||[];
  for(const p of [{layout:document,assignments:document.editorial.assignments},...document.editorial.otherPages]){
   for(const columns of [1,2,3])for(const placement of ['interior','right']){
    const d=structuredClone(p.layout);d.editorial={...document.editorial,assignments:structuredClone(p.assignments),otherPages:[]};
    const e=d.elements.find(e=>e.article),photo=d.elements.find(e=>e.image);e.bounds.width=A.pt(columns===1?65:columns===2?90:210);e.bounds.height=A.pt(200);e.article.columns=columns;e.article.subheadline=true;e.article.byline=true;
    const b=d.editorial.assignments[e.id];b.edits={...b.edits,subheadline:b.source.localized?.[b.language]?.headline||b.source.headline};
    if(photo){photo.bounds={x:e.bounds.x+e.bounds.width*.52,y:e.bounds.y+A.pt(42),width:e.bounds.width*.44,height:A.pt(44)};if(placement==='right')photo.bounds.width=e.bounds.width*.48-8;}
    const c=A.composeEditorialPage(d).articles[0],l=c.layout;
    const body=l.body.columns.map(col=>({...col,lines:edges({lineBoxes:col.lines})}));
    results.push({language:b.language,columns,placement,expectedSubheadline:b.edits.subheadline,headline:edges(l.headline),subheadline:edges(l.subheadline),byline:edges(l.byline),caption:edges(l.caption?.textBlock),image:l.image,body,flags:c.quality.flags});
    docs.push(d);
   }
  }
  window.geometryDocuments=docs;return results;
 },source);
 await fs.writeFile(path.join(out,'geometry-'+(process.argv.includes('--after')?'after':'before')+'.json'),JSON.stringify(result,null,2));
 const assert=require('node:assert/strict'),proof=[];
 for(const r of result){
  assert.equal(new Set(r.subheadline.map(x=>x.y)).size,1);
  const clean=s=>s.replace(/\s+/gu,' ').replace(/[.!?।॥:]+$/u,'').trim();assert.equal(clean(r.subheadline.map(x=>x.text).join('')),clean(r.expectedSubheadline));
  const titleBottom=Math.max(...r.headline.map(x=>x.bottom)),subTop=Math.min(...r.subheadline.map(x=>x.top)),subBottom=Math.max(...r.subheadline.map(x=>x.bottom)),byTop=Math.min(...r.byline.map(x=>x.top));
  assert.ok(Math.abs(subTop-titleBottom-3)<.1);assert.ok(Math.abs(byTop-subBottom-3)<.1);
  const capBottom=Math.max(...r.caption.map(x=>x.bottom)),capTop=Math.min(...r.caption.map(x=>x.top));
  assert.ok(capTop-r.image.y-r.image.height>=1.3);
  const below=r.body.flatMap(b=>b.lines).filter(x=>x.top>capBottom&&x.x<r.image.x+r.image.width&&x.x+x.width>r.image.x);
  if(below.length)assert.ok(Math.min(...below.map(x=>x.top))-capBottom<8);
  const beside=r.body.flatMap(b=>b.lines).filter(x=>x.top<r.image.y+r.image.height&&x.bottom>r.image.y&&x.x<r.image.x);
  if(beside.length)assert.ok(Math.min(...beside.map(x=>r.image.x-x.x-x.width))>=3.2);
  const overlap=(a,b)=>a.x<b.x+b.width-.2&&a.x+a.width>b.x+.2&&a.top<b.bottom-.2&&a.bottom>b.top+.2;
  const body=r.body.flatMap(b=>b.lines),image={...r.image,top:r.image.y,bottom:r.image.y+r.image.height};
  for(const a of body){assert.ok(!overlap(a,image),'Body crosses photo');for(const b of [...r.headline,...r.subheadline,...r.byline,...r.caption])assert.ok(!overlap(a,b),'Body crosses heading/byline/caption');}
  for(let i=0;i<body.length;i++)for(let j=i+1;j<body.length;j++)assert.ok(!overlap(body[i],body[j]),'Body text overlaps');
  assert.ok(!r.flags.some(x=>['IMAGE_COLLISION','HEADLINE_OVERFLOW','BODY_OVERFLOW','BAD_SENTENCE_END'].includes(x)));
  proof.push({language:r.language,columns:r.columns,placement:r.placement,subheadlineRows:1,allWordsPreserved:true,noTextOrMediaOverlaps:true,headerGaps:3,captionToBodyGap:below.length?Math.min(...below.map(x=>x.top))-capBottom:null,photoSideClearance:beside.length?Math.min(...beside.map(x=>r.image.x-x.x-x.width)):null});
 }
 await fs.writeFile(path.join(out,'spacing-proof.json'),JSON.stringify({passed:true,cases:proof},null,2));console.log(JSON.stringify(proof,null,2));
 if(process.argv.includes('--native')){const unchanged=await page.evaluate(()=>{
  const A=window.SandboxTests,checks=[];
  for(const d of window.geometryDocuments.filter((_,i)=>i%2===0)){
   const c=A.composeEditorialPage(d).articles[0];
   for(const photo of [true,false]){
    const story=structuredClone(c.story);delete story.compositionSettings.sandbox;story.imageEnabled=photo;
    story.articleData.body='A short real source sentence. Another complete sentence.';
    const before=A.previousComposeArticleBox(story,story.articleData,story.compositionSettings),after=A.composeArticleBox(story,story.articleData,story.compositionSettings);
    const stable=x=>JSON.stringify(x,(k,v)=>/TimeMs$|timeMs$/.test(k)?0:v);
    checks.push({language:story.contentLanguage,columns:story.articleData.columnCount,photo,identical:stable(before)===stable(after),before,after});
   }
  }return checks;
 });await fs.writeFile(path.join(out,'native-regression-proof.json'),JSON.stringify({passed:unchanged.every(c=>c.identical),cases:unchanged},null,2));assert.ok(unchanged.every(c=>c.identical));}
 const docs=await page.evaluate(()=>window.geometryDocuments);await fs.writeFile(path.join(out,'fractional-photo-documents.json'),JSON.stringify(docs));
 for(const lang of ['english','hindi']){
  const d=docs.find(d=>Object.values(d.editorial.assignments)[0].language===lang&&d.elements.find(e=>e.article).article.columns===3);
  await page.evaluate(d=>window.SandboxTests.show(d),d);await page.waitForTimeout(500);
  await page.screenshot({path:path.join(out,'fractional-'+lang+'.png'),fullPage:true});
  const pending=page.waitForEvent('download',{timeout:90000});pending.catch(()=>{});await page.getByRole('button',{name:'Export PDF',exact:true}).click();await(await pending).saveAs(path.join(out,'fractional-'+lang+'.pdf'));
 }
};
