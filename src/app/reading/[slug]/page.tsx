import { notFound } from "next/navigation";
import { ReadingSession } from "@/components/prototype/reading-session";
import { getReadingPassage, readingPassages } from "@/data/reading-passages";

export function generateStaticParams() {
  return readingPassages.map((passage) => ({ slug: passage.slug }));
}

export default async function ReadingPassagePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const passage = getReadingPassage(slug);
  if (!passage) notFound();
  return <ReadingSession passage={passage} />;
}
