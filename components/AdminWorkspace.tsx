"use client";

import { useEffect, useState } from "react";
import { Archive, CalendarDays, Contact, FolderKanban, LayoutDashboard, MessageSquare, Newspaper, PanelsTopLeft, Palette, Type, Users, Vote, type LucideIcon } from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import Link from "next/link";
import { db } from "@/lib/firebase";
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
import AdminHolidayManager from "@/components/AdminHolidayManager";

type Section = "dashboard" | "news" | "projects" | "voting" | "organization" | "pages" | "text-editor" | "branding" | "contact" | "feedback" | "archive" | "holidays";

const sections: { id: Section; label: string; short: string; description: string; icon: LucideIcon }[] = [
  { id: "dashboard", icon: LayoutDashboard, label: "ภาพรวมระบบ", short: "ภาพรวม", description: "ติดตามสถานะข้อมูลและงานที่ต้องดำเนินการจากฐานข้อมูลจริง" },
  { id: "news", icon: Newspaper, label: "ประกาศและกิจกรรม", short: "ประกาศ/กิจกรรม", description: "สร้าง แก้ไข และกำหนดเวลาเผยแพร่ประกาศและกิจกรรม" },
  { id: "projects", icon: FolderKanban, label: "โครงการและความคืบหน้า", short: "โครงการ", description: "จัดการโครงการ ผู้รับผิดชอบ งบประมาณ และความคืบหน้า" },
  { id: "voting", icon: Vote, label: "จัดการระบบโหวต", short: "โหวต", description: "สร้างหัวข้อ กำหนดตัวเลือก และควบคุมช่วงเวลาโหวต" },
  { id: "organization", icon: Users, label: "โครงสร้างและสมาชิก", short: "สมาชิก", description: "จัดการทำเนียบกรรมการแยกตามตำแหน่ง ฝ่าย และปีการศึกษา" },
  { id: "pages", icon: PanelsTopLeft, label: "นโยบาย คลังภาพ ปฏิทิน FAQ", short: "เนื้อหา", description: "จัดการอัลบั้ม ปฏิทิน นโยบาย ผลงาน และคำถามที่พบบ่อย" },
  { id: "text-editor", icon: Type, label: "แก้ไขข้อความหน้าเว็บไซต์", short: "ข้อความ", description: "แก้ไขข้อความที่แสดงบนหน้าเว็บไซต์ โดยไม่ต้องแก้ไขโค้ดหรือเปลี่ยนรูปแบบหน้าเว็บ" },
  { id: "branding", icon: Palette, label: "ตราและโทนสีเว็บไซต์", short: "ธีมเว็บ", description: "จัดการตราสัญลักษณ์และชุดสีประจำเว็บไซต์" },
  { id: "contact", icon: Contact, label: "ช่องทางติดต่อ", short: "ติดต่อ", description: "จัดการลิงก์โซเชียล อีเมล สถานที่ และเวลาทำการ" },
  { id: "feedback", icon: MessageSquare, label: "ข้อเสนอแนะนักเรียน", short: "ข้อเสนอแนะ", description: "ตรวจสอบ รับเรื่อง มอบหมาย และติดตามการตอบกลับ" },
  { id: "archive", icon: Archive, label: "ปีการศึกษาและสำรองข้อมูล", short: "คลังข้อมูล", description: "ตั้งค่าปีการศึกษา จัดการผู้ดูแล และสำรองข้อมูล" },
  { id: "holidays", icon: CalendarDays, label: "ตรวจทานวันสำคัญ", short: "วันสำคัญ", description: "ตรวจแหล่งข้อมูล เพิ่มข้อเสนอ และอนุมัติวันสำคัญก่อนเผยแพร่ลงปฏิทิน" },
];

export default function AdminWorkspace({ section }: { section: Section }) {
  const [active, setActive] = useState<Section>(section);
  useEffect(() => setActive(section), [section]);
  const [academicYear, setAcademicYear] = useState("2569");
  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, "settings", "global"), (snapshot) => {
      const year = snapshot.data()?.activeAcademicYear;
      if (year) setAcademicYear(String(year));
    });
  }, []);
  const current = sections.find((item) => item.id === active) ?? sections[0];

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
              <Link key={item.id} href={`/admin/${item.id}`} onClick={() => setActive(item.id)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active === item.id ? "bg-[#FFECF5] font-bold text-[#94007D]" : "text-[#655a6b] hover:bg-[#faf6fb]"}`}>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl transition ${active === item.id ? "bg-white text-[#94007D] shadow-sm" : "bg-[#f6f0f7] text-[#766a7a]"}`}><item.icon size={18} strokeWidth={2} /></span>
                <span className="min-w-0 flex-1 leading-5">{item.label}</span>
                <span className={`text-[10px] font-bold tabular-nums ${active === item.id ? "text-[#94007D]/60" : "text-[#a99dab]"}`}>{String(index + 1).padStart(2, "0")}</span>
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
          {active === "holidays" && <AdminHolidayManager />}
        </main>
      </div>

      <nav aria-label="เมนูจัดการบนมือถือ" className="admin-mobile-nav fixed inset-x-0 bottom-0 z-30 flex gap-1 overflow-x-auto border-t border-[#eee6ef] bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
        {sections.map((item, index) => (
          <Link key={item.id} href={`/admin/${item.id}`} onClick={() => setActive(item.id)} aria-current={active === item.id ? "page" : undefined} className={`relative flex min-w-[76px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center text-[10px] font-semibold transition ${active === item.id ? "bg-[#FFECF5] text-[#94007D]" : "text-[#766a7a] hover:bg-[#faf6fb]"}`}>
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
