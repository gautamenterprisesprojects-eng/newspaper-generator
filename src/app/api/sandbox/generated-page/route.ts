import {NextRequest,NextResponse} from "next/server";
import {authorizeGeneratedSandbox} from "@/lib/sandbox/generatedAuthorization.server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 if(Number(request.headers.get("content-length")||0)>4096)return NextResponse.json({error:"Generated page request is too large."},{status:413});
 let input:unknown;
 try{const text=await request.text();if(text.length>4096)return NextResponse.json({error:"Generated page request is too large."},{status:413});input=JSON.parse(text);}catch{return NextResponse.json({error:"Invalid generated page request."},{status:400});}
 const base=process.env.PAGEMINT_PORTAL_API_BASE||process.env.PORTAL_API_BASE||"http://newspaper_api_server:8080/api/v1";
 const result=await authorizeGeneratedSandbox(request.headers.get("authorization")||"",input,base);
 return NextResponse.json(result,{status:result.status,headers:{"Cache-Control":"private, no-store"}});
}
