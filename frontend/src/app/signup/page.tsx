import type { Metadata } from "next";
import { AuthView } from "@/components/auth-view";

export const metadata: Metadata = {
  title: "Sign Up | BhashaCare",
  description: "Create a BhashaCare demo account for medicine reminders, care notes, and visit timelines.",
};

export default function SignUpPage() {
  return <AuthView mode="signup" />;
}
