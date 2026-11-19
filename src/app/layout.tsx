import type { Metadata } from "next";
import { headers } from "next/headers";
import { billingDemoVisible } from "@/lib/billing/visibility";
import { BillingDemoProvider } from "@/components/billing-demo-provider";
import { LanguageProvider } from "@/components/language-provider";
import { StorageNotice } from "@/components/storage-notice";
import { AccountProvider } from "@/components/account-provider";
import { ReadingSessionMemory } from "@/components/reading-session-memory";
import { SiteFooter } from "@/components/site-footer";
import { PublicBetaProvider } from "@/components/public-beta-provider";
import { GettingStartedGuide, GettingStartedVisit } from "@/components/getting-started-guide";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wordly",
  description:
    "Learn the exact meanings of English words from Reading or the Dictionary, and practise them over time.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const demoEnabled = billingDemoVisible((await headers()).get("host"));
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <LanguageProvider>
          <BillingDemoProvider enabled={demoEnabled}>
          <PublicBetaProvider enabled={process.env.WORDLY_PUBLIC_BETA === "1"}>
          <AccountProvider>
          <GettingStartedVisit />
          <GettingStartedGuide />
          <ReadingSessionMemory>
          <StorageNotice />
          {children}
          <SiteFooter />
          </ReadingSessionMemory>
          </AccountProvider>
          </PublicBetaProvider>
          </BillingDemoProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
