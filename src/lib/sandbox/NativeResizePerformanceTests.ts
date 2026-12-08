import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeNewspaperBodyLines,withSandboxLineMemo,type NewspaperCompositionInput} from '@/engines/NewspaperComposition/NewspaperCompositionEngine';

Object.defineProperty(globalThis,'document',{configurable:true,value:{
 createElement:()=>({getContext:()=>({font:'',fillText(){},
  measureText:(text:string)=>({width:Array.from(text).reduce((n,c)=>n+(c===' '?3:5.25),0)})
 })})
}});
const stable=(value:unknown):unknown=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([key])=>!key.endsWith('TimeMs')).map(([key,value])=>[key,stable(value)])):value;
test('Sandbox resize memo preserves exact native candidate selection, words, spacing and diagnostics',()=>{
 for(const text of ['The newspaper operator resizes a photograph and its caption while the body continues around both linked elements without changing the original article typography.','नगर में विकास कार्यों के लिए नई योजना शुरू की गई और अधिकारियों ने सभी नागरिकों से सहयोग करने की अपील की है।']){
  const words=text.split(' ');
  for(const width of [52,90,145,240])for(const count of [2,5,9])for(const engineMode of ['newspaper','browser'] as const){
   const lines=Array.from({length:count},(_,i)=>({text:words.slice((i*4)%words.length,(i*4)%words.length+6).join(' '),width:width+(i%2)*13,justify:i<count-1}));
   const input:NewspaperCompositionInput={lines,style:{fontFamily:'Resize QA',fontSize:9,lineHeight:1.2,fill:'#111111',align:'justify',wrap:'none'},justifyMode:'justify-except-last',engineMode};
   const before=structuredClone(input),native=composeNewspaperBodyLines(input),optimized=withSandboxLineMemo(()=>composeNewspaperBodyLines(input));
   assert.deepEqual(stable(optimized),stable(native));assert.deepEqual(input,before);
   assert.deepEqual(stable(composeNewspaperBodyLines(input)),stable(native),'Wizard path must remain native after Sandbox exits');
  }
 }
});
test('Sandbox memo scope restores native operation after exceptions and nested composition',()=>{
 assert.throws(()=>withSandboxLineMemo(()=>{throw new Error('cancelled')}),/cancelled/);
 const input:NewspaperCompositionInput={lines:[{text:'Words in a caption',width:120,justify:false}],style:{fontFamily:'Resize QA',fontSize:11,lineHeight:1.1,fill:'#111',align:'left',wrap:'none'},justifyMode:'justify-except-last',engineMode:'newspaper'};
 const native=composeNewspaperBodyLines(input);
 const nested=withSandboxLineMemo(()=>withSandboxLineMemo(()=>composeNewspaperBodyLines(input)));
 assert.deepEqual(stable(nested),stable(native));
});
