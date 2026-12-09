import { notFound } from "next/navigation";
import StitchFrame from "@/components/StitchFrame";

const adminPages: Record<string, { title: string; folder: string }> = {
  dashboard: { title: "ภาพรวมระบบ", folder: "admin-dashboard" },
  news: { title: "ข่าวสารและกิจกรรม", folder: "admin-news" },
  projects: { title: "โครงการและความคืบหน้า", folder: "admin-projects" },
  voting: { title: "จัดการระบบโหวต", folder: "admin-voting" },
  organization: { title: "โครงสร้างและสมาชิก", folder: "admin-organization" },
  pages: { title: "จัดการหน้าเนื้อหา", folder: "admin-pages" },
  feedback: { title: "ข้อเสนอแนะนักเรียน", folder: "admin-feedback" },
  archive: { title: "ปีการศึกษาและสำรองข้อมูล", folder: "admin-archive" }
};

export function generateStaticParams() {
  return Object.keys(adminPages).map((section) => ({ section }));
}

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const page = adminPages[section];
  if (!page) notFound();
  return (
    <StitchFrame
      title={`Y.P. Admin — ${page.title}`}
      desktopSrc={`/stitch/${page.folder}/desktop.html`}
      mobileSrc={`/stitch/${page.folder}/mobile.html`}
    />
  );
}
