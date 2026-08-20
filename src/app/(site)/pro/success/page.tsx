import type { Metadata } from "next";
import { ProSuccess } from "@/components/pro/pro-success";

export const metadata: Metadata = { title: "Pro activated" };

export default function ProSuccessPage() { return <main id="main-content" className="pro-success-page"><ProSuccess /></main>; }
