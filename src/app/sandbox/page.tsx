import { Suspense } from "react";
import { PortalAccessGate } from "@/components/editor/PortalAccessGate";
import { PortalLaunchBootstrap } from "@/components/editor/PortalLaunchBootstrap";
import SandboxStandalone from "@/components/sandbox/SandboxStandalone";
export const dynamic="force-dynamic";
export default function SandboxPage(){return <Suspense fallback={null}><PortalAccessGate><PortalLaunchBootstrap/><SandboxStandalone/></PortalAccessGate></Suspense>;}
