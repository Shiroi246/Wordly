import { notFound } from "next/navigation";
import { ReadingSession } from "@/components/prototype/reading-session";
import { getReadingPassage } from "@/data/reading-passages";

export default function UrbanTransportReadingPage() {
  const passage = getReadingPassage("urban-transport");
  if (!passage) notFound();
  return <ReadingSession passage={passage} />;
}
