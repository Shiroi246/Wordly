"use client";

import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { useLanguage } from "@/components/language-provider";

export default function HelpPage() {
  const { language, setLanguage } = useLanguage();
  return <>
    <Navbar language={language} onLanguageChange={setLanguage} />
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-10 sm:px-6">
      <header className="space-y-3"><h1 className="text-3xl font-semibold">Help & privacy</h1><p className="text-muted-foreground">Wordly is a vocabulary learning tool under development. The public beta is free; no payment is required.</p></header>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Get help or report a problem</h2><p>Email <a className="break-all text-primary underline" href="mailto:phuchoanglamlam@gmail.com">phuchoanglamlam@gmail.com</a> with the page and what happened. Do not include your password, confirmation link or private passage content.</p><p lang="vi" className="text-support text-muted-foreground">Bạn có thể gửi góp ý hoặc yêu cầu hỗ trợ bằng tiếng Việt.</p></section>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Your learning data</h2><p>As a guest, your saved meanings, practice dates and personal readings stay in this browser. Clearing browser storage can remove them.</p><p>When signed in, Wordly keeps a separate browser cache and syncs your learning data to Supabase. Supabase also processes your email and sign-in details. Guest learning is copied into an account only when you choose to import it.</p><p>Signing out does not erase cached learning data. On a shared device, sign out and clear browser data for this site after any pending changes have synced.</p><p>Dictionary lookups send the searched word or phrase to dictionary providers, including Merriam-Webster and, where enabled, a Wiktionary fallback. Avoid looking up private information. Hosting and authentication services may keep operational and security logs.</p></section>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Remove or request your data</h2><p>You can remove saved meanings and personal readings in Wordly. Signed-in changes sync to your account when connected.</p><p>For an account deletion or data-copy request, contact the support email from your account email address. Requests are handled manually after verifying ownership. There is no automatic account-deletion button yet. Deleting cloud data does not clear copies in your browsers; provider backups may retain data under their retention settings.</p></section>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Using the beta</h2><p>Use passages you have permission to upload and avoid sensitive personal information. Imported passages are for your own learning. Features may change, and offline edits or conflicting changes can require a retry or recovery.</p><p>Definitions and exercises can contain errors. Wordly does not certify mastery or guarantee an IELTS score. Optional AI explanations are unavailable in the public beta while usage controls are being prepared. Where enabled, you can turn on AI meaning suggestions for a personal reading. This sends the selected word and surrounding paragraph to our AI provider. Checked results are saved with that reading and synced with your account; unchanged results are reused. AI suggestions can be wrong. Online checks require sign-in and have a daily allowance.</p></section>
      <Link href="/reading" className="inline-flex min-h-11 items-center text-primary underline">Continue reading</Link>
    </main>
  </>;
}
