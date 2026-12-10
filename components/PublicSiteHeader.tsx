"use client";

import Link from "next/link";
import { useState } from "react";

type PublicPage = "activities" | "announcements" | "feedback";

const mobileLinks = [
  { href: "/", label: "หน้าหลัก", key: "home" },
  { href: "/activities", label: "กิจกรรม", key: "activities" },
  { href: "/online-voting", label: "โหวตออนไลน์", key: "voting" },
  { href: "/project-tracking", label: "ติดตามโครงการ", key: "projects" },
  { href: "/organization", label: "โครงสร้างสภาฯ", key: "organization" },
  { href: "/feedback", label: "เสนอความเห็น", key: "feedback" },
];

export default function PublicSiteHeader({ activePage }: { activePage: PublicPage }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const activeDesktop = activePage === "feedback" ? "categories" : "activities";
  const activeMobile = activePage === "feedback" ? "feedback" : "activities";
  const desktopLinks = [
    { href: "/", label: "หน้าหลัก", key: "home" },
    { href: "/activities", label: "กิจกรรม", key: "activities" },
    { href: "/project-tracking", label: "ติดตามโครงการ", key: "projects" },
    { href: "/online-voting", label: "โหวตออนไลน์", key: "voting" },
    { href: "/#categories", label: "หมวดหมู่ทั้งหมด", key: "categories" },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#e6dce4] bg-white">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 px-5 lg:h-16 lg:gap-4 lg:px-6">
          <Link href="/" aria-label="กลับสู่หน้าหลัก SCYP STUDENT COUNCIL" className="flex min-w-0 items-center gap-2 rounded-md">
            <img
              src="https://lh3.googleusercontent.com/aida/ALJJyrClMwKw-IAI87xDGGnaRnhYPTngnNOt-_cLyBZW0kCEvP2ZiLN_w1KuggYnZAaX4wGfBeGuS1Xcc1XJApBGH9iOUNtsY7SbtRzfqZVWFEj7ec9cAsKVDuR9XbAl7raZYgMwcTHj0XTLOudBMAGruAN3arD52JEHi0x6zr0GcwjNuDpXJxFr51gOjzEG3oHqLYVX3-BMFeKR73dJK_CXXu46F1JChL2jXUxx0_LV8-R9ONzHLuXUKN2B0ouj"
              alt="ตราสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"
              className="h-8 w-8 shrink-0 rounded-sm object-contain lg:h-10 lg:w-10"
            />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold leading-tight text-[#211c8a] lg:text-base">
                <span className="lg:hidden">Y.P. Council</span>
                <span className="hidden lg:inline">SCYP STUDENT COUNCIL</span>
              </span>
              <span className="hidden text-xs text-[#716b7c] lg:block">สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
              <span className="text-[10px] font-semibold leading-tight text-[#94007d] lg:hidden">สภานักเรียน ปีการศึกษา 2569</span>
            </span>
          </Link>

          <nav aria-label="เมนูหลัก" className="hidden items-center gap-6 lg:flex">
            {desktopLinks.map((item) => {
              const selected = item.key === activeDesktop;
              return (
                <Link key={item.key} href={item.href} aria-current={selected ? "page" : undefined}
                  className={selected ? "text-sm font-bold text-[#94007d]" : "text-sm font-semibold text-[#716b7c] transition hover:text-[#94007d]"}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden whitespace-nowrap rounded-full border border-[#e6dce4] bg-[#faf7fc] px-3 py-1.5 text-xs font-semibold text-[#211c8a] lg:inline-flex">
              สภานักเรียน ปีการศึกษา 2569
            </span>
            <Link href="/contact" className="inline-flex items-center rounded-full bg-[#94007d] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7b0068] lg:hidden">LINE OA</Link>
            <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "ปิดเมนู" : "เปิดเมนู"} aria-expanded={menuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e6dce4] bg-[#faf7fc] text-xl text-[#211c8a] lg:hidden">☰</button>
            <Link href="/contact" className="hidden items-center justify-center rounded-full bg-[#94007d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#7b0068] lg:inline-flex">ช่องทางติดต่อ</Link>
          </div>
        </div>
      </header>

      <nav id="mobile-menu" aria-label="เมนูมือถือ"
        className={`${menuOpen ? "flex" : "hidden"} border-b border-[#e6dce4] bg-[#faf7fc] px-5 py-4 flex-col gap-2 lg:hidden`}>
        <div className="flex items-center justify-between border-b border-[#e6dce4] pb-2">
          <span className="text-xs font-semibold text-[#55414d]">ปีการศึกษา</span>
          <select aria-label="เลือกปีการศึกษา" defaultValue="2569" className="rounded-full border border-[#e6dce4] bg-white px-3 py-1 text-sm text-[#211c8a]">
            <option value="2569">2569 (ปัจจุบัน)</option>
            <option value="2568">2568</option>
            <option value="2567">2567</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          {mobileLinks.map((item) => {
            const selected = item.key === activeMobile;
            return (
              <Link key={item.key} href={item.href} aria-current={selected ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
                className={selected ? "rounded-lg bg-[#ffecf5] px-3 py-2 text-sm font-bold text-[#94007d]" : "rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#55414d]"}>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
