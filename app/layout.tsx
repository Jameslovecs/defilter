import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Defilter — Come as you are",
  description:
    "A little less perfect. A lot more you. Share camera-only moments and find connection in everyday life. No beauty filters. No public like counts.",
  icons: { icon: "/favicon.svg" },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Defilter — Come as you are",
    description:
      "Real moments. Real connection. A camera-first social space without the pressure to be perfect.",
    type: "website",
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
