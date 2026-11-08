import { redirect } from "next/navigation";

// Compatibility: Reading's learner-facing route is /reading/urban-transport.
export default function PrototypeRedirect() {
  redirect("/reading/urban-transport");
}
