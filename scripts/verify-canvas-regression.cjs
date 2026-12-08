const assert=require('node:assert/strict');
module.exports=async({page,fs,path,out})=>{
 const cases=[];
 for(let i=1;i<=6;i++){
  const d=JSON.parse(await fs.readFile(path.join(out,`layout-${i}.pagemint-page`),'utf8')).document;
  const result=await page.evaluate(d=>{const A=window.SandboxTests,old=A.phase3ComposeEditorialPage(d),current=A.composeEditorialPage(d),clean=v=>JSON.stringify(v,(k,v)=>k==='metrics'||k==='hjCacheHit'||/TimeMs$/.test(k)?undefined:typeof v==='number'?Number(v.toFixed(6)):v);if(old.error||current.error)return{passed:false,error:old.error||current.error};return {passed:clean(old.articles.map(a=>a.layout))===clean(current.articles.map(a=>a.layout)),name:d.name,articles:current.articles.length,issues:current.articles.flatMap(a=>a.regionIssues)};},d);
  console.log(JSON.stringify({regression:i,...result}));assert.equal(result.passed,true);assert.deepEqual(result.issues,[]);cases.push(result);
 }
 await fs.writeFile(path.join(out,'canvas-spacing-regression-proof.json'),JSON.stringify({passed:true,unchangedPrintLayouts:cases},null,2));
};
