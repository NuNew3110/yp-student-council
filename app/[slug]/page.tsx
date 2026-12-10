import Link from "next/link";
import { notFound } from "next/navigation";
import StitchFrame from "@/components/StitchFrame";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import PublicFeedbackForm from "@/components/PublicFeedbackForm";
import PublicNewsList from "@/components/PublicNewsList";
import PublicPageMotion from "@/components/PublicPageMotion";

const stitchPages: Record<string, { title: string; folder: string }> = {
  "online-voting": { title: "ระบบโหวตออนไลน์", folder: "online-voting" },
  voting: { title: "ระบบโหวตออนไลน์", folder: "online-voting" },
  "project-tracking": { title: "ติดตามโครงการ", folder: "project-tracking" },
  projects: { title: "ติดตามโครงการ", folder: "project-tracking" },
  organization: { title: "โครงสร้างสภานักเรียน", folder: "organization" },
  contact: { title: "ติดต่อเรา", folder: "contact" },
  calendar: { title: "ปฏิทินกิจกรรม", folder: "calendar" },
  "past-activities": { title: "กิจกรรมที่ผ่านมา", folder: "past-activities" },
  gallery: { title: "คลังภาพ", folder: "gallery" },
  policies: { title: "นโยบายและแผนงาน", folder: "policies" },
  achievements: { title: "ผลงานสภานักเรียน", folder: "achievements" },
  faq: { title: "คำถามที่พบบ่อย", folder: "faq" }
};

function MissingScreen({ type }: { type: "activities" | "announcements" | "feedback" }) {
  const isActivities = type === "activities";
  const isAnnouncements = type === "announcements";
  const title = isActivities ? "กิจกรรม" : isAnnouncements ? "ประกาศ" : "เสนอความคิดเห็น";
  const description = isActivities
    ? "ติดตามกิจกรรมของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"
    : isAnnouncements ? "ติดตามประกาศ กำหนดการ และข้อมูลสำคัญจากสภานักเรียน"
    : "พื้นที่รับฟังข้อเสนอแนะ ไอเดีย และปัญหาที่นักเรียนต้องการสื่อสาร";
  const logo = "https://lh3.googleusercontent.com/aida/ALJJyrClMwKw-IAI87xDGGnaRnhYPTngnNOt-_cLyBZW0kCEvP2ZiLN_w1KuggYnZAaX4wGfBeGuS1Xcc1XJApBGH9iOUNtsY7SbtRzfqZVWFEj7ec9cAsKVDuR9XbAl7raZYgMwcTHj0XTLOudBMAGruAN3arD52JEHi0x6zr0GcwjNuDpXJxFr51gOjzEG3oHqLYVX3-BMFeKR73dJK_CXXu46F1JChL2jXUxx0_LV8-R9ONzHLuXUKN2B0ouj";
  return (
    <main className="min-h-screen bg-white text-[#211c35]">
      <PublicPageMotion />
      <PublicSiteHeader activePage={type} />
      <section className="bg-[linear-gradient(120deg,#fff7fb_0%,#fff_55%,#f7f4ff_100%)]">
        <div className="mx-auto max-w-[1200px] px-5 py-10 md:px-6 md:py-14">
          <h1 className="text-3xl font-black tracking-tight text-[#13087d] md:text-4xl">{title}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#716b7c] md:text-base">{description}</p>
        </div>
      </section>
      <section className="mx-auto max-w-[1200px] px-5 py-9 md:px-6 md:py-12">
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
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ["เสนอไอเดีย", "แบ่งปันแนวคิดหรือกิจกรรมที่อยากให้เกิดขึ้น"],
                ["แสดงความคิดเห็น", "สะท้อนมุมมองต่อการทำงานของสภานักเรียน"],
                ["แจ้งปัญหา", "แจ้งเรื่องที่ต้องการให้สภาช่วยประสานงาน"]
              ].map(([heading, detail]) => (
                <div key={heading} className="rounded-3xl border border-[#f0eaf2] p-7">
                  <h2 className="font-extrabold text-[#13087d]">{heading}</h2>
                  <p className="mt-3 text-sm leading-7 text-[#716b7c]">{detail}</p>
                </div>
              ))}
            </div>
            <PublicFeedbackForm />
          </>
        )}
      </section>
      <footer className="border-t border-[#f0eaf2] bg-[#fcf9fc] py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-6 px-5 md:flex-row md:px-6">
          <Link href="/" aria-label="กลับหน้าหลัก SCYP STUDENT COUNCIL" className="flex items-center gap-4">
            <img src="/api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP" alt="ตราสภานักเรียน" className="h-12 w-12 object-contain" />
            <span className="flex flex-col gap-1">
              <strong className="font-semibold text-[#211c8a]">SCYP STUDENT COUNCIL</strong>
              <span className="text-sm text-[#716b7c]">สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
            </span>
          </Link>
          <nav aria-label="ลิงก์ท้ายเว็บไซต์" className="flex flex-wrap items-center justify-center gap-5 text-sm">
            <a href="#contact" className="text-[#716b7c] hover:text-[#94007d]">ติดต่อสภาฯ</a>
            <a href="#faq" className="text-[#716b7c] hover:text-[#94007d]">คำถามที่พบบ่อย</a>
            <a href="#admin" className="font-semibold text-[#211c8a] hover:underline">สำหรับผู้ดูแลระบบ</a>
          </nav>
        </div>
      </footer>
    </main>
  );
}
export function generateStaticParams() {
  return [
    ...Object.keys(stitchPages).map((slug) => ({ slug })),
    { slug: "activities" },
    { slug: "announcements" },
    { slug: "feedback" }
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
