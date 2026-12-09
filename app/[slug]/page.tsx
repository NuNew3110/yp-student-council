import Link from "next/link";
import { notFound } from "next/navigation";
import StitchFrame from "@/components/StitchFrame";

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

function MissingScreen({ type }: { type: "activities" | "feedback" }) {
  const isActivities = type === "activities";
  const title = isActivities ? "กิจกรรม" : "เสนอความคิดเห็น";
  const eyebrow = isActivities ? "NEWS & ACTIVITIES" : "YOUR VOICE MATTERS";
  const description = isActivities
    ? "พื้นที่รวมข่าวสาร ประกาศ และกิจกรรมของ Y.P. Student Council"
    : "พื้นที่รับฟังข้อเสนอแนะ ไอเดีย และปัญหาที่นักเรียนต้องการสื่อสาร";
  return (
    <main className="min-h-screen bg-white text-[#211c35]">
      <header className="border-b border-[#f0eaf2]">
        <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between px-5">
          <Link href="/" className="font-extrabold text-[#13087d]">Y.P. Student Council</Link>
          <Link href="/" className="rounded-full border border-[#e9e3ed] px-5 py-2.5 text-sm font-bold text-[#211c8a]">กลับหน้าหลัก</Link>
        </div>
      </header>
      <section className="bg-[linear-gradient(120deg,#fff7fb_0%,#fff_55%,#f7f4ff_100%)]">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <p className="text-xs font-bold tracking-[.2em] text-[#94007d]">{eyebrow}</p>
          <h1 className="mt-4 text-4xl font-black tracking-tight text-[#13087d] md:text-6xl">{title}</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-[#716b7c] md:text-lg">{description}</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        {isActivities ? (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ["ปฏิทินกิจกรรม", "ตรวจสอบกำหนดการที่กำลังจะมาถึง", "/calendar"],
                ["กิจกรรมที่ผ่านมา", "ย้อนชมกิจกรรมและการดำเนินงาน", "/past-activities"],
                ["คลังภาพ", "ชมภาพบรรยากาศจากกิจกรรมต่าง ๆ", "/gallery"]
              ].map(([heading, detail, href]) => (
                <Link key={href} href={href} className="rounded-3xl border border-[#f0eaf2] bg-white p-7 transition hover:-translate-y-1 hover:shadow-lg">
                  <h2 className="text-lg font-extrabold text-[#13087d]">{heading}</h2>
                  <p className="mt-3 text-sm leading-7 text-[#716b7c]">{detail}</p>
                  <span className="mt-5 inline-block text-sm font-bold text-[#94007d]">ดูรายละเอียด →</span>
                </Link>
              ))}
            </div>
            <div className="mt-8 rounded-3xl bg-[#fcf9fc] px-6 py-12 text-center">
              <p className="font-bold text-[#13087d]">ยังไม่มีข่าวสารหรือกิจกรรมที่เผยแพร่</p>
              <p className="mt-2 text-sm text-[#716b7c]">เมื่อมีข้อมูลที่ผ่านการตรวจสอบแล้ว จะนำมาแสดงในหน้านี้</p>
            </div>
          </>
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
            <div className="mt-8 rounded-3xl border border-[#f0eaf2] bg-[#fcf9fc] p-7 md:p-10">
              <h2 className="text-xl font-extrabold text-[#13087d]">แบบฟอร์มรับความคิดเห็น</h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-[#716b7c]">ขณะนี้หน้านี้อยู่ในระยะทดลอง ระบบยังไม่ส่งหรือบันทึกข้อมูลใด ๆ เพื่อป้องกันการสูญหายและคุ้มครองข้อมูลของผู้ส่ง เราจะเปิดรับความคิดเห็นเมื่อเชื่อมต่อและทดสอบระบบจัดเก็บข้อมูลเรียบร้อยแล้ว</p>
              <button disabled className="mt-6 cursor-not-allowed rounded-full bg-[#d8cbd8] px-6 py-3 text-sm font-bold text-white">ยังไม่เปิดรับความคิดเห็น</button>
            </div>
          </>
        )}
      </section>
      <footer className="border-t border-[#f0eaf2] bg-[#fcf9fc]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-[#716b7c] sm:flex-row sm:justify-between">
          <span>Y.P. Student Council · โรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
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
    { slug: "feedback" }
  ];
}

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === "activities" || slug === "feedback") return <MissingScreen type={slug} />;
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
