// Real Hindi words that exercise sparse OpenType mark-to-base anchors.
require('regenerator-runtime/runtime');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),fontkit=require('@pdf-lib/fontkit');
const root=path.join(__dirname,'..','public'),mapping=require('../public/fonts/sandbox-print/mapping.json');
const text='अमेरिका में वीजा प्रतिबंधों से अंतरराष्ट्रीय छात्र परेशान, शिक्षा और करियर पर मंडराया संकट। नई दिल्ली में रहे छात्रों ने उन्हें खतरे के बारे में बताया है। रेजिडेंशियल और दूसरे विद्यालयों की रूपरेखा। PageMint 2026';
for(const file of Object.values(mapping)){
 const font=fontkit.create(fs.readFileSync(path.join(root,file))),run=font.layout(text);
 assert.ok(run.glyphs.length>50);assert.ok(run.glyphs.every(g=>g.id!==0),file+' contains missing glyphs');assert.ok(run.positions.every(p=>Number.isFinite(p.xAdvance)&&Number.isFinite(p.xOffset)&&Number.isFinite(p.yOffset)));
}
console.log('PASS: all seven Sandbox print faces shape real Hindi, sparse mark anchors and mixed Latin without missing glyphs');
