import { redirect } from "next/navigation";
import { HomeView } from "@/components/home-view";

// Old Dictionary deep links (/?word=…&meaning=…) now live at /dictionary.
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (typeof params.word === "string" && params.word.trim()) {
    const query = new URLSearchParams();
    for (const key of ["word", "meaning"]) {
      const value = params[key];
      if (typeof value === "string") query.set(key, value);
    }
    redirect(`/dictionary?${query.toString()}`);
  }

  return <HomeView />;
}
