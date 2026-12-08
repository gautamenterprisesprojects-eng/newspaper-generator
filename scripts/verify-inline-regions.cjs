const assert=require('node:assert/strict');
module.exports=async({page,input,out,fs,path})=>{
 const read=()=>page.evaluate(()=>{const el=document.getElementById('pagemint-sandbox');let f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f){let h=f.memoizedState;while(h&&Object.hasOwn(h,'memoizedState')){if(h.memoizedState?.kind==='LAYOUT_DRAFT')return h.memoizedState;h=h.next;}f=f.return;}throw Error('No editor state');});
 const d=await page.evaluate(input=>{const A=window.SandboxTests,d=A.createSandboxDocument(),b=structuredClone([...Object.values(input.editorial.assignments),...input.editorial.otherPages.flatMap(p=>Object.values(p.assignments))].find(b=>b.language==='hindi'));d.name='Inline region test';d.elements=A.createArticleGrid(d,2,2).slice(0,1);const e=d.elements[0];e.article.columns=2;e.article.subheadline=true;e.article.imagePreference='none';b.edits={...b.edits,newspaperName:'द क्लिफ न्यूज़',location:'भोपाल'};d.editorial={...input.editorial,assignments:{[e.id]:b},otherPages:[]};return d;},input);
 await page.evaluate(d=>window.SandboxTests.show(d),d);await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')!=='true');
 await page.getByRole('button',{name:'◉ '+d.elements[0].name,exact:true}).click();
 const target=page.getByLabel('Select headline text 1',{exact:true});await target.waitFor();await target.click();await page.getByRole('toolbar',{name:'headline formatting'}).waitFor();
 const box=await target.boundingBox();await target.click({position:{x:Math.max(2,box.width*.5),y:Math.max(2,box.height*.5)}});
 const editor=page.getByRole('textbox',{name:'Inline newspaper text'});await editor.waitFor();
 const caret=await page.evaluate(()=>{const root=document.querySelector('[aria-label="Inline newspaper text"]'),s=getSelection(),r=document.createRange();r.selectNodeContents(root);r.setEnd(s.anchorNode,s.anchorOffset);return {offset:r.toString().length,length:root.textContent.length,background:getComputedStyle(root).backgroundColor,active:root.contains(document.activeElement)||root===document.activeElement};});
 assert.ok(caret.offset>0&&caret.offset<caret.length,JSON.stringify(caret));assert.equal(caret.background,'rgba(0, 0, 0, 0)');
 await page.keyboard.insertText('नई ');await page.keyboard.press('Escape');await editor.waitFor({state:'detached'});const edited=await read(),id=d.elements[0].id;
 assert.ok(edited.editorial.assignments[id].edits.headline.includes('नई '));assert.equal(edited.editorial.assignments[id].source.headline,d.editorial.assignments[id].source.headline);assert.ok(edited.elements[0].article.regions);
 const bodyBefore=edited.elements[0].article.regions.regions.body;await page.getByRole('button',{name:'Increase region font size'}).click();
 const formatted=await read();assert.deepEqual(formatted.elements[0].article.regions.regions.body,bodyBefore);
 await page.screenshot({path:path.join(out,'inline-headline.png'),fullPage:false});
 await page.getByRole('button',{name:'Close region toolbar'}).click();
 await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')!=='true');
 const results=[];
 for(const kind of ['subheadline','byline','body']){
  const hit=page.getByLabel(`Select ${kind} text 1`,{exact:true});await hit.click();await hit.click();await editor.waitFor();
  const original=await editor.textContent();
  await page.keyboard.press('Control+a');await page.keyboard.insertText('स्थानीय प्रतिनिधि');
  await page.keyboard.press('Control+z');assert.equal(await editor.textContent(),original,kind+' undo');
  await page.keyboard.press('Control+y');assert.equal(await editor.textContent(),'स्थानीय प्रतिनिधि',kind+' redo');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Home');await page.keyboard.insertText('नई ');await page.keyboard.press('Escape');await editor.waitFor({state:'detached'});
  const state=await read();assert.ok(state.editorial.assignments[id].edits[kind].includes('नई '));
  if(kind==='body')assert.ok(state.editorial.assignments[id].edits.body.length>original.length,'Unseen body tail preserved');
  assert.deepEqual(state.editorial.assignments[id].source,d.editorial.assignments[id].source);
  results.push({kind,pageOverride:true,undoRedo:true,sourceUnchanged:true});
  await page.getByRole('button',{name:'Close region toolbar'}).click();await page.waitForFunction(()=>document.getElementById('pagemint-sandbox')?.getAttribute('aria-busy')!=='true');
 }
 const proof={passed:true,regions:results,caret,sourceUnchanged:true,pageOverride:true,bodyGeometryPreserved:true};await fs.writeFile(path.join(out,'phase3-inline-proof.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
};
