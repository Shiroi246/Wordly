"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PersonalReading } from "@/components/personal-readings";
function Content() { return <PersonalReading id={useSearchParams().get("id") ?? ""} />; }
export default function PersonalPage() { return <Suspense fallback={<p className="p-6">Loading your reading…</p>}><Content /></Suspense>; }
