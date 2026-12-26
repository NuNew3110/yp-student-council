import type { Metadata } from "next";
import "./globals.css";
import PublicPageMotion from "@/components/PublicPageMotion";
import PublicSiteShell from "@/components/PublicSiteShell";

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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen flex flex-col">
        <PublicPageMotion />
        <PublicSiteShell>{children}</PublicSiteShell>
      </body>
    </html>
  );
}
