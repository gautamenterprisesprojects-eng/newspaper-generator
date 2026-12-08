const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 page.setDefaultTimeout(240000);
 const pool=JSON.parse(await fs.readFile(path.join(out,'portable-news-pool.json'),'utf8'));
 const pagesOnly=process.argv.includes('--pages-only');
 let matrix=pagesOnly?JSON.parse(await fs.readFile(path.join(out,'variety-matrix-proof.json'),'utf8')):await page.evaluate(({input,probe})=>{
  const A=window.SandboxTests,ctx=document.createElement('canvas').getContext('2d'),bindings=[...Object.values(input.editorial.assignments),...input.editorial.otherPages.flatMap(p=>Object.values(p.assignments))],cases=[];
  const ink=(block,body=false)=>(block?A.layoutFrameTextBlock(block).block.lineBoxes:[]).flatMap(l=>l.segments?.length?l.segments:[l]).filter(l=>l.text.trim()&&l.role!=='byline-dot').map(l=>{ctx.font=`${l.style.fontStyle||'normal'} ${l.style.fontSize}px ${l.style.fontFamily}`;ctx.textBaseline=body?'alphabetic':'top';const m=ctx.measureText(l.text),shift=body?l.style.fontSize*.78:/[\u0900-\u097f]/u.test(l.text)&&(l.style.fontSize>=13||/600|700|800|900|bold/.test(l.style.fontStyle))?Math.min(4,Math.max(2,l.style.fontSize*.1)):0;return {x:l.x,width:l.width,top:l.y+shift-m.actualBoundingBoxAscent,bottom:l.y+shift+m.actualBoundingBoxDescent};});
  const overlaps=(a,b)=>a.x<b.x+b.width-.6&&a.x+a.width>b.x+.6&&a.top<b.bottom-.6&&a.bottom>b.top+.6;
  for(const language of ['hindi','english'])for(const columns of [1,2,3])for(const tinted of [false,true])for(const photo of ['left','wide','right','none']){
   if(probe&&!((language==='english'&&tinted&&(columns===3?photo==='right':photo==='none'))||(language==='hindi'&&columns===3&&tinted&&photo==='wide')))continue;
   const d=A.createSandboxDocument(),e=A.createElement('article',{x:30,y:80,width:A.pt(columns===1?65:columns===2?120:180),height:A.pt(220)});d.elements=[e];Object.assign(e.article,{columns,subheadline:true,typography:{headlineFontSize:columns===1?17:24,subheadlineFontSize:9,bodyFontSize:10},appearance:tinted?{headlineBackgroundColor:'#fff1d6',subheadlineBackgroundColor:'#edf3f8',bodyBackgroundColor:'#eee9df'}:{}});
   if(photo!=='none'){const cw=(e.bounds.width-A.pt(3)-(columns-1)*A.pt(2))/columns,w=cw*(photo==='wide'&&columns>1?1.5:1);d.elements.push(A.createElement('image',{x:e.bounds.x+A.pt(1.5)+(photo==='right'?e.bounds.width-A.pt(3)-w:0),y:e.bounds.y,width:w,height:A.pt(32)},'standard',e.id));}else e.article.imagePreference='none';
   const b=structuredClone(bindings.find(b=>b.language===language));b.headlineFormatting=undefined;b.edits={...b.edits,newspaperName:'PageMint',location:'Bhopal',subheadline:language==='hindi'?'विशेष रिपोर्ट':'News update'};d.editorial={...input.editorial,assignments:{[e.id]:b},otherPages:[]};let c=A.composeEditorialPage(d).articles[0];if(!c)throw Error('No composition');const l=c.layout,r=c.regions.regions,head=ink(l.headline),sub=ink(l.subheadline),by=ink(l.byline),cap=ink(l.caption?.textBlock),body=l.body.columns.flatMap(v=>ink({lineBoxes:v.lines},true)),im=l.image?{...l.image,top:l.image.y,bottom:l.image.y+l.image.height}:null,errors=c.regionIssues.map(i=>i.message);
   for(const a of body)for(const other of [...head,...sub,...by,...cap,...(im?[im]:[])])if(overlaps(a,other))errors.push('Body ink collision');
   for(const a of [...head,...sub,...by,...cap])if(im&&overlaps(a,im))errors.push('Photo collision');
   const upper=Math.max(...[r.headline,r.subheadline].filter(v=>v?.visible).map(v=>v.y+v.height));let gaps=[];
   for(const col of l.body.columns){if(!col.lines.length)continue;const first=ink({lineBoxes:[col.lines[0]]},true)[0];if(im&&(first.top>=im.bottom-1||!(first.x+first.width<=im.x||first.x>=im.x+im.width)))continue;if(first.x<l.byline.x+l.byline.width&&first.x+first.width>l.byline.x)continue;const gap=first.top-(im?.y??upper+1.5);gaps.push(gap);if(gap>8.1||gap<-.5)errors.push('Extra top rows: '+gap);}
   // Persist resolved geometry and recompose repeatedly: AUTO labels must not
   // drift after their top photo has been compacted to the heading stack.
   const diff=(a,b,p='')=>{if(JSON.stringify(a)===JSON.stringify(b))return [];if(a&&b&&typeof a==='object'&&typeof b==='object')return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>diff(a[k],b[k],p+'.'+k)).slice(0,5);return [{p,before:a,after:b}];};
   const clean=v=>JSON.stringify(v,(k,v)=>k==='metrics'||/TimeMs$/.test(k)?undefined:typeof v==='number'?Number(v.toFixed(7)):v),expected=clean(l);for(let n=0;n<3;n++){e.article.regions=c.regions;c=A.composeEditorialPage(d).articles[0];if(clean(c.layout)!==expected)errors.push('Geometry drifts on reopen '+n+' '+JSON.stringify(diff(JSON.parse(expected),JSON.parse(clean(c.layout)))));}
   cases.push({language,columns,tinted,photo,topGapsPt:gaps,errors:[...new Set(errors)]});
   if(language==='hindi'&&columns===3&&tinted&&photo==='wide')window.topflowFixture=d;
  }
  return {passed:cases.every(c=>!c.errors.length),cases};
 },{input,probe:process.argv.includes('--drift-probe')||process.argv.includes('--repair-matrix')});
 if(process.argv.includes('--repair-matrix')){assert.equal(matrix.passed,true,JSON.stringify(matrix));const old=JSON.parse(await fs.readFile(path.join(out,'matrix-before-cache-filter.json'),'utf8'));assert.equal(old.cases.length,48);const key=c=>[c.language,c.columns,c.tinted,c.photo].join(':'),fresh=new Map(matrix.cases.map(c=>[key(c),c]));await fs.writeFile(path.join(out,'matrix-targeted-proof.json'),JSON.stringify(matrix,null,2));for(const c of old.cases)if(c.errors.length)assert.ok(fresh.has(key(c)));old.cases=old.cases.map(c=>fresh.get(key(c))??c);old.passed=old.cases.every(c=>!c.errors.length);old.incrementalRerun={refreshedCases:fresh.size,reason:'Exclude cache diagnostics from geometry equality; physical coordinates/styles/images remain compared.'};matrix=old;}
 await fs.writeFile(path.join(out,'variety-matrix-proof.json'),JSON.stringify(matrix,null,2));console.log(JSON.stringify({passed:matrix.passed,cases:matrix.cases.length,failures:matrix.cases.filter(c=>c.errors.length)}));assert.equal(matrix.passed,true);
 const fixture=pagesOnly?JSON.parse(await fs.readFile(path.join(out,'flow-hindi.pagemint-page'),'utf8')):await page.evaluate(async()=>{const d=window.topflowFixture,f=await window.SandboxTests.createPageDraft(d,d.editorial.publisherId);return JSON.parse(await f.blob.text());});await fs.writeFile(path.join(out,'flow-hindi.pagemint-page'),JSON.stringify(fixture));
 const resumeSix=process.argv.includes('--resume-six');
 const layouts=await page.evaluate(({input,pool,resumeSix})=>{
  const A=window.SandboxTests,docs=[],names=['Lead and sidebars','Balanced four','Nine story grid','Feature bands','Asymmetric news grid','Hindi and English mix'];
  const rect=(x,y,w,h)=>({x,y,width:w,height:h});
  for(let n=0;n<6;n++){
   if(resumeSix&&n!==5)continue;
   const d=A.createSandboxDocument();d.name=names[n];d.description='PageMint layout and photo-flow verification';const m=d.pageMaster,x=m.contentX*72,y=m.contentY*72,w=m.contentWidth*72,h=m.contentHeight*72,g=6,a=(w-g)/2,t=(w-2*g)/3,q=(w-3*g)/4;let boxes=[];
   if(n===0){const z=(w-g)*2/3,k=h*.52;boxes=[rect(x,y,z,k),rect(x+z+g,y,w-z-g,k),...[0,1,2].map(i=>rect(x+i*(t+g),y+k+g,t,h-k-g))];}
   if(n===1)boxes=[0,1,2,3].map(i=>rect(x+i%2*(a+g),y+Math.floor(i/2)*((h-g)/2+g),a,(h-g)/2));
   if(n===2)boxes=Array.from({length:9},(_,i)=>rect(x+i%3*(t+g),y+Math.floor(i/3)*((h-2*g)/3+g),t,(h-2*g)/3));
   if(n===3){const k=h*.29,j=h*.31;boxes=[rect(x,y,w,k),rect(x,y+k+g,a,j),rect(x+a+g,y+k+g,a,j),...[0,1,2,3].map(i=>rect(x+i*(q+g),y+k+j+2*g,q,h-k-j-2*g))];}
   if(n===4){const k=(h-2*g)/3,z=(w-g)*.6;boxes=[rect(x,y,z,k),rect(x+z+g,y,w-z-g,k),...[0,1,2].map(i=>rect(x+i*(t+g),y+k+g,t,k)),rect(x,y+2*(k+g),a,k),rect(x+a+g,y+2*(k+g),a,k)];}
   if(n===5)boxes=Array.from({length:8},(_,i)=>rect(x+i%2*(a+g),y+Math.floor(i/2)*((h-3*g)/4+g),a,(h-3*g)/4));
   d.editorial={...input.editorial,documentId:d.id,pageId:crypto.randomUUID(),pageNumber:1,assignments:{},otherPages:[]};
   const usedStories=new Set();
   for(const [i,bounds]of boxes.entries()){
    const lang=n===5&&i%2?'english':'hindi',source=structuredClone(pool[lang].find(s=>!usedStories.has(s.id)));if(!source)throw Error('Not enough distinct public stories');usedStories.add(source.id);const e=A.createElement('article',bounds,i===0?'lead':'standard'),mm=bounds.width*25.4/72,cols=Math.max(1,Math.ceil(mm/78));Object.assign(e.article,{columns:cols,readingOrder:i,subheadline:bounds.width>300,headlineMaxLines:4,typography:{headlineFontSize:i===0?22:18,subheadlineFontSize:9,bodyFontSize:9.5},appearance:(n+i)%2?{headlineBackgroundColor:['#fff1d6','#edf3f8','#edf4ee'][n%3],subheadlineBackgroundColor:'#f3eef8',bodyBackgroundColor:'#f7f4ed'}:{}});d.elements.push(e);
    const hasPhoto=!!source.imageUrl&&(i+n)%4!==3;e.article.imagePreference=hasPhoto?'optional':'none';
    if(hasPhoto){const cw=(bounds.width-A.pt(3)-(cols-1)*g)/cols,pw=Math.min(bounds.width-A.pt(3),cw*((i+n)%3===1&&cols>1?1.5:1)),right=(i+n)%3===2,im=A.createElement('image',{x:bounds.x+A.pt(1.5)+(right?bounds.width-A.pt(3)-pw:0),y:bounds.y,width:pw,height:A.pt(n===3&&i===0?38:27)},'standard',e.id);d.elements.push(im);}
    d.editorial.assignments[e.id]={canonicalStoryId:source.id,source,language:lang,variant:'auto',edits:{newspaperName:'PageMint',location:lang==='hindi'?'भोपाल':'Bhopal',subheadline:lang==='hindi'?'विशेष रिपोर्ट':'News update'}};
   }
   const report=A.validateLayout(d);if(!report.valid)throw Error(JSON.stringify({name:d.name,issues:report.issues}));const c=A.composeEditorialPage(d);if(c.error)throw Error(c.error);const issues=c.articles.flatMap(a=>a.regionIssues.map(v=>a.story.name+': '+v.message));if(issues.length)throw Error(JSON.stringify({name:d.name,issues}));for(const a of c.articles)d.elements.find(e=>e.id===a.story.id).article.regions=a.regions;
   docs.push(d);
  }
  window.varietyDocs=docs;return docs.map((d,i)=>({name:d.name,index:resumeSix?5:i,docIndex:i,articles:d.elements.filter(e=>e.article).length,photos:d.elements.filter(e=>e.image).length,columns:[...new Set(d.elements.filter(e=>e.article).map(e=>e.article.columns))]}));
 },{input,pool,resumeSix});
 const allLayouts=resumeSix?[...JSON.parse(await fs.readFile(path.join(out,'layout-variety.json'),'utf8')).slice(0,5),...layouts]:layouts;
 await fs.writeFile(path.join(out,'layout-variety.json'),JSON.stringify(allLayouts,null,2));
 for(const info of layouts){
  const data=await page.evaluate(async i=>{const A=window.SandboxTests,d=window.varietyDocs[i],file=await A.createPageDraft(d,d.editorial.publisherId),draft=JSON.parse(await file.blob.text()),again=A.parsePageDraft(draft,d.editorial.publisherId);if(JSON.stringify(again)!==JSON.stringify(draft.document))throw Error('Draft changed');const {editorial,...layout}=d;return {draft,layout:{format:'pagemint-layout-draft',fileVersion:1,document:layout}};},info.docIndex??info.index);
  const stem='layout-'+(info.index+1);await fs.writeFile(path.join(out,stem+'.pagemint-page'),JSON.stringify(data.draft));await fs.writeFile(path.join(out,stem+'.pagemint-layout'),JSON.stringify(data.layout));
  const bytes=await page.evaluate(async i=>[...(await window.SandboxTests.exportEditorialPdf(window.varietyDocs[i],false)).pdfBytes],info.docIndex??info.index);await fs.writeFile(path.join(out,stem+'.pdf'),Buffer.from(bytes));console.log(JSON.stringify({layout:info.name,articles:info.articles,photos:info.photos,pdfBytes:bytes.length}));
 }
 await fs.writeFile(path.join(out,'layout-variety-proof.json'),JSON.stringify({passed:true,layouts:allLayouts},null,2));
};
