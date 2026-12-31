import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import StitchFrame from "@/components/StitchFrame";
import PublicFeedbackForm from "@/components/PublicFeedbackForm";
import PublicNewsList from "@/components/PublicNewsList";
import { SITE_NAME } from "@/lib/site-config";

const stitchPages: Record<string, { title: string; description: string; folder: string; canonicalSlug?: string }> = {
  "online-voting": {
    title: "ระบบโหวตออนไลน์",
    description: "ร่วมลงคะแนนโหวตกิจกรรมและหัวข้อสำคัญของสภานักเรียนอย่างโปร่งใสและปลอดภัยด้วยบัญชีโรงเรียน",
    folder: "online-voting",
  },
  voting: {
    title: "ระบบโหวตออนไลน์",
    description: "ร่วมลงคะแนนโหวตกิจกรรมและหัวข้อสำคัญของสภานักเรียนอย่างโปร่งใสและปลอดภัยด้วยบัญชีโรงเรียน",
    folder: "online-voting",
    canonicalSlug: "online-voting",
  },
  "project-tracking": {
    title: "ติดตามโครงการ",
    description: "ติดตามความคืบหน้า สถานะ และรายละเอียดโครงการต่าง ๆ ของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
    folder: "project-tracking",
  },
  projects: {
    title: "ติดตามโครงการ",
    description: "ติดตามความคืบหน้า สถานะ และรายละเอียดโครงการต่าง ๆ ของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
    folder: "project-tracking",
    canonicalSlug: "project-tracking",
  },
  organization: {
    title: "โครงสร้างสภานักเรียน",
    description: "ทำเนียบคณะกรรมการและโครงสร้างการบริหารงานสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
    folder: "organization",
  },
  contact: {
    title: "ติดต่อเรา",
    description: "ช่องทางการติดต่อ โซเชียลมีเดีย สถานที่ตั้ง และเวลาทำการของสภานักเรียน",
    folder: "contact",
  },
  calendar: {
    title: "ปฏิทินกิจกรรม",
    description: "กำหนดการกิจกรรมโรงเรียน วันสำคัญ และปฏิทินการดำเนินงานของสภานักเรียน",
    folder: "calendar",
  },
  "past-activities": {
    title: "กิจกรรมที่ผ่านมา",
    description: "รวบรวมสรุปและประวัติกิจกรรมที่ผ่านมาของสภานักเรียนแยกตามปีการศึกษา",
    folder: "past-activities",
  },
  gallery: {
    title: "คลังภาพ",
    description: "คลังภาพและอัลบั้มกิจกรรมของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
    folder: "gallery",
  },
  policies: {
    title: "นโยบายและแผนงาน",
    description: "นโยบาย แผนงาน และความคืบหน้าการดำเนินงานตามพันธกิจของสภานักเรียน",
    folder: "policies",
  },
  achievements: {
    title: "ผลงานสภานักเรียน",
    description: "สรุปผลงานเด่นและความสำเร็จของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
    folder: "achievements",
  },
  faq: {
    title: "คำถามที่พบบ่อย",
    description: "รวมคำถามที่พบบ่อยและคำตอบเกี่ยวกับสภานักเรียน กิจกรรม และการใช้งานเว็บไซต์",
    folder: "faq",
  },
};

const nativePages: Record<"activities" | "announcements" | "feedback", { title: string; description: string }> = {
  activities: {
    title: "กิจกรรม",
    description: "ติดตามกิจกรรมของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์",
  },
  announcements: {
    title: "ประกาศ",
    description: "ติดตามประกาศ กำหนดการ และข้อมูลสำคัญจากสภานักเรียน",
  },
  feedback: {
    title: "เสนอความคิดเห็น",
    description: "พื้นที่รับฟังข้อเสนอแนะ ไอเดีย และปัญหาที่นักเรียนต้องการสื่อสาร",
  },
};

function MissingScreen({ type }: { type: "activities" | "announcements" | "feedback" }) {
  const isActivities = type === "activities";
  const isAnnouncements = type === "announcements";
  const isFeedback = type === "feedback";
  const { title, description } = nativePages[type];
  return (
    <div className="w-full bg-white text-[#211c35]">
      <section className="bg-[linear-gradient(120deg,#fff7fb_0%,#fff_55%,#f7f4ff_100%)]">
        <div className={`mx-auto max-w-[1200px] px-5 md:px-6 ${isFeedback ? "pt-10 pb-4 md:pt-14 md:pb-4" : "py-10 md:py-14"}`}>
          <h1 className="text-3xl font-black tracking-tight text-[#13087d] md:text-4xl">{title}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#716b7c] md:text-base">{description}</p>
        </div>
      </section>
      <section className={`mx-auto max-w-[1200px] px-5 md:px-6 ${isFeedback ? "pt-6 pb-9 md:pt-8 md:pb-12" : "py-9 md:py-12"}`}>
        {isActivities ? (
          <>
            <PublicNewsList type="กิจกรรม" />
            <nav aria-label="หน้าที่เกี่ยวข้อง" className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 border-t border-[#f0eaf2] pt-6 text-sm text-[#817584]">
              <span className="font-medium text-[#55414d]">ดูเพิ่มเติม</span>
              <Link href="/calendar" className="transition hover:text-[#94007d]">ปฏิทินกิจกรรม</Link>
              <Link href="/past-activities" className="transition hover:text-[#94007d]">กิจกรรมที่ผ่านมา</Link>
              <Link href="/gallery" className="transition hover:text-[#94007d]">คลังภาพ</Link>
            </nav>
          </>
        ) : isAnnouncements ? (
          <PublicNewsList type="ประกาศ" />
        ) : (
          <PublicFeedbackForm />
        )}
      </section>
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (slug === "activities" || slug === "announcements" || slug === "feedback") {
    const meta = nativePages[slug];
    return {
      title: meta.title,
      description: meta.description,
      alternates: { canonical: `/${slug}` },
      openGraph: {
        title: `${meta.title} | ${SITE_NAME}`,
        description: meta.description,
        url: `/${slug}`,
      },
    };
  }
  const page = stitchPages[slug];
  if (!page) return {};
  const canonical = `/${page.canonicalSlug || slug}`;
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical },
    openGraph: {
      title: `${page.title} | ${SITE_NAME}`,
      description: page.description,
      url: canonical,
    },
  };
}

export function generateStaticParams() {
  return [
    ...Object.keys(stitchPages).map((slug) => ({ slug })),
    { slug: "activities" },
    { slug: "announcements" },
    { slug: "feedback" },
  ];
}

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === "activities" || slug === "announcements" || slug === "feedback") return <MissingScreen type={slug} />;
  const page = stitchPages[slug];
  if (!page) notFound();
  return (
    <StitchFrame
      title={page.title}
      pageKey={slug === "voting" ? "online-voting" : slug === "projects" ? "project-tracking" : slug}
      desktopSrc={`/stitch/${page.folder}/desktop.html`}
      mobileSrc={`/stitch/${page.folder}/mobile.html`}
    />
  );
}
