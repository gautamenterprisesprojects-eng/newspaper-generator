import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,realpathSync} from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

test("the production worker opens its draft parser without Node globals",async()=>{
 const root=realpathSync(os.tmpdir()),folder=mkdtempSync(path.join(root,"pagemint-worker-build-")),file=path.join(folder,"compose.js");
 try{
  execFileSync(process.execPath,["scripts/build-sandbox-worker.cjs",file],{cwd:process.cwd(),env:{...process.env,PAGEMINT_SANDBOX_ASSET_PREFIX:"/sandbox-assets/worker-regression"},stdio:"pipe"});
  let deliver:(value:{id:number;error?:string})=>void=()=>{};
  const reply=new Promise<{id:number;error?:string}>(resolve=>{deliver=resolve;});
  const scope=vm.createContext({console,URL,TextDecoder,TextEncoder,Uint8Array,ArrayBuffer,Blob,DOMException,AbortController,setTimeout,clearTimeout,queueMicrotask,
   location:{origin:"https://worker-test.invalid"},fonts:{add(){}},OffscreenCanvas:class{},
   fetch:()=>Promise.reject(new Error("Fonts are not needed to reject an invalid draft")),
   postMessage:deliver,
  });
  assert.equal("process"in scope,false);
  vm.runInContext(readFileSync(file,"utf8"),scope,{timeout:15000});
  scope.onmessage({data:{id:7,kind:"read-draft",bytes:new TextEncoder().encode("{}"),publisherId:"qa"}});
  const result=await Promise.race([reply,new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error("Worker did not answer")),5000))]);
  assert.equal(result.id,7);assert.equal(result.error,"Choose a PageMint page draft.");
 }finally{
  assert.equal(path.dirname(realpathSync(folder)),root);assert.ok(path.basename(folder).startsWith("pagemint-worker-build-"));rmSync(folder,{recursive:true});
 }
});
