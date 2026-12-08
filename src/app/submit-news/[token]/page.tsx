import PublicNewsSubmission from "@/components/sandbox/PublicNewsSubmission";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Submit news | PageMint", referrer: "no-referrer", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function SubmitNewsPage({ params }: { params: Promise<{ token: string }> }) { const { token } = await params; return <PublicNewsSubmission token={token} />; }
