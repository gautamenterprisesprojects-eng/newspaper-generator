const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 page.setDefaultTimeout(240000);
 const proof=await page.evaluate(async input=>{
  const A=window.SandboxTests,N=window.SandboxNewspaper,R=window.SandboxRegions,ctx=document.createElement('canvas').getContext('2d'),cases=[],documents=[];
  const bindings=[...Object.values(input.editorial.assignments),...input.editorial.otherPages.flatMap(p=>Object.values(p.assignments))];
  const check=(v,m)=>{if(!v)throw Error(m);};
  const ink=(block,body=false)=>(block?A.layoutFrameTextBlock(block).block.lineBoxes:[]).flatMap(line=>line.segments?.length?line.segments:[line]).filter(l=>l.text.trim()&&l.role!=='byline-dot').map(l=>{ctx.font=`${l.style.fontStyle||'normal'} ${l.style.fontSize}px ${l.style.fontFamily}`;ctx.textBaseline=body?'alphabetic':'top';const m=ctx.measureText(l.text),shift=body?l.style.fontSize*.78:/[\u0900-\u097f]/u.test(l.text)&&(l.style.fontSize>=13||/600|700|800|900|bold/.test(l.style.fontStyle))?Math.min(4,Math.max(2,l.style.fontSize*.1)):0;return{text:l.text,x:l.x,top:l.y+shift-m.actualBoundingBoxAscent,bottom:l.y+shift+m.actualBoundingBoxDescent,width:l.width};});
  const overlap=(a,b)=>a.x<b.x+b.width-.6&&a.x+a.width>b.x+.6&&a.top<b.bottom-.6&&a.bottom>b.top+.6;
  const compose=d=>{const r=A.composeEditorialPage(d);check(!r.error,r.error);return r.articles[0];};
  for(const language of ['hindi','english'])for(const columns of [2,3])for(const tinted of [false,true])for(const position of ['left','right','wide']){
   const d=A.createSandboxDocument();d.elements=A.createArticleGrid(d,1,1).slice(0,1);const e=d.elements[0];e.bounds.width=A.pt(180);e.bounds.height=A.pt(210);Object.assign(e.article,{columns,subheadline:true,byline:true,caption:true,imagePreference:'optional',typography:{headlineFontSize:24,subheadlineFontSize:12,bodyFontSize:10},appearance:tinted?{headlineBackgroundColor:'#fff1d6',subheadlineBackgroundColor:'#edf3f8',bodyBackgroundColor:'#eee9df'}:{}});
   const cw=(e.bounds.width-A.pt(3)-(columns-1)*A.pt(2))/columns,w=cw*(position==='wide'?1.5:1),image=A.createElement('image',{x:e.bounds.x+A.pt(1.5)+(position==='right'?e.bounds.width-A.pt(3)-w:0),y:e.bounds.y,width:w,height:A.pt(35)},'standard',e.id);d.elements.push(image);
   const b=structuredClone(bindings.find(b=>b.language===language));b.edits={...b.edits,newspaperName:'Hindi Ke Phool',location:language==='hindi'?'भोपाल':'Bhopal',subheadline:language==='hindi'?'स्थानीय सेवाओं को बेहतर बनाने की तैयारी':'Officials review plans for local services'};d.editorial={...input.editorial,assignments:{[e.id]:b},otherPages:[]};
   const c=compose(d),m=c.regions.regions,l=c.layout,head=ink(l.headline),sub=ink(l.subheadline),by=ink(l.byline),cap=ink(l.caption?.textBlock),body=l.body.columns.flatMap(col=>ink({lineBoxes:col.lines},true)),photo={...l.image,top:l.image.y,bottom:l.image.y+l.image.height};
   const errors=[];if(c.regionIssues.length)errors.push(...c.regionIssues.map(i=>i.message));
   if(!/700|bold/.test(l.byline.style.fontStyle))errors.push('byline not bold');
   if(!l.subheadline.text||l.subheadline.style.fontSize>=l.headline.style.fontSize)errors.push('subheadline hierarchy');
   if(m.subheadline.y<m.headline.y+m.headline.height||m.body.y<m.subheadline.y+m.subheadline.height)errors.push('upper stack overlap');
   for(const a of body)for(const x of [...head,...sub,...by,...cap,photo])if(overlap(a,x))errors.push('body collision');
   for(const a of [...head,...sub,...by,...cap])if(overlap(a,photo))errors.push('photo collision');
   for(const key of ['headline','subheadline','body','caption']){const r=m[key];if(r.visible&&r.style.backgroundColor!=='none'&&r.padding<2.5)errors.push(key+' padding');}
   const p=m.caption;if(p.style.backgroundColor==='none'||p.style.textColor==='#111111')errors.push('caption tint absent');
   const clearance={captionTop:Math.min(...cap.map(x=>x.top))-p.y,captionBottom:p.y+p.height-Math.max(...cap.map(x=>x.bottom)),bodyTop:Math.min(...body.map(x=>x.top))-m.body.y};
   if(clearance.captionTop<2.4||clearance.captionBottom<2.4)errors.push('caption optical padding');
   for(const [key,lines]of [['headline',head],['subheadline',sub],['caption',cap]]){const r=m[key];if(r.visible&&r.style.backgroundColor!=='none'){const left=Math.min(...lines.map(x=>x.x))-r.x,right=r.x+r.width-Math.max(...lines.map(x=>x.x+x.width));if(left<2.4||right<2.3)errors.push(key+' rendered horizontal padding '+left+'/'+right);}}
   if(tinted&&clearance.bodyTop<1.9)errors.push('body optical top padding '+clearance.bodyTop);
   cases.push({language,columns,tinted,position,clearance,diagnostic:errors.length?{byline:m.byline,caption:m.caption,image:l.image}:undefined,errors:[...new Set(errors)]});
   if(language==='hindi'&&columns===3&&tinted&&position==='wide'){e.article.regions=c.regions;documents.push(d);}
  }
  window.newspaperFixtures=documents;return {passed:cases.every(c=>!c.errors.length),cases};
 },input);
 await fs.writeFile(path.join(out,'newspaper-geometry-proof.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify({passed:proof.passed,cases:proof.cases.length,failures:proof.cases.filter(c=>c.errors.length)}));assert.equal(proof.passed,true);
 const palettes=await page.evaluate(async()=>{
  const A=window.SandboxTests,N=window.SandboxNewspaper,d=structuredClone(window.newspaperFixtures[0]),id=d.elements[0].id,results=[];
  for(const tint of N.captionTints){d.elements[0].article.regions.regions.caption=N.withCaptionTint(d.elements[0].article.regions.regions.caption,tint.id);const c=A.composeEditorialPage(d).articles[0];if(c.regionIssues.length)throw Error(JSON.stringify(c.regionIssues));const p=await A.exportEditorialPdf(d,false);results.push({id:tint.id,bytes:[...p.pdfBytes],background:c.regions.regions.caption.style.backgroundColor});}
  const file=await A.createPageDraft(d,d.editorial.publisherId),v=JSON.parse(await file.blob.text()),again=A.parsePageDraft(v,d.editorial.publisherId);if(JSON.stringify(again)!==JSON.stringify(v.document))throw Error('Caption draft roundtrip');window.newspaperDraft=v;return results;
 });
 for(const p of palettes)await fs.writeFile(path.join(out,'caption-'+p.id+'.pdf'),Buffer.from(p.bytes));
 const draft=await page.evaluate(()=>window.newspaperDraft);await fs.writeFile(path.join(out,'newspaper-fixture.pagemint-page'),JSON.stringify(draft));
 await page.evaluate(()=>window.SandboxTests.show(window.newspaperDraft.document));await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');await page.getByRole('button',{name:/Standard article/}).first().click();
 assert.equal(await page.getByRole('button',{name:'Replace image',exact:true}).count(),1);
 await page.getByLabel('Select article text region',{exact:true}).selectOption('caption');for(const id of ['grey','blue','green','peach','lilac'])await page.getByRole('button',{name:'Caption tint '+id,exact:true}).click();await page.getByRole('button',{name:'Close region toolbar',exact:true}).click();
 // A real file selection exercises decoding and the page-only replacement path.
 await page.getByRole('button',{name:'Replace image',exact:true}).click();await page.getByLabel('Replace story image',{exact:true}).setInputFiles({name:'new-photo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAFElEQVR4nGOctvMsAzbAhFWUThIAPCICKKp6gm8AAAAASUVORK5CYII=','base64')});await page.getByRole('status').filter({hasText:'Image replaced.'}).waitFor();await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
 await page.screenshot({path:path.join(out,'newspaper-editor.png')});
 await fs.writeFile(path.join(out,'newspaper-ui-proof.json'),JSON.stringify({passed:true,captionPalettes:palettes.map(p=>p.id),photoFileDecodedAndReplaced:true,pageDraftRoundtrip:true},null,2));
};
