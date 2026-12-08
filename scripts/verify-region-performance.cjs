const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 const proof=await page.evaluate(input=>{
  const A=window.SandboxTests,R=window.SandboxRegions,d=A.createSandboxDocument();d.elements=A.createArticleGrid(d,2,2).slice(0,1);const e=d.elements[0];e.bounds.width=A.pt(180);e.bounds.height=A.pt(200);e.article.columns=3;e.article.imagePreference='none';e.article.subheadline=true;
  const binding=structuredClone(Object.values(input.editorial.assignments).find(b=>b.language==='hindi'));for(const source of [binding.source,...Object.values(binding.source.localized??{})])source.imageUrl='';binding.edits={...binding.edits,newspaperName:'Test newspaper',location:'Bhopal'};d.editorial={...input.editorial,assignments:{[e.id]:binding},otherPages:[]};
  const compose=doc=>{const c=A.composeEditorialPage(doc);if(c.error)throw Error(c.error);return c.articles[0];};const legacy=compose(d);e.article.regions=R.deriveRegions(legacy.layout,e.bounds.width);compose(d);
  const full=(doc)=>{const slot=A.compileLayout(doc).slots[0];return R.previousComposeBoundArticle({...slot,article:{...slot.article,regions:undefined}},binding);};
  const time=fn=>{const start=performance.now();const result=fn();return {ms:performance.now()-start,result};},cases=[];
  for(const kind of ['headline','subheadline','body']){
   const before=[],after=[];let bodyRecompositions=0;
   for(let i=0;i<3;i++){
    const native=structuredClone(d),semantic=structuredClone(d),size=(e.article.regions.regions[kind].style.fontSize)+.3*(i+1);
    native.elements[0].article.typography[kind+'FontSize']=size;
    const region=semantic.elements[0].article.regions.regions[kind];region.style.fontSize=size;
    before.push(time(()=>full(native)).ms);const count=R.regionCompositionStats.body;after.push(time(()=>compose(semantic)).ms);bodyRecompositions+=R.regionCompositionStats.body-count;
   }
   cases.push({operation:kind+' font change',beforeMs:before,afterMs:after,bodyRecompositions});
  }
  for(const kind of ['headline','subheadline','body']){
   const samples=[];let bodyRecompositions=0;
   for(let i=0;i<3;i++){const doc=structuredClone(d),r=doc.elements[0].article.regions.regions[kind];doc.elements[0].article.regions=R.editRegion(doc.elements[0].article.regions,kind,{height:r.height+(kind==='body'?-5:5)*(i+1)});const count=R.regionCompositionStats.body;samples.push(time(()=>compose(doc)).ms);bodyRecompositions+=R.regionCompositionStats.body-count;}
   cases.push({operation:kind+' resize',beforeMs:null,afterMs:samples,bodyRecompositions,baseline:'Independent region resize was unavailable'});
  }
  for(const n of [1,2,3]){const doc=structuredClone(d);doc.elements[0].article.regions.regions.body.columns=n;cases.push({operation:n+' body columns',afterMs:[time(()=>compose(doc)).ms]});}
  const points=['The council reviewed verified local service plans.','Officials presented details during the meeting.','Residents shared their suggestions about the proposal.','Further progress will be reviewed by the department.'];
  binding.bulletinOverrides=points;const body=e.article.regions.regions.body;e.article.regions.regions.bulletin={...R.createRegion({x:body.x,y:body.y+25,width:body.width,height:70}),orientation:'vertical',count:4,gap:5,padding:4};compose(d);
  for(const orientation of ['horizontal','grid','vertical']){const doc=structuredClone(d);doc.elements[0].article.regions.regions.bulletin.orientation=orientation;const count=R.regionCompositionStats.body;cases.push({operation:'Bulletin '+orientation,afterMs:[time(()=>compose(doc)).ms],bodyRecompositions:R.regionCompositionStats.body-count});}
  return {cases,stats:R.regionCompositionStats};
 },input);
 await fs.writeFile(path.join(out,'region-performance.json'),JSON.stringify(proof,null,2));
 for(const test of proof.cases)if(test.operation.startsWith('headline')||test.operation.startsWith('subheadline')||test.operation.startsWith('Bulletin'))assert.equal(test.bodyRecompositions,0,JSON.stringify(test));
 console.log(JSON.stringify(proof));
};
