import {NextRequest,NextResponse} from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const origin=request.headers.get("origin");if(origin&&origin!==(process.env.PAGEMINT_PUBLIC_ORIGIN||request.nextUrl.origin))return NextResponse.json({error:"Open this action from your PageMint Sandbox."},{status:403});
 const authorization=request.headers.get("authorization")??"";
 if(!/^Bearer \S+$/.test(authorization))return NextResponse.json({error:"Sign in through your PageMint dashboard."},{status:401});
 if(Number(request.headers.get("content-length")??0)>2048)return NextResponse.json({error:"Invalid story request."},{status:413});
 const reader=request.body?.getReader(),chunks:Uint8Array[]=[];let size=0;
 if(reader)while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>2048){await reader.cancel();return NextResponse.json({error:"Invalid story request."},{status:413});}chunks.push(part.value);}
 const raw=Buffer.concat(chunks).toString("utf8");
 let input:{canonicalStoryId?:unknown;language?:unknown};try{input=JSON.parse(raw);}catch{return NextResponse.json({error:"Invalid story request."},{status:400});}
 if(!input||typeof input!=="object"||Array.isArray(input)||typeof input.canonicalStoryId!=="string"||!(/^[0-9]{1,16}$/.test(input.canonicalStoryId)||/^custom:[a-f0-9-]{36}$/i.test(input.canonicalStoryId))||!["hindi","english"].includes(String(input.language)))return NextResponse.json({error:"Choose a canonical story and language."},{status:400});
 const base=process.env.PAGEMINT_SANDBOX_BULLETINS_API_BASE;
 if(!base)return NextResponse.json({error:"Bulletin generation is temporarily unavailable."},{status:503});
 try{
  const response=await fetch(`${base.replace(/\/+$/,"")}/manual-news/bulletins`,{method:"POST",headers:{Authorization:authorization,"Content-Type":"application/json"},body:JSON.stringify({canonicalStoryId:input.canonicalStoryId,language:input.language}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(95000)});
  return NextResponse.json(await response.json(),{status:response.status,headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"Bulletins could not be prepared. Your story is safe; try again later."},{status:503});}
}
