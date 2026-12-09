import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Defilter — Photos without filters",
  description:
    "Share photos straight from your camera. No uploads, beauty filters, or public like counts.",
  icons: { icon: "/favicon.svg" },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Defilter — Photos without filters",
    description:
      "Share photos straight from your camera. Follow people, leave comments, and see everyday life without filters.",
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
