import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { billingDemoVisible } from "@/lib/billing/visibility";
import PlansView from "./plans-view";

export default async function PlansPage() {
  if (!billingDemoVisible((await headers()).get("host"))) notFound();
  return <PlansView />;
}
