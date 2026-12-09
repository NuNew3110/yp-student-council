import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Y.P. Student Council",
  description: "เว็บไซต์สภานักเรียน โรงเรียนย่านตาขาวรัฐชนูปถัมภ์"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}