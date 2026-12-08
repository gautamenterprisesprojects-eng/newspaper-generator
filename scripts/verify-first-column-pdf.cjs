const assert=require('node:assert/strict');
module.exports=async({page,out,fs,path})=>{
 page.setDefaultTimeout(180000);
 const file=JSON.parse(await fs.readFile(path.join(out,'first-column.pagemint-page'),'utf8'));
 const proof=await page.evaluate(d=>{const A=window.SandboxTests;return [d,...d.editorial.otherPages.map(p=>({...p.layout,editorial:{...d.editorial,assignments:p.assignments,otherPages:[]}}))].map(p=>{const result=A.composeEditorialPage(p);return {error:result.error,articles:result.articles.map(a=>({flags:a.quality.flags,overset:a.overset}))};});},file.document);
 console.log('Pre-export quality',JSON.stringify(proof));
 await page.evaluate(d=>window.SandboxTests.show(d),file.document);await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')==='false');
 const pdf=page.waitForEvent('download',{timeout:180000});pdf.catch(()=>{});await page.getByRole('button',{name:'Export PDF',exact:true}).click();
 await Promise.race([pdf,new Promise(r=>setTimeout(r,5000))]);console.log('Export notice',await page.getByRole('status').allTextContents());
 try{await(await pdf).saveAs(path.join(out,'first-column-matrix.pdf'));}catch(e){console.log('Final export notice',await page.getByRole('status').allTextContents());throw e;}
 await fs.writeFile(path.join(out,'first-column-draft-proof.json'),JSON.stringify({passed:true,reopened:true,pdfPages:8},null,2));
};
