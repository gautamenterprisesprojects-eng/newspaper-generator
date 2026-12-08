from pathlib import Path
p=Path(r'C:\Users\hp\AppData\Local\pagemint-release-evidence\20261120-sandbox-spacing\verify-live.cjs');s=p.read_text(encoding='utf8')
needle=' assert.deepEqual(errors,[]);proof='
assert s.count(needle)==1
extra=''' const fractional=structuredClone(current);
 for(const layout of [fractional.document,...fractional.document.editorial.otherPages.map(p=>p.layout)]){
  const article=layout.elements.find(e=>e.article),photo=layout.elements.find(e=>e.image);article.bounds.width=210*72/25.4;article.bounds.height=200*72/25.4;article.article.columns=3;
  photo.bounds={x:article.bounds.x+article.bounds.width*.52,y:article.bounds.y+42*72/25.4,width:article.bounds.width*.48-8,height:44*72/25.4};
 }
 await fs.writeFile(path.join(R,label+'-fractional-input.pagemint-page'),JSON.stringify(fractional));await page.getByLabel('Open Page Draft',{exact:true}).setInputFiles(path.join(R,label+'-fractional-input.pagemint-page'));await page.getByRole('status').filter({hasText:'Page draft restored'}).waitFor();
 await page.getByLabel('Zoom',{exact:true}).selectOption('1.5');await page.screenshot({path:path.join(R,label+'-fractional-150.png'),fullPage:true});await save('fractional');await downloadPdf('fractional');record('Three columns with a 1.5-column right photo render at 150% and export in both languages');
'''
s=s.replace(needle,extra+needle);p.write_text(s,encoding='utf8')
