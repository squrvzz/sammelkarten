import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lehrerkarten Builder",
  description: "Sammelkarten von Lehrkräften gestalten, drucken und verpacken.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
