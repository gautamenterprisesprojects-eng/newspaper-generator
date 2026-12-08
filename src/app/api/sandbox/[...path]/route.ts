import { NextRequest, NextResponse } from "next/server";
import { compileLayout } from "@/lib/sandbox/compiler";
import { parseSandboxDocument, validateLayout } from "@/lib/sandbox/validator";
import { layoutStructure } from "@/lib/sandbox/pageState";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{path:string[]}>};
async function proxy(req:NextRequest,context:Context) {
  const {path}=await context.params;
  const valid=(path.length===1&&path[0]==="layouts")||(path.length===3&&path[0]==="layouts"&&/^[a-f0-9-]{36}$/i.test(path[1])&&path[2]==="action");
  if(!valid) return NextResponse.json({error:"Unknown sandbox endpoint"},{status:404});
  const authorization=req.headers.get("authorization")??"";
  if(!authorization.startsWith("Bearer ")) return NextResponse.json({error:"Sign in through your PageMint dashboard."},{status:401});
  // Never accept an upstream URL, caller ID or role from the browser.
  const base=(process.env.PAGEMINT_PORTAL_API_BASE||process.env.PORTAL_API_BASE||"http://newspaper_api_server:8080/api/v1").replace(/\/+$/,"");
  let body:string|undefined;
  if(req.method==="POST") {
    if(Number(req.headers.get("content-length")||0)>8_000_000) return NextResponse.json({error:"Layout exceeds the 8 MB limit."},{status:413});
    const raw=await req.text(); if(raw.length>8_000_000)return NextResponse.json({error:"Layout exceeds the 8 MB limit."},{status:413});
    try {
      const input=JSON.parse(raw);
      if(path.length===1) {
        const {generatedOrigin:_origin,generatedHeader:_header,...document}=layoutStructure(parseSandboxDocument(input.document)),validation=validateLayout(document);
        if(!input.draft&&!validation.valid) return NextResponse.json({error:"Resolve structural errors before saving to My Layouts.",validation},{status:422});
        body=JSON.stringify({layoutId:input.createNew===true?undefined:input.layoutId,baseVersion:input.createNew===true?0:input.baseVersion,document,validation,compiled:validation.valid?compileLayout(document):null,draft:input.draft===true});
      }else body=JSON.stringify({action:input.action,allowedUserIds:input.allowedUserIds,notes:input.notes});
    }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Invalid request"},{status:400});}
  }
  try {
    const suffix=path.length===1?"":`/${path[1]}/action`;
    const response=await fetch(`${base}/layouts${suffix}${req.nextUrl.searchParams.get("admin")==="1"?"?admin=1":""}`,{method:req.method,headers:{Authorization:authorization,"Content-Type":"application/json"},body,cache:"no-store",signal:AbortSignal.timeout(15000),redirect:"error"});
    const payload=await response.json();
    if(response.ok&&req.method==="GET"&&Array.isArray(payload.layouts)) {
      // Recompile source at this trust boundary; never execute a client-supplied
      // or stale compiled cache, including records written directly to portal.
      payload.layouts=payload.layouts.map((v:Record<string,unknown>)=>{const validation=validateLayout(v.document);return {...v,validation,compiled:validation.valid?compileLayout(v.document,{id:String(v.id),layoutId:String(v.layoutId),version:Number(v.version)}):null};});
    }
    return NextResponse.json(payload,{status:response.status,headers:{"Cache-Control":"private, no-store"}});
  }catch{return NextResponse.json({error:"The layout library is unavailable. Your local layout draft is still available; export it before leaving."},{status:503});}
}
export const GET=proxy;
export const POST=proxy;
