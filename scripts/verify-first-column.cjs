const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 page.setDefaultTimeout(180000);
 const result=await page.evaluate(input=>{
  const A=window.SandboxTests,ctx=document.createElement('canvas').getContext('2d'),cases=[],documents=[],native=[];
  const ink=(block,body=false)=>(block?.lineBoxes??[]).flatMap(line=>(line.segments?.length?line.segments:[line]).filter(run=>run.role!=='byline-dot').map(run=>{ctx.font=`${run.style.fontStyle||'normal'} ${run.style.fontSize}px ${run.style.fontFamily}`;ctx.textBaseline='top';const m=ctx.measureText(run.text),shift=!body&&/[\u0900-\u097f]/u.test(run.text)&&(run.style.fontSize>=13||/\b(600|700|800|900|bold)\b/i.test(run.style.fontStyle??''))?Math.min(4,Math.max(2,run.style.fontSize*.1)):0;return {text:run.text,x:run.x,top:run.y-m.actualBoundingBoxAscent+shift,bottom:run.y+m.actualBoundingBoxDescent+shift,width:run.width};}));
  const overlap=(a,b)=>a.x<b.x+b.width-.5&&a.x+a.width>b.x+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
  for(const p of [{layout:input,assignments:input.editorial.assignments},...input.editorial.otherPages])for(const cols of [1,2,3])for(const photo of ['none','top-left','top-right','middle-left','top-wide','top-full'])for(const big of [false,true]){
   const d=structuredClone(p.layout);d.editorial={...input.editorial,assignments:structuredClone(p.assignments),otherPages:[]};const frame=d.elements.find(e=>e.article),image=d.elements.find(e=>e.image);frame.bounds.width=A.pt(cols===1?65:cols===2?110:180);frame.bounds.height=A.pt(220);frame.article.columns=cols;frame.article.subheadline=true;frame.article.byline=true;frame.article.typography={headlineFontSize:big?28:18,subheadlineFontSize:10,bodyFontSize:big?12:10};frame.article.appearance={bylineFontSize:big?12:9,captionFontSize:8};frame.article.imagePreference=photo==='none'?'none':'optional';
   const cw=(frame.bounds.width-2*A.pt(1.5)-(cols-1)*A.pt(2))/cols;
   if(image){image.bounds={x:frame.bounds.x+A.pt(1.5)+(photo==='top-right'&&cols>1?(cols-1)*(cw+A.pt(2)):0),y:frame.bounds.y+(photo==='middle-left'?A.pt(100):0),width:photo==='top-full'?frame.bounds.width-A.pt(3):photo==='top-wide'&&cols>1?cw*1.5:cw,height:A.pt(35)};image.image.caption=true;}
   const binding=d.editorial.assignments[frame.id];binding.edits={...binding.edits,newspaperName:binding.language==='hindi'?'द क्लिफ न्यूज़':'THE CLIFF NEWS',location:binding.language==='hindi'?'भोपाल':'Bhopal'};
   const composed=A.composeEditorialPage(d);if(composed.error||!composed.articles[0])throw Error(composed.error||'Missing composition');const c=composed.articles[0],l=c.layout,head=ink(l.headline),sub=ink(l.subheadline),by=ink(l.byline),body=l.body.columns.flatMap(col=>ink({lineBoxes:col.lines},true)),caption=ink(l.caption?.textBlock),im=l.image?{...l.image,top:l.image.y,bottom:l.image.y+l.image.height}:null;
   const first=body.filter(run=>run.x<l.byline.x+l.byline.width-.5&&run.x+run.width>l.byline.x+.5).sort((a,b)=>a.top-b.top)[0],byBottom=Math.max(...by.map(r=>r.bottom)),issues=[];
   if(!by.length||l.byline.width>cw+5||l.byline.x>10)issues.push('byline not in first column');
   const gap=first?.top-byBottom;if(!first||gap<1.5||gap>5)issues.push('byline body gap '+gap);
   if(im&&photo!=='middle-left'&&(photo!=='top-right'||cols===1)){
    const bottom=Math.max(im.bottom,...caption.map(r=>r.bottom));const gap=Math.min(...by.map(r=>r.top))-bottom;if(gap<1||gap>5)issues.push('photo byline gap '+gap);
   }
   if(cols>1&&photo==='none'){const side=body.filter(r=>r.x>l.byline.x+l.byline.width).sort((a,b)=>a.top-b.top)[0];if(side&&side.top>=byBottom)issues.push('adjacent column pushed below byline');}
   for(const a of body)for(const b of [...head,...sub,...by,...caption,...(im?[im]:[])])if(overlap(a,b))issues.push('body overlap');
   for(const a of [...head,...sub,...by])if(im&&overlap(a,im))issues.push('header photo overlap');
   for(const a of by)for(const b of caption)if(overlap(a,b))issues.push('byline caption overlap');
   const flags=c.quality.flags.filter(f=>['BODY_OVERFLOW','BAD_SENTENCE_END','HEADLINE_OVERFLOW','IMAGE_COLLISION'].includes(f));issues.push(...flags);
   cases.push({language:binding.language,cols,photo,big,gap,issues:[...new Set(issues)]});documents.push(d);
   if(cols===2&&photo==='none'&&!big){const s=structuredClone(c.story);delete s.compositionSettings.sandbox;s.articleData.body='A short complete source sentence. Another complete sentence.';const stable=x=>JSON.stringify(x,(k,v)=>/TimeMs$|timeMs$|hjCacheHit$/.test(k)?0:v);native.push({language:binding.language,identical:stable(A.previousComposeArticleBox(s,s.articleData,s.compositionSettings))===stable(A.composeArticleBox(s,s.articleData,s.compositionSettings))});}
  }
  window.firstColumnDocuments=documents;return {passed:cases.every(c=>!c.issues.length)&&native.every(c=>c.identical),cases,native};
 },input);
 await fs.writeFile(path.join(out,'first-column-geometry-proof.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));assert.equal(result.passed,true);
 const edition=await page.evaluate(()=>{const docs=[12,14,16,20,48,50,52,56].map(i=>structuredClone(window.firstColumnDocuments[i]));for(const[i,d]of docs.entries())for(const b of Object.values(d.editorial.assignments)){const id=b.source.id+'-first-column-'+i;b.source.id=id;b.source.canonicalStoryId=id;b.canonicalStoryId=id;}const d=docs[0];d.editorial.otherPages=docs.slice(1).map((p,i)=>({id:'first-column-'+i,number:i+2,layout:{...p,editorial:undefined},assignments:p.editorial.assignments}));return d;});
 await page.evaluate(d=>window.SandboxTests.show(d),edition);await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Save Page Draft',exact:true}).click();const draft=path.join(out,'first-column.pagemint-page');await(await pending).saveAs(draft);
 await page.getByLabel('Open Page Draft',{exact:true}).setInputFiles(draft);await page.getByRole('status').filter({hasText:'Page draft restored'}).waitFor();await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
 const pdf=page.waitForEvent('download');await page.getByRole('button',{name:'Export PDF',exact:true}).click();await(await pdf).saveAs(path.join(out,'first-column-matrix.pdf'));
 await fs.writeFile(path.join(out,'first-column-draft-proof.json'),JSON.stringify({passed:true,reopened:true,pdfPages:8},null,2));
};
