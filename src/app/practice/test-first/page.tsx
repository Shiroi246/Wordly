import { notFound } from "next/navigation";
import { TestFirstPractice } from "@/components/practice/test-first-practice";

export default function TestFirstPage() {
  if (process.env.NEXT_PUBLIC_WORDLY_TEST_FIRST !== "1") notFound();
  return <TestFirstPractice />;
}
