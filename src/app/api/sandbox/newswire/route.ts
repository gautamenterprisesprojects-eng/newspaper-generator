import {GET as newswireGET} from "../../newswire/route";
import type {NextRequest} from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
/** Sandbox deployment boundary, using the existing canonical news adapter. */
export async function GET(request:NextRequest){return newswireGET(request);}
