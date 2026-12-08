module.exports=async({page,input,out,fs,path})=>{
 const result=await page.evaluate(input=>{
  const A=window.SandboxTests,ctx=document.createElement('canvas').getContext('2d'),binding=Object.values(input.editorial.assignments).find(b=>b.language==='hindi'),rows=[];
  const ink=l=>{ctx.font=`${l.style.fontStyle||'normal'} ${l.style.fontSize}px ${l.style.fontFamily}`;ctx.textBaseline='alphabetic';return l.y+l.style.fontSize*.78-ctx.measureText(l.text).actualBoundingBoxAscent;};
  for(const tinted of [false,true])for(const position of ['left','wide','right','none']){
   const d=A.createSandboxDocument(),e=A.createElement('article',{x:30,y:80,width:A.pt(180),height:A.pt(210)});d.elements=[e];Object.assign(e.article,{columns:3,subheadline:true,typography:{headlineFontSize:24,subheadlineFontSize:12,bodyFontSize:10}});
   if(tinted)e.article.appearance={headlineBackgroundColor:'#fff1d6',subheadlineBackgroundColor:'#edf3f8',bodyBackgroundColor:'#eee9df'};
   if(position!=='none'){const w=(e.bounds.width-A.pt(7))/3*(position==='wide'?1.5:1);d.elements.push(A.createElement('image',{x:e.bounds.x+A.pt(1.5)+(position==='right'?e.bounds.width-A.pt(3)-w:0),y:e.bounds.y,width:w,height:A.pt(35)},'standard',e.id));}else e.article.imagePreference='none';
   const b=structuredClone(binding);b.edits={...b.edits,newspaperName:'Hindi Ke Phool',location:'Bhopal',subheadline:'Local services improve'};b.headlineFormatting=undefined;d.editorial={...input.editorial,assignments:{[e.id]:b},otherPages:[]};const c=A.composeEditorialPage(d).articles[0],m=c.regions.regions,l=c.layout;
   rows.push({position,tinted,regions:Object.fromEntries(['headline','subheadline','body','byline','caption'].map(k=>[k,m[k]?{x:m[k].x,y:m[k].y,width:m[k].width,height:m[k].height,padding:m[k].padding,defaultsY:c.regions.defaults[k]?.y}:null])),image:l.image,body:l.body.columns.map(v=>({x:v.x,y:v.y,firstLineY:v.lines[0]?.y,inkTop:v.lines[0]?ink(v.lines[0]):null,text:v.lines[0]?.text})),issues:c.regionIssues});
  }
  return rows;
 },input);await fs.writeFile(path.join(out,process.argv.includes('--after')?'topflow-after.json':'topflow-before.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result.map(r=>({position:r.position,tinted:r.tinted,imageY:r.image?.y,bodyRegionY:r.regions.body.y,upperBottom:r.regions.subheadline.y+r.regions.subheadline.height,body:r.body}))));
};
