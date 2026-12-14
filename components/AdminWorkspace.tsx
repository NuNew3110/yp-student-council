"use client";

import { useEffect, useState } from "react";
import { Archive, Contact, LayoutDashboard, MessageSquare, Newspaper, PanelsTopLeft, Palette, Target, Type, Users, Vote, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useActiveAcademicYear } from "@/lib/useActiveAcademicYear";
import AdminDashboardManager from "@/components/AdminDashboardManager";
import AdminNewsManager from "@/components/AdminNewsManager";
import AdminProjectsManager from "@/components/AdminProjectsManager";
import AdminVotingManager from "@/components/AdminVotingManager";
import AdminOrganizationManager from "@/components/AdminOrganizationManager";
import AdminPagesManager from "@/components/AdminPagesManager";
import AdminTextEditorManager from "@/components/AdminTextEditorManager";
import AdminBrandingManager from "@/components/AdminBrandingManager";
import AdminContactManager from "@/components/AdminContactManager";
import AdminFeedbackManager from "@/components/AdminFeedbackManager";
import AdminArchiveManager from "@/components/AdminArchiveManager";

type Section = "dashboard" | "news" | "projects" | "voting" | "organization" | "pages" | "text-editor" | "branding" | "contact" | "feedback" | "archive";

const sections: { id: Section; label: string; short: string; description: string; icon: LucideIcon }[] = [
  { id: "dashboard", icon: LayoutDashboard, label: "ภาพรวมระบบ", short: "ภาพรวม", description: "ติดตามสถานะข้อมูลและงานที่ต้องดำเนินการจากฐานข้อมูลจริง" },
  { id: "news", icon: Newspaper, label: "ข่าวสารและกิจกรรม", short: "ข่าว/กิจกรรม", description: "สร้าง แก้ไข และกำหนดเวลาเผยแพร่ข่าวสารและกิจกรรม" },
  { id: "projects", icon: Target, label: "โครงการและความคืบหน้า", short: "โครงการ", description: "จัดการโครงการและอัปเดตความคืบหน้าจากข้อมูลจริง" },
  { id: "voting", icon: Vote, label: "จัดการระบบโหวต", short: "โหวต", description: "สร้างหัวข้อ กำหนดตัวเลือก และควบคุมช่วงเวลาโหวต" },
  { id: "organization", icon: Users, label: "โครงสร้างและสมาชิก", short: "สมาชิก", description: "จัดการทำเนียบกรรมการแยกตามตำแหน่ง ฝ่าย และปีการศึกษา" },
  { id: "pages", icon: PanelsTopLeft, label: "จัดการหน้าเนื้อหา", short: "หน้าเว็บ", description: "จัดการนโยบาย คลังภาพ ปฏิทิน ผลงาน FAQ ข้อความ ตรา และช่องทางติดต่อ" },
  { id: "feedback", icon: MessageSquare, label: "ข้อเสนอแนะนักเรียน", short: "ข้อเสนอแนะ", description: "ตรวจสอบ รับเรื่อง มอบหมาย และติดตามการตอบกลับ" },
  { id: "archive", icon: Archive, label: "ปีการศึกษาและสำรองข้อมูล", short: "คลังข้อมูล", description: "ตั้งค่าปีการศึกษา จัดการผู้ดูแล และสำรองข้อมูล" },
];

const pageTools: { id: Extract<Section, "pages" | "text-editor" | "branding" | "contact">; label: string; icon: LucideIcon }[] = [
  { id: "pages", label: "รายการเนื้อหา", icon: PanelsTopLeft },
  { id: "text-editor", label: "ข้อความหน้าเว็บ", icon: Type },
  { id: "branding", label: "ตราและโทนสี", icon: Palette },
  { id: "contact", label: "ช่องทางติดต่อ", icon: Contact },
];

const pageToolDetails: Record<Exclude<Section, "dashboard" | "news" | "projects" | "voting" | "organization" | "feedback" | "archive">, { label: string; short: string; description: string }> = {
  pages: { label: "จัดการหน้าเนื้อหา", short: "หน้าเว็บ", description: "จัดการนโยบาย คลังภาพ ปฏิทิน ผลงาน และคำถามที่พบบ่อย" },
  "text-editor": { label: "แก้ไขข้อความหน้าเว็บไซต์", short: "ข้อความ", description: "แก้ไขข้อความที่แสดงบนหน้าเว็บไซต์ โดยไม่ต้องแก้ไขโค้ดหรือเปลี่ยนรูปแบบหน้าเว็บ" },
  branding: { label: "ตราและโทนสีเว็บไซต์", short: "ตรา/โทนสี", description: "จัดการตราสัญลักษณ์และชุดสีประจำเว็บไซต์" },
  contact: { label: "ช่องทางติดต่อ", short: "ติดต่อ", description: "จัดการลิงก์โซเชียล อีเมล สถานที่ และเวลาทำการ" },
};

export default function AdminWorkspace({ section }: { section: Section }) {
  const [active, setActive] = useState<Section>(section);
  useEffect(() => setActive(section), [section]);
  const academicYear = useActiveAcademicYear();
  const current = pageToolDetails[active as keyof typeof pageToolDetails] ?? sections.find((item) => item.id === active) ?? sections[0];
  const activeCategory = pageToolDetails[active as keyof typeof pageToolDetails] ? "pages" : active;
  const isPageTool = pageToolDetails[active as keyof typeof pageToolDetails] !== undefined;

  return (
    <div className="admin-workspace min-h-screen bg-[#faf8fb] text-[#241b2b]">
      <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[#eee6ef] bg-white/95 px-4 backdrop-blur md:px-7">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-[#FFECF5] text-lg font-black text-[#94007D]">Y.P.</div>
          <div>
            <div className="text-sm font-bold text-[#211C8A]">Y.P. Student Council</div>
            <div className="text-xs text-[#827785]">ระบบจัดการหลังบ้าน</div>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden rounded-full bg-[#FFECF5] px-3 py-2 text-xs font-semibold text-[#7d247a] sm:inline-flex">ปีการศึกษา {academicYear}</span>
          <Link href="/" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#ead8e8] bg-white px-3 text-xs font-semibold text-[#94007D] transition hover:bg-[#FFECF5] sm:px-4 sm:text-sm">
            <span aria-hidden="true">←</span>
            <span>กลับหน้าหลัก</span>
          </Link>
          <div className="hidden text-right sm:block">
            <div className="text-sm font-semibold">ผู้ดูแลระบบ</div>
            <div className="text-xs text-[#827785]">พื้นที่ผู้ดูแลระบบ</div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex h-[calc(100dvh-68px)] max-w-[1600px] overflow-hidden">
        <aside className="hidden h-full w-[250px] shrink-0 flex-col overflow-hidden border-r border-[#eee6ef] bg-white p-4 lg:flex">
          <p className="px-3 pb-3 pt-2 text-[11px] font-bold tracking-wider text-[#988c9b]">เมนูจัดการ</p>
          <nav aria-label="เมนูจัดการ" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1 pb-3" style={{ scrollbarWidth: "thin", scrollbarColor: "#d8bfd8 transparent" }}>
            {sections.map((item, index) => (
              <Link key={item.id} href={`/admin/${item.id}`} onClick={() => setActive(item.id)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${activeCategory === item.id ? "bg-[#FFECF5] font-bold text-[#94007D]" : "text-[#655a6b] hover:bg-[#faf6fb]"}`}>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl transition ${activeCategory === item.id ? "bg-white text-[#94007D] shadow-sm" : "bg-[#f6f0f7] text-[#766a7a]"}`}><item.icon size={18} strokeWidth={2} /></span>
                <span className="min-w-0 flex-1 leading-5">{item.label}</span>
                <span className={`text-[10px] font-bold tabular-nums ${activeCategory === item.id ? "text-[#94007D]/60" : "text-[#a99dab]"}`}>{String(index + 1).padStart(2, "0")}</span>
              </Link>
            ))}
          </nav>
          <div className="mt-auto rounded-xl bg-[#faf6fb] p-3 text-xs leading-5 text-[#817584]">
            ระบบหลังบ้าน Y.P. Student Council<br />
            <strong className="text-[#94007D]">บันทึกข้อมูลผ่าน Firestore</strong><br />
            การเข้าถึงควบคุมด้วยสิทธิ์ผู้ดูแล
          </div>
        </aside>

        <main className="admin-content min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:px-9">
          <div className="mb-6">
            <div className="mb-2 text-xs font-semibold text-[#94007D]">Y.P. ADMIN / {current.short.toUpperCase()}</div>
            <h1 className="text-2xl font-bold tracking-tight text-[#211C8A] md:text-3xl">{current.label}</h1>
            <p className="mt-2 text-sm text-[#817584]">{current.description}</p>
          </div>

          {isPageTool && (
            <nav aria-label="เครื่องมือจัดการหน้าเนื้อหา" className="mb-6 flex gap-2 overflow-x-auto pb-1">
              {pageTools.map((tool) => (
                <Link
                  key={tool.id}
                  href={`/admin/${tool.id}`}
                  onClick={() => setActive(tool.id)}
                  aria-current={active === tool.id ? "page" : undefined}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    active === tool.id
                      ? "border-[#94007D] bg-[#94007D] text-white"
                      : "border-[#eaddea] bg-white text-[#6c6070] hover:border-[#cda8c9] hover:bg-[#f7edf6]"
                  }`}
                >
                  <tool.icon size={15} aria-hidden="true" />
                  {tool.label}
                </Link>
              ))}
            </nav>
          )}

          {active === "dashboard" && <AdminDashboardManager />}
          {active === "news" && <AdminNewsManager />}
          {active === "projects" && <AdminProjectsManager />}
          {active === "voting" && <AdminVotingManager />}
          {active === "organization" && <AdminOrganizationManager />}
          {active === "pages" && <AdminPagesManager />}
          {active === "text-editor" && <AdminTextEditorManager />}
          {active === "branding" && <AdminBrandingManager />}
          {active === "contact" && <AdminContactManager />}
          {active === "feedback" && <AdminFeedbackManager />}
          {active === "archive" && <AdminArchiveManager />}
        </main>
      </div>

      <nav aria-label="เมนูจัดการบนมือถือ" className="admin-mobile-nav fixed inset-x-0 bottom-0 z-30 flex gap-1 overflow-x-auto border-t border-[#eee6ef] bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
        {sections.map((item, index) => (
          <Link key={item.id} href={`/admin/${item.id}`} onClick={() => setActive(item.id)} aria-current={activeCategory === item.id ? "page" : undefined} className={`relative flex min-w-[76px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center text-[10px] font-semibold transition ${activeCategory === item.id ? "bg-[#FFECF5] text-[#94007D]" : "text-[#766a7a] hover:bg-[#faf6fb]"}`}>
            <span className="relative grid size-8 place-items-center rounded-xl bg-[#f6f0f7]">
              <item.icon size={17} strokeWidth={2} />
              <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-[#211C8A] text-[8px] font-bold leading-none text-white">{index + 1}</span>
            </span>
            <span className="max-w-full truncate">{item.short}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
