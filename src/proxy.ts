import { NextResponse, type NextRequest } from "next/server";
import { billingDemoVisible } from "@/lib/billing/visibility";

// Handle old/bookmarked demo URLs before rendering a streamed page shell.
export function proxy(request: NextRequest) {
  if (!billingDemoVisible(request.headers.get("host"))) {
    return NextResponse.redirect(new URL("/reading", request.url));
  }
  return NextResponse.next();
}
export const config = { matcher: "/plans/:path*" };
