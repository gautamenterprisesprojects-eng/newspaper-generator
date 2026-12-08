import { NextResponse } from "next/server";
import { PAGE4_SIGN_KEYS } from "@/engines/SwadeshPage4/SwadeshPage4Geometry";

export async function GET() {
  const sourceUrl = "https://api.thecliffnews.in/api/horoscope?language=HINDI";
  try {
    const response = await fetch(sourceUrl, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    const payload = await response.json();
    if (!response.ok || !payload.success || !Array.isArray(payload.data)) throw Error("Horoscope source unavailable");
    const dates = payload.data.map((r: { date?: string }) => r.date).filter(Boolean).sort();
    const date = dates.at(-1);
    if (!date || !Number.isFinite(new Date(date).getTime())) throw Error("Horoscope source has no valid edition date");
    const records = payload.data.filter((r: { date?: string }) => r.date === date);
    const readings = PAGE4_SIGN_KEYS.map(sign => records.find((r: { sign?: string }) => r.sign?.toLowerCase() === sign)?.prediction?.trim() || "");
    if (readings.some(text => !text)) throw Error("Horoscope source must provide all twelve signs for one edition");
    return NextResponse.json({ success: true, data: { date, readings, sourceUrl } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Horoscope feed unavailable" }, { status: 502 });
  }
}
