import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/index.css";
import { BhashaCareProvider } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "BhashaCare | Breaking Language Barriers in Indian Healthcare",
  description: "Explore BhashaCare’s voice-first multilingual healthcare services, dashboard, and clinical tools.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <BhashaCareProvider>{children}</BhashaCareProvider>
      </body>
    </html>
  );
}
