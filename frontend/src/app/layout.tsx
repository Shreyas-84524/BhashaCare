import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "BhashaCare | Healthcare redefined by trust",
  description: "Explore BhashaCare’s family care services, meet the care team, and request a demo appointment.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
