import type { Metadata, Viewport } from "next";
import { fontVariableClassNames } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "잠금화면 만들기",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={fontVariableClassNames}>
      <body>{children}</body>
    </html>
  );
}
