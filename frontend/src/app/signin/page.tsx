import type { Metadata } from "next";
import { AuthView } from "@/components/auth-view";

export const metadata: Metadata = {
  title: "Sign In | BhashaCare",
  description: "Sign in to your BhashaCare demo account.",
};

export default function SignInPage() {
  return <AuthView mode="signin" />;
}
