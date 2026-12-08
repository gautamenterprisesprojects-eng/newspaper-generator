const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 const proof=await page.evaluate(input=>{
   const A=window.SandboxTests,R=window.SandboxRegions,results=[];
   const bindings=[...Object.values(input.editorial.assignments),...input.editorial.otherPages.flatMap(p=>Object.values(p.assignments))];
   for(const language of ['hindi','english']){
     const binding=structuredClone(bindings.find(b=>b.language===language));if(!binding)throw Error('Missing real language fixture');
     const doc=A.createSandboxDocument();doc.name='Independent region geometry';doc.elements=A.createArticleGrid(doc,2,2).slice(0,1);const element=doc.elements[0];element.article.columns=2;element.article.imagePreference='none';element.article.subheadline=true;
     binding.edits={...binding.edits,newspaperName:language==='hindi'?'द क्लिफ न्यूज़':'THE CLIFF NEWS',location:language==='hindi'?'भोपाल':'Bhopal'};
     doc.editorial={...input.editorial,assignments:{[element.id]:binding},otherPages:[]};
     const compose=()=>{const result=A.composeEditorialPage(doc);if(result.error)throw Error(result.error);return result.articles[0];};
     const legacy=compose();element.article.regions=R.deriveRegions(legacy.layout,element.bounds.width);R.validateRegions(element.article.regions);
     const first=compose(),body=JSON.stringify(first.layout.body),sub=JSON.stringify(first.layout.subheadline),initialBodyCount=R.regionCompositionStats.body;
     element.article.regions=R.editRegion(element.article.regions,'headline',{height:element.article.regions.regions.headline.height+15});
     const changed=compose();results.push({language,test:'headline height',sameBody:body===JSON.stringify(changed.layout.body),sameSubheadline:sub===JSON.stringify(changed.layout.subheadline),bodyRecompositions:R.regionCompositionStats.body-initialBodyCount,issues:changed.regionIssues});
     const head=JSON.stringify(changed.layout.headline);element.article.regions=R.editRegion(element.article.regions,'subheadline',{height:element.article.regions.regions.subheadline.height+10});
     const subChanged=compose();results.push({language,test:'subheadline height',sameBody:body===JSON.stringify(subChanged.layout.body),sameHeadline:head===JSON.stringify(subChanged.layout.headline)});
     const beforeBody={headline:JSON.stringify(subChanged.layout.headline),subheadline:JSON.stringify(subChanged.layout.subheadline)};
     element.article.regions=R.editRegion(element.article.regions,'body',{height:element.article.regions.regions.body.height-20});
     const bodyChanged=compose();results.push({language,test:'body height',sameHeadline:beforeBody.headline===JSON.stringify(bodyChanged.layout.headline),sameSubheadline:beforeBody.subheadline===JSON.stringify(bodyChanged.layout.subheadline),lastLine:bodyChanged.layout.body.columns.flatMap(c=>c.lines).at(-1)?.text,flags:bodyChanged.quality.flags,overflow:bodyChanged.overset,bodyBounds:bodyChanged.layout.body});
   }
   return {results,stats:R.regionCompositionStats};
 },input);
 await fs.writeFile(path.join(out,'phase2-geometry.json'),JSON.stringify(proof,null,2));
 for(const r of proof.results){for(const field of ['sameBody','sameSubheadline','sameHeadline'])if(field in r)assert.equal(r[field],true,`${r.language}: ${r.test}: ${field}`);if('bodyRecompositions'in r)assert.equal(r.bodyRecompositions,0);if(r.test==='body height'){assert.match(r.lastLine,/[।.!?]\s*$/u);assert.equal(r.overflow,false);}}
 console.log('Independent region renderer: 6 Hindi/English geometry cases passed; unchanged bodies reused.');
};
