import {test} from "node:test";
import assert from "node:assert/strict";
import {requestSandboxBulletins,withGeneratedBulletinSource} from "./bulletinGeneration";
import {regionCopy} from "./regionComposition";
import type {StoryBinding} from "./pageState";

const binding=(points:string[],overrides?:string[]):StoryBinding=>({canonicalStoryId:"42",language:"english",variant:"auto",source:{id:"42",language:"english",headline:"Original headline",body:"Original article body.",longBody:"Original article body.",bulletins:points} as StoryBinding["source"],...(overrides?{bulletinOverrides:overrides}:{})});
test("automatic suggestions preserve existing manual and source points until applied",()=>{for(const manual of [undefined,[],["My manual point"]]){const old=binding(["Source point"],manual),before=structuredClone(old),next=withGeneratedBulletinSource(old,["Automatic point"]);assert.deepEqual(old,before);assert.equal(regionCopy(next,"bulletin"),regionCopy(old,"bulletin"));assert.deepEqual(next.source.bulletins,["Automatic point"]);assert.equal(next.source.body,old.source.body);assert.equal(next.source.headline,old.source.headline);}});
test("an empty bulletin stays empty until an automatic suggestion is applied",()=>{const old=binding([]),next=withGeneratedBulletinSource(old,["Generated point"]);assert.equal(regionCopy(next,"bulletin"),"");assert.equal(regionCopy({...next,bulletinOverrides:["Generated point"]},"bulletin"),"Generated point");});
test("automatic generation uses the existing authenticated canonical endpoint and validates returned points",async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,init)=>{calls++;assert.equal(url,"/api/sandbox/bulletins");assert.equal(new Headers(init?.headers).get("Authorization"),"Bearer fixture");assert.deepEqual(JSON.parse(String(init?.body)),{canonicalStoryId:"42",language:"english"});return Response.json({bulletins:["Original headline","Generated point","Generated point","हिंदी गलत भाषा"]});};
 try{const points=await requestSandboxBulletins({token:"fixture",canonicalStoryId:"42",language:"english",headline:"Original headline",signal:new AbortController().signal});assert.deepEqual(points,["Generated point"]);assert.equal(calls,1);}finally{globalThis.fetch=original;}
});
test("missing login, upstream failure and unsupported replies preserve manual copy",async()=>{
 const original=globalThis.fetch,input={token:"",canonicalStoryId:"42",language:"english" as const,headline:"",signal:new AbortController().signal};
 try{await assert.rejects(()=>requestSandboxBulletins(input),/Sign in/);globalThis.fetch=async()=>Response.json({error:"Try again later"},{status:503});await assert.rejects(()=>requestSandboxBulletins({...input,token:"fixture"}),/Try again later/);globalThis.fetch=async()=>Response.json({bulletins:[]});await assert.rejects(()=>requestSandboxBulletins({...input,token:"fixture"}),/manual points are unchanged/);}finally{globalThis.fetch=original;}
});
