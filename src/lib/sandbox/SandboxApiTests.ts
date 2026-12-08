import {test} from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {GET,POST} from "@/app/api/sandbox/[...path]/route";
import {createArticleGrid,createSandboxDocument} from "./model";

test("layout API rejects missing authentication and unsupported routes",async()=>{
 const noAuth=await GET(new NextRequest("http://localhost/api/sandbox/layouts"),{params:Promise.resolve({path:["layouts"]})});assert.equal(noAuth.status,401);
 const bad=await GET(new NextRequest("http://localhost/api/sandbox/private/file"),{params:Promise.resolve({path:["private","file"]})});assert.equal(bad.status,404);
});
test("API compiles source itself and never accepts browser owner, role or upstream",async()=>{
 const originalFetch=globalThis.fetch,originalBase=process.env.PAGEMINT_PORTAL_API_BASE;
 process.env.PAGEMINT_PORTAL_API_BASE="http://portal.internal/api/v1";
 let captured:{url:string;body:Record<string,unknown>;auth:string}|undefined;
 globalThis.fetch=async(input,init)=>{captured={url:String(input),body:JSON.parse(String(init?.body)),auth:new Headers(init?.headers).get("Authorization")||""};return Response.json({id:"saved",version:1});};
 try{
  const d=createSandboxDocument();d.elements=createArticleGrid(d,2,3);
  const response=await POST(new NextRequest("http://localhost/api/sandbox/layouts?apiBase=http://attacker.example",{method:"POST",headers:{Authorization:"Bearer fixture-token","Content-Type":"application/json"},body:JSON.stringify({document:d,compiled:{execute:"untrusted"},ownerUserId:"another-user",role:"ADMIN"})}),{params:Promise.resolve({path:["layouts"]})});
  assert.equal(response.status,200);assert.equal(captured!.url,"http://portal.internal/api/v1/layouts");assert.equal(captured!.auth,"Bearer fixture-token");assert.equal(captured!.body.ownerUserId,undefined);assert.equal(captured!.body.role,undefined);assert.equal((captured!.body.compiled as {kind:string}).kind,"PAGEMINT_CUSTOM_LAYOUT");
 }finally{globalThis.fetch=originalFetch;if(originalBase===undefined)delete process.env.PAGEMINT_PORTAL_API_BASE;else process.env.PAGEMINT_PORTAL_API_BASE=originalBase;}
});
test("usable saves require structure while incomplete drafts are allowed",async()=>{
 const originalFetch=globalThis.fetch;globalThis.fetch=async()=>Response.json({id:"draft",version:1});
 try{for(const draft of [false,true]){const response=await POST(new NextRequest("http://localhost/api/sandbox/layouts",{method:"POST",headers:{Authorization:"Bearer fixture","Content-Type":"application/json"},body:JSON.stringify({document:createSandboxDocument(),draft})}),{params:Promise.resolve({path:["layouts"]})});assert.equal(response.status,draft?200:422);}}
 finally{globalThis.fetch=originalFetch;}
});
