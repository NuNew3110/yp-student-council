import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SCYP STUDENT COUNCIL | สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
    template: "%s | SCYP STUDENT COUNCIL"
  },
  description: "ศูนย์กลางข่าวสาร กิจกรรม นโยบาย ผลงาน และช่องทางการมีส่วนร่วมของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
  applicationName: "SCYP STUDENT COUNCIL"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
