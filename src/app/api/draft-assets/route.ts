import { NextResponse } from "next/server";
import { readdir } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
/** Read-only inventory for hardcoded template artwork; never accepts filesystem paths. */
export async function GET(request: Request) {
  const templates = (new URL(request.url).searchParams.get("templates") || "").split(",").filter(Boolean);
  if (templates.length > 64 || templates.some(id => !/^[A-Za-z0-9_-]{1,90}$/.test(id))) return NextResponse.json({ error: "Invalid template list." }, { status: 400 });
  const folders = new Set<string>();
  for (const id of templates) {
    if (/^Cliff(?:Front|Inside)YouthUpdate\d+A$/.test(id)) folders.add("youth-update");
    if (id === "CliffFrontEditorRail8A") folders.add("editor-rail");
    const match = /^(SwadeshJyoti|ShabdToday|BhopalCity)Page(\d+)$/.exec(id);
    if (match) folders.add(({ SwadeshJyoti: "swadesh-jyoti", ShabdToday: "shabd-today", BhopalCity: "bhopal-city" } as Record<string, string>)[match[1]] + "-page" + match[2]);
  }
  const sources: string[] = [];
  for (const folder of folders) {
    try {
      const entries = await readdir(path.join(process.cwd(), "public", folder), { withFileTypes: true });
      for (const entry of entries) if (entry.isFile() && /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(entry.name)) sources.push(`/${folder}/${encodeURIComponent(entry.name)}`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") return NextResponse.json({ error: "Unable to read template artwork." }, { status: 500 });
      return NextResponse.json({ error: "Template artwork is unavailable." }, { status: 404 });
    }
  }
  return NextResponse.json({ sources: sources.sort() }, { headers: { "Cache-Control": "no-store" } });
}
