import Link from "next/link";
import { PassageImport } from "@/components/personal-readings";
export default function ImportPage() {
  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6"><Link href="/reading" className="text-primary underline">Back to Reading</Link><h1 className="text-3xl font-semibold">Add a passage</h1><PassageImport /></main>;
}
