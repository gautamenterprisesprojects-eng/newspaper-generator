import { NextRequest, NextResponse } from "next/server";
import { isIP } from "node:net";
import { agencyThumbnail } from "@/lib/sandbox/agencyImages.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const limit = 5 * 1024 * 1024;
type Context = { params: Promise<{ path: string[] }> };
async function manualNewsProxy(request: NextRequest, context: Context) {
  const { path } = await context.params;
  if (path.length === 1 && path[0] === "thumbnail") return request.method === "GET" ? agencyThumbnail(request) : NextResponse.json({ error: "Method not allowed" }, { status: 405 });
  const uuid = /^[a-f0-9-]{36}$/i, token = /^[A-Za-z0-9_-]{43}$/;
  const publicPath = path.length === 1 && path[0] === "categories" || path.length === 2 && path[0] === "intake" && token.test(path[1]);
  const allowed = publicPath || path.length === 1 && ["links", "submissions", "stories"].includes(path[0]) || path.length === 2 && ["stories", "submissions"].includes(path[0]) && uuid.test(path[1]) || path.length === 3 && ["links", "submissions"].includes(path[0]) && uuid.test(path[1]) && path[2] === "action";
  if (!allowed) return NextResponse.json({ error: "Unknown news endpoint" }, { status: 404 });
  if (request.method === "POST" && !(path[0] === "intake" || path[0] === "links" || path[0] === "submissions" && path.length === 3)) return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
  const authorization = request.headers.get("authorization") || "";
  if (!publicPath && !/^Bearer \S+$/.test(authorization)) return NextResponse.json({ error: "Sign in through your PageMint dashboard." }, { status: 401 });
  const origin = request.headers.get("origin") || "";
  if (request.method === "POST" && publicPath && origin !== (process.env.PAGEMINT_PUBLIC_ORIGIN || request.nextUrl.origin)) return NextResponse.json({ error: "Submission origin is not allowed." }, { status: 403 });
  let body: string | undefined;
  if (request.method === "POST") {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) return NextResponse.json({ error: "JSON is required." }, { status: 415 });
    if (Number(request.headers.get("content-length") || 0) > limit) return NextResponse.json({ error: "Submission exceeds 5 MB." }, { status: 413 });
    const reader = request.body?.getReader(); let size = 0; const chunks: Uint8Array[] = [];
    if (reader) while (true) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength; if (size > limit) { await reader.cancel(); return NextResponse.json({ error: "Submission exceeds 5 MB." }, { status: 413 }); } chunks.push(part.value); }
    body = Buffer.concat(chunks).toString("utf8");
    try { JSON.parse(body); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  }
  const query = new URLSearchParams(); for (const key of ["language", "category", "limit", "offset", "admin", "linkId", "intakeLinkId", "scope", "search"]) { const value = request.nextUrl.searchParams.get(key); if (value !== null) query.set(key, value); }
  const base = (process.env.PAGEMINT_PORTAL_API_BASE || process.env.PORTAL_API_BASE || "http://newspaper_api_server:8080/api/v1").replace(/\/+$/, "");
  try {
    const clientIP = request.headers.get("x-real-ip") || "";
    const headers: Record<string, string> = { "Content-Type": "application/json", ...(publicPath ? {} : { Authorization: authorization }), ...(origin ? { Origin: origin } : {}), ...(isIP(clientIP) ? { "X-Forwarded-For": clientIP } : {}) };
    const response = await fetch(`${base}/manual-news/${path.map(encodeURIComponent).join("/")}?${query}`, { method: request.method, headers, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000) });
    const result = NextResponse.json(await response.json(), { status: response.status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", ...(response.headers.get("retry-after") ? { "Retry-After": response.headers.get("retry-after")! } : {}) } });
    return result;
  } catch { return NextResponse.json({ error: "News intake is unavailable. Your current page is safe." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
export const GET = manualNewsProxy;
export const POST = manualNewsProxy;
