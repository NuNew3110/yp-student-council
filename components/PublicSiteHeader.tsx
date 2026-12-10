"use client";

import Link from "next/link";
import { useState } from "react";

type PublicPage = "activities" | "announcements" | "feedback";

export default function PublicSiteHeader({ activePage }: { activePage: PublicPage }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const desktopActive = activePage === "feedback" ? "categories" : "activities";
  const mobileActive = activePage === "feedback" ? "feedback" : "activities";

  const desktopLinks = [
    { href: "/", id: "top", label: "หน้าหลัก" },
    { href: "/activities", id: "activities", label: "กิจกรรม" },
    { href: "/project-tracking", id: "projects", label: "ติดตามโครงการ" },
    { href: "/online-voting", id: "voting", label: "โหวตออนไลน์" },
    { href: "/#categories", id: "categories", label: "หมวดหมู่ทั้งหมด" },
  ];
  const mobileLinks = [
    { href: "/", id: "top", label: "หน้าหลัก" },
    { href: "/activities", id: "activities", label: "กิจกรรม" },
    { href: "/online-voting", id: "voting", label: "โหวตออนไลน์" },
    { href: "/project-tracking", id: "projects", label: "ติดตามโครงการ" },
    { href: "/organization", id: "organization", label: "โครงสร้างสภาฯ" },
    { href: "/feedback", id: "feedback", label: "เสนอความเห็น" },
  ];

  return (
    <>
      <header className="hidden lg:block sticky top-0 z-40 bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-[1200px] mx-auto px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <Link href="/" aria-label="กลับหน้าหลัก" className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md">
            <img
              src="https://lh3.googleusercontent.com/aida/ALJJyrClMwKw-IAI87xDGGnaRnhYPTngnNOt-_cLyBZW0kCEvP2ZiLN_w1KuggYnZAaX4wGfBeGuS1Xcc1XJApBGH9iOUNtsY7SbtRzfqZVWFEj7ec9cAsKVDuR9XbAl7raZYgMwcTHj0XTLOudBMAGruAN3arD52JEHi0x6zr0GcwjNuDpXJxFr51gOjzEG3oHqLYVX3-BMFeKR73dJK_CXXu46F1JChL2jXUxx0_LV8-R9ONzHLuXUKN2B0ouj"
              alt="ตราสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"
              className="w-10 h-10 object-contain rounded-sm"
            />
            <span className="flex flex-col">
              <span className="font-title text-title-md text-light-secondary leading-tight" data-design-text-token="title-md">SCYP STUDENT COUNCIL</span>
              <span className="font-label text-label-sm text-light-on-surface-variant" data-design-text-token="label-sm">สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
            </span>
          </Link>

          <nav aria-label="เมนูหลัก" className="hidden lg:flex items-center gap-gutter-lg">
            {desktopLinks.map((item) => {
              const selected = item.id === desktopActive;
              return (
                <Link key={item.id} href={item.href} aria-current={selected ? "page" : undefined}
                  className={selected ? "font-label text-label-lg text-light-primary" : "font-label text-label-lg text-light-on-surface-variant hover:text-light-on-surface transition-colors"}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center rounded-full bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-label-sm text-light-secondary">
              สภานักเรียน ปีการศึกษา 2569
            </span>
            <Link href="/contact" className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-transform duration-state-change ease-state-change active:scale-95">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">contact_support</span>
              <span className="font-label text-label-lg" data-design-text-token="label-lg">ช่องทางติดต่อ</span>
            </Link>
          </div>
        </div>
      </header>

      <header className="sticky top-0 z-40 bg-light-surface border-b border-light-outline-variant px-page-margin h-14 flex items-center justify-between gap-gutter-sm lg:hidden">
        <div className="flex items-center gap-gutter-sm">
          <img
            src="https://lh3.googleusercontent.com/aida/ALJJyrClMwKw-IAI87xDGGnaRnhYPTngnNOt-_cLyBZW0kCEvP2ZiLN_w1KuggYnZAaX4wGfBeGuS1Xcc1XJApBGH9iOUNtsY7SbtRzfqZVWFEj7ec9cAsKVDuR9XbAl7raZYgMwcTHj0XTLOudBMAGruAN3arD52JEHi0x6zr0GcwjNuDpXJxFr51gOjzEG3oHqLYVX3-BMFeKR73dJK_CXXu46F1JChL2jXUxx0_LV8-R9ONzHLuXUKN2B0ouj"
            alt="ตราสภานักเรียน"
            className="w-8 h-8 object-contain"
          />
          <div className="flex flex-col">
            <span className="font-title text-title-md text-light-secondary leading-none">Y.P. Council</span>
            <span className="font-mono text-[10px] leading-tight text-light-primary tabular-nums">สภานักเรียน ปีการศึกษา 2569</span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-xs">
          <Link href="/contact" className="inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm">
            <span>LINE OA</span>
          </Link>
          <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "ปิดเมนู" : "เปิดเมนู"} aria-expanded={menuOpen}
            className="w-9 h-9 rounded-full bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">menu</span>
          </button>
        </div>
      </header>

      <nav id="mobile-menu" aria-label="เมนูมือถือ"
        className={`${menuOpen ? "flex" : "hidden"} bg-light-surface-container-low border-b border-light-outline-variant px-page-margin py-gutter-md flex-col gap-gutter-sm lg:hidden`}>
        <div className="flex items-center justify-between pb-gutter-xs border-b border-light-outline-variant">
          <span className="font-label text-label-sm text-light-on-surface-variant" data-design-text-token="label-sm">ปีการศึกษา</span>
          <select defaultValue="2569" aria-label="เลือกปีการศึกษา" className="rounded-full bg-light-surface border border-light-outline-variant px-3 py-1 font-mono text-mono-md text-light-secondary">
            <option value="2569">2569 (ปัจจุบัน)</option>
            <option value="2568">2568</option>
            <option value="2567">2567</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-gutter-xs pt-gutter-xs">
          {mobileLinks.map((item) => {
            const selected = item.id === mobileActive;
            return (
              <Link key={item.id} href={item.href} aria-current={selected ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
                className={selected ? "px-3 py-2 rounded-lg bg-light-surface-variant text-light-primary font-label text-label-lg" : "px-3 py-2 rounded-lg bg-light-surface text-light-on-surface font-label text-label-lg"}>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
