import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Y.P. Student Council | สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
    template: "%s | Y.P. Student Council"
  },
  description: "ศูนย์กลางข่าวสาร กิจกรรม นโยบาย ผลงาน และช่องทางการมีส่วนร่วมของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
  applicationName: "Y.P. Student Council"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
