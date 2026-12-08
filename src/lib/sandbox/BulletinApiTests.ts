import {test} from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {POST} from "@/app/api/sandbox/bulletins/route";
test("bulletin proxy rejects malformed input, missing login, cross-origin and oversized requests",async()=>{
 const request=(body:string,headers:Record<string,string>={Authorization:"Bearer fixture"})=>POST(new NextRequest("https://generator.test/api/sandbox/bulletins",{method:"POST",headers:{"Content-Type":"application/json",...headers},body}));
 assert.equal((await request("{}",{})).status,401);
 for(const body of ["null","[]","{}","false","{",JSON.stringify({canonicalStoryId:"arbitrary",language:"hindi"}),JSON.stringify({canonicalStoryId:"42",language:"unknown"})])assert.equal((await request(body)).status,400,body);
 assert.equal((await request("{}",{Authorization:"Bearer fixture",origin:"https://attacker.test"})).status,403);
 assert.equal((await request(" ".repeat(2049))).status,413);
});
test("bulletin proxy forwards only canonical identity and language to its fixed upstream",async()=>{
 const original=globalThis.fetch,oldBase=process.env.PAGEMINT_SANDBOX_BULLETINS_API_BASE;
 process.env.PAGEMINT_SANDBOX_BULLETINS_API_BASE="http://bulletins.internal/api/v1";
 let calls=0;
 globalThis.fetch=async(url,init)=>{calls++;assert.equal(String(url),"http://bulletins.internal/api/v1/manual-news/bulletins");assert.deepEqual(JSON.parse(String(init?.body)),{canonicalStoryId:"42",language:"hindi"});assert.equal(new Headers(init?.headers).get("Authorization"),"Bearer fixture");return Response.json({bulletins:[],persisted:true});};
 try{const response=await POST(new NextRequest("https://generator.test/api/sandbox/bulletins?apiBase=http://attacker.test",{method:"POST",headers:{Authorization:"Bearer fixture","Content-Type":"application/json"},body:JSON.stringify({canonicalStoryId:"42",language:"hindi",publisherId:"forged",source:{body:"untrusted"}})}));assert.equal(response.status,200);assert.equal(calls,1);assert.equal(response.headers.get("Cache-Control"),"private, no-store");}
 finally{globalThis.fetch=original;if(oldBase===undefined)delete process.env.PAGEMINT_SANDBOX_BULLETINS_API_BASE;else process.env.PAGEMINT_SANDBOX_BULLETINS_API_BASE=oldBase;}
});
