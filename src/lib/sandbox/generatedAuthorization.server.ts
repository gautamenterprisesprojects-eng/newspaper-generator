/** Reuse the trusted portal's JWT verification and identity resolution. No
 * browser-supplied API URL, role or publisher ID can establish ownership. */
export async function authorizeGeneratedSandbox(authorization:string,input:unknown,base:string,request:typeof fetch=fetch){
 if(!/^Bearer \S+$/.test(authorization))return {status:401 as const,error:"Sign in through your PageMint dashboard."};
 const value=input as {sourcePublisherId?:unknown;sourceDocumentId?:unknown;sourcePageId?:unknown};
 if(!value||![value.sourcePublisherId,value.sourceDocumentId,value.sourcePageId].every(v=>typeof v==="string"&&v.length>0&&v.length<=200))return {status:400 as const,error:"Invalid generated page identity."};
 try{
  const response=await request(`${base.replace(/\/+$/,"")}/layouts`,{headers:{Authorization:authorization},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!response.ok)return {status:response.status===403?403 as const:response.status===401?401 as const:503 as const,error:"The publisher session could not be verified."};
  const identity=await response.json() as {userId?:unknown};
  if(typeof identity.userId!=="string"||!/^[a-f0-9-]{36}$/i.test(identity.userId))return {status:503 as const,error:"The publisher session could not be verified."};
  if(value.sourcePublisherId!==identity.userId)return {status:403 as const,error:"This generated page belongs to another publisher."};
  return {status:200 as const,publisherId:identity.userId,sandboxDocumentId:crypto.randomUUID(),editorPageId:crypto.randomUUID(),sourceDocumentId:value.sourceDocumentId as string,sourcePageId:value.sourcePageId as string};
 }catch{return {status:503 as const,error:"The publisher session could not be verified."};}
}
