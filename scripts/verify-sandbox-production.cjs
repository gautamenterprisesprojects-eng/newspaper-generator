// Local compiled-app smoke test. All publisher/library/news API traffic is fixture-bound.
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {PDFDocument}=require('pdf-lib');

(async()=>{
 const build=process.argv[2];if(!build)throw new Error('Pass the isolated compiled application directory.');
 const out=path.join(process.env.LOCALAPPDATA,'pagemint-sandbox-tests','production-browser');await fs.mkdir(out,{recursive:true});
 const probe=require('node:net').createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));const origin=`http://127.0.0.1:${port}`;
 const child=spawn(process.execPath,[path.join(build,'node_modules/next/dist/bin/next'),'start','-p',String(port),'--hostname','127.0.0.1'],{cwd:build,windowsHide:true,stdio:['ignore','pipe','pipe']});
 let log='';child.stdout.on('data',b=>log+=b);child.stderr.on('data',b=>log+=b);
 let browser,page;const errors=[];let result;const step=message=>process.stdout.write(`${message}\n`);
 try{
  for(let attempt=0;attempt<90;attempt++){if(child.exitCode!==null)throw new Error('Compiled server exited before startup.');try{if((await fetch(origin)).ok)break;}catch{}if(attempt===89)throw new Error('Compiled server did not become ready.');await new Promise(r=>setTimeout(r,500));}
  browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'});
  page=await browser.newPage({viewport:{width:1500,height:1100}});await page.addInitScript(()=>localStorage.setItem('pagemint-sandbox-language','en'));page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
  const owner='11111111-1111-4111-8111-111111111111';let versions=[];
  await page.route('https://portal.sandbox.test/**',route=>route.fulfill({json:{city:'Bhopal',newspaper_name:'Sandbox QA',success:true,data:[]}}));
  await page.route('**/api/sandbox/layouts*',async route=>{
   if(route.request().method()==='POST'){const b=route.request().postDataJSON();const version={id:'22222222-2222-4222-8222-222222222222',layoutId:'33333333-3333-4333-8333-333333333333',ownerUserId:owner,creator:'Fixture publisher',version:1,status:'PRIVATE',visibility:'OWNER_ONLY',allowedUserIds:[],document:b.document,compiled:null,validation:{valid:true,issues:[]},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};versions=[version];return route.fulfill({json:{id:version.id,layoutId:version.layoutId,version:1}});}
   return route.fulfill({json:{userId:owner,isAdmin:true,layouts:versions}});
  });
  await page.route('**/api/newswire?**',route=>route.fulfill({json:{success:true,meta:{baseUrl:'fixture'},data:Array.from({length:20},(_,i)=>({id:`sandbox-news-${i}`,category:'National',language:'hindi',headline:`नगर विकास की योजनाओं पर बैठक में चर्चा ${i+1}`,subheadline:'नागरिकों को सुविधाएं उपलब्ध कराने के लिए कार्य योजना तैयार',body:'नगर में विकास कार्यों की समीक्षा के लिए बैठक आयोजित की गई। अधिकारियों ने नागरिकों को बेहतर सुविधाएं उपलब्ध कराने की योजना प्रस्तुत की। स्थानीय लोगों ने सुझाव दिए और सभी प्रस्तावों पर विस्तार से चर्चा हुई। '.repeat(70),summary:[],caption:'',imageCaption:'',imageUrl:'',sourceTitle:'Sandbox fixture',sourceUrl:`https://sandbox.test/news/${i}`,publishedAt:null}))}}));
  const params=new URLSearchParams({publisherId:owner,authToken:'fixture-token',apiBase:'https://portal.sandbox.test/api/v1',mode:'single',pageCount:'1',selectedPageNumber:'2',pageKind:'normal',autoOpenLayoutWizard:'true',newspaperName:'Sandbox QA'});
  await page.goto(`${origin}/?${params}`,{waitUntil:'domcontentloaded'});
  step('Compiled app opened');
  await page.getByRole('tab',{name:'My Layouts',exact:true}).click();
  await page.getByRole('button',{name:/Create custom layout/}).click();
  await page.getByRole('dialog',{name:'PageMint Sandbox Layout Builder'}).waitFor();
  step('Sandbox opened from Wizard');
  await page.getByLabel('Layout name',{exact:true}).fill('Production sandbox QA');
  await page.getByRole('button',{name:'Create article grid',exact:true}).click();
  await page.getByRole('button',{name:'Save to My Layouts',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Version 1 saved to My Layouts'}).waitFor();
  step('Layout saved');
  await page.getByRole('button',{name:'Close sandbox',exact:true}).click();
  await page.getByRole('button',{name:'Use',exact:true}).first().click();
  await page.getByRole('button',{name:'Generate newspaper',exact:true}).click({noWaitAfter:true});
  step('Generation started');
  await page.locator('button[data-tour="editor-download-pdf"]:visible').first().waitFor({timeout:240000});
  step('Generation finished');
  const skipTour=page.getByRole('button',{name:/छोड़ें/});if(await skipTour.count())await skipTour.first().click();
  const pending=page.waitForEvent('download',{timeout:240000});
  await page.locator('button[data-tour="editor-download-pdf"]:visible').first().click();
  const download=await pending,pdfPath=path.join(out,'sandbox-generated.pdf');await download.saveAs(pdfPath);
  const bytes=await fs.readFile(pdfPath);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');const pdf=await PDFDocument.load(bytes);assert.equal(pdf.getPageCount(),1);assert.ok(bytes.length>10000);
  await page.screenshot({path:path.join(out,'generated-editor.png'),fullPage:true});assert.deepEqual(errors,[]);
  result={passed:true,flow:'Production Wizard → My Layouts → Sandbox → Save → Use → real importer → actual PDF toolbar',articleFrames:versions[0].document.elements.filter(e=>e.kind==='article').length,pdfBytes:bytes.length,pageCount:pdf.getPageCount(),errors};
  process.stdout.write(`PASS compiled application complete flow (${bytes.length} PDF bytes)\n`);
 }catch(e){result={passed:false,error:e.stack,errors};process.exitCode=1;process.stderr.write(String(e.stack)+'\n');if(page)await page.screenshot({path:path.join(out,'failure.png'),timeout:15000}).catch(()=>{});}
 finally{if(browser)await browser.close();child.kill();await fs.writeFile(path.join(out,'server.log'),log);await fs.writeFile(path.join(out,'results.json'),JSON.stringify(result,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
