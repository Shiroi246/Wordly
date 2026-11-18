import Link from "next/link";

export function SiteFooter() {
  return <footer className="mx-auto mt-8 flex max-w-4xl flex-wrap gap-x-6 border-t border-border px-4 py-4 text-control text-muted-foreground sm:px-6">
    <Link href="/help" className="inline-flex min-h-11 items-center hover:text-primary">Help & privacy</Link>
    <a href="mailto:phuchoanglamlam@gmail.com" className="inline-flex min-h-11 items-center hover:text-primary">Contact support</a>
  </footer>;
}
