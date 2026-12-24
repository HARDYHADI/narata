import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "narata",
  description: "친구들끼리 하는 밸런스 게임",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
