import Link from "next/link";
import { notFound } from "next/navigation";
import StitchFrame from "@/components/StitchFrame";
import PublicFeedbackForm from "@/components/PublicFeedbackForm";
import PublicNewsList from "@/components/PublicNewsList";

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
      <header className="sticky top-0 z-40 border-b border-[#e6dce4] bg-white">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 px-5 lg:h-16 lg:gap-4 lg:px-6">
          <Link href="/" aria-label="กลับสู่หน้าหลัก SCYP STUDENT COUNCIL" className="flex min-w-0 items-center gap-2 rounded-md">
            <img src={logo} alt="ตราสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์" className="h-8 w-8 shrink-0 rounded-sm object-contain lg:h-10 lg:w-10" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold leading-tight text-[#211c8a] lg:text-base"> <span className="lg:hidden">Y.P. Council</span><span className="hidden lg:inline">SCYP STUDENT COUNCIL</span></span>
              <span className="hidden text-xs text-[#716b7c] lg:block">สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
              <span className="text-[10px] font-semibold leading-tight text-[#94007d] lg:hidden">สภานักเรียน ปีการศึกษา 2569</span>
            </span>
          </Link>
          <nav aria-label="เมนูหลัก" className="hidden items-center gap-8 lg:flex">
            <Link href="/" className="text-sm font-semibold text-[#716b7c] transition hover:text-[#94007d]">หน้าหลัก</Link>
            <Link href="/activities" aria-current="page" className="text-sm font-bold text-[#94007d]">กิจกรรม</Link>
            <Link href="/project-tracking" className="text-sm font-semibold text-[#716b7c] transition hover:text-[#94007d]">ติดตามโครงการ</Link>
            <Link href="/online-voting" className="text-sm font-semibold text-[#716b7c] transition hover:text-[#94007d]">โหวตออนไลน์</Link>
            <Link href="/#categories" className="text-sm font-semibold text-[#716b7c] transition hover:text-[#94007d]">หมวดหมู่ทั้งหมด</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden whitespace-nowrap rounded-full border border-[#e6dce4] bg-[#faf7fc] px-3 py-1.5 text-xs font-semibold text-[#211c8a] lg:inline-flex">สภานักเรียน ปีการศึกษา 2569</span>
            <Link href="/contact" className="inline-flex items-center rounded-full bg-[#94007d] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7b0068] lg:hidden">LINE OA</Link>
            <Link href="/contact" className="hidden items-center justify-center rounded-full bg-[#94007d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#7b0068] lg:inline-flex">ช่องทางติดต่อ</Link>
            <details className="relative lg:hidden">
              <summary className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full border border-[#e6dce4] bg-[#faf7fc] text-xl text-[#211c8a]" aria-label="เปิดเมนู">☰</summary>
              <nav aria-label="เมนูมือถือ" className="absolute right-0 top-11 z-50 grid w-56 gap-1 rounded-2xl border border-[#e6dce4] bg-white p-2 shadow-xl">
                <Link href="/" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#55414d] hover:bg-[#faf7fc]">หน้าหลัก</Link>
                <Link href="/activities" aria-current="page" className="rounded-lg bg-[#ffecf5] px-3 py-2.5 text-sm font-bold text-[#94007d]">กิจกรรม</Link>
                <Link href="/project-tracking" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#55414d] hover:bg-[#faf7fc]">ติดตามโครงการ</Link>
                <Link href="/online-voting" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#55414d] hover:bg-[#faf7fc]">โหวตออนไลน์</Link>
                <Link href="/organization" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#55414d] hover:bg-[#faf7fc]">โครงสร้างสภาฯ</Link>
                <Link href="/feedback" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#55414d] hover:bg-[#faf7fc]">เสนอความคิดเห็น</Link>
                <Link href="/contact" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#94007d] hover:bg-[#faf7fc]">ช่องทางติดต่อ</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>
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
      <footer className="border-t border-[#f0eaf2] bg-[#fcf9fc]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-5 py-8 text-sm text-[#716b7c] sm:flex-row sm:justify-between md:px-6">
          <span>SCYP STUDENT COUNCIL · สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
          <Link href="/" className="font-bold text-[#94007d]">กลับหน้าหลัก</Link>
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
