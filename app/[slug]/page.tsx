import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Camera, CircleHelp, ClipboardList, FolderKanban, Mail, Megaphone, MessageSquareText, ShieldCheck, Trophy, Users, Vote } from "lucide-react";

const pages = {
  activities: {
    title: "กิจกรรม", eyebrow: "NEWS & ACTIVITIES",
    description: "ติดตามข่าวสาร ประกาศ และกิจกรรมที่สภานักเรียนจัดขึ้น พร้อมรายละเอียดและช่องทางเข้าร่วม",
    intro: "พื้นที่รวมข่าวสารและกิจกรรมของ Y.P. Student Council",
    icon: Megaphone,
    items: ["ข่าวประชาสัมพันธ์จากสภานักเรียน", "โปสเตอร์และรายละเอียดกิจกรรม", "ลิงก์สมัครหรือเข้าร่วมกิจกรรมจากหน่วยงานที่เกี่ยวข้อง"],
    empty: "เมื่อมีข่าวหรือกิจกรรมใหม่ สภานักเรียนจะเผยแพร่รายละเอียดในหน้านี้"
  },
  organization: {
    title: "โครงสร้างสภานักเรียน", eyebrow: "OUR ORGANIZATION",
    description: "ทำความรู้จักคณะกรรมการสภานักเรียน ฝ่ายงาน และหน้าที่ความรับผิดชอบในแต่ละปีการศึกษา",
    intro: "โครงสร้างการทำงานที่ชัดเจน ช่วยให้การประสานงานและการทำงานร่วมกันเป็นระบบ",
    icon: Users,
    items: ["รายชื่อและตำแหน่งคณะกรรมการ", "หน้าที่และความรับผิดชอบของแต่ละฝ่าย", "ประวัติคณะกรรมการแยกตามปีการศึกษา"],
    empty: "ข้อมูลรายชื่อและแผนผังคณะกรรมการจะปรากฏเมื่อมีการเผยแพร่ข้อมูลอย่างเป็นทางการ"
  },
  contact: {
    title: "ติดต่อเรา", eyebrow: "GET IN TOUCH",
    description: "ช่องทางติดต่อสภานักเรียนและติดตามข่าวสารจากช่องทางประชาสัมพันธ์อย่างเป็นทางการ",
    intro: "ติดต่อ ประสานงาน หรือส่งข้อความถึงสภานักเรียน",
    icon: Mail,
    items: ["Facebook: SCYP.TRANG", "Instagram: s.c.y.p_official", "ห้องสภานักเรียน: อาคาร 4 ชั้น 1"],
    empty: "หากเป็นเรื่องเร่งด่วน สามารถติดต่อผ่านช่องทางประชาสัมพันธ์ของสภานักเรียน"
  },
  calendar: {
    title: "ปฏิทินกิจกรรม", eyebrow: "EVENT CALENDAR",
    description: "ติดตามกำหนดการสำคัญและวางแผนเข้าร่วมกิจกรรมของสภานักเรียน",
    intro: "รวมกำหนดการกิจกรรมไว้ในที่เดียว",
    icon: CalendarDays,
    items: ["กำหนดการที่กำลังจะมาถึง", "วันและเวลาจัดกิจกรรม", "รายละเอียดสถานที่และการเข้าร่วม"],
    empty: "ยังไม่มีการเผยแพร่กำหนดการในปฏิทิน"
  },
  "past-activities": {
    title: "กิจกรรมที่ผ่านมา", eyebrow: "PAST ACTIVITIES",
    description: "ย้อนชมกิจกรรมและโครงการที่สภานักเรียนได้ดำเนินการ พร้อมสรุปผลการทำงาน",
    intro: "บันทึกกิจกรรมที่ผ่านมา เพื่อให้เห็นพัฒนาการและการทำงานอย่างต่อเนื่อง",
    icon: CalendarDays,
    items: ["สรุปกิจกรรมที่ดำเนินการแล้ว", "ภาพบรรยากาศและรายละเอียด", "ผลการดำเนินงานและสิ่งที่ได้เรียนรู้"],
    empty: "กิจกรรมที่เสร็จสิ้นแล้วจะถูกรวบรวมไว้ในหน้านี้"
  },
  gallery: {
    title: "คลังภาพ", eyebrow: "PHOTO GALLERY",
    description: "รวบรวมภาพถ่ายกิจกรรมและความทรงจำของสภานักเรียน พร้อมเชื่อมต่อไปยังอัลบั้มภาพ",
    intro: "ภาพถ่ายเล่าเรื่องราวการทำงานและการมีส่วนร่วมของนักเรียน",
    icon: Camera,
    items: ["อัลบั้มภาพแยกตามกิจกรรม", "ภาพบรรยากาศการทำงาน", "ลิงก์ไปยังคลังภาพ Google Drive"],
    empty: "คลังภาพจะเปิดให้เข้าชมเมื่อมีการเพิ่มอัลบั้มที่ผ่านการตรวจสอบแล้ว"
  },
  policies: {
    title: "นโยบายและแผนงาน", eyebrow: "POLICIES & PLANS",
    description: "อ่านแนวทาง นโยบาย และแผนการดำเนินงานของสภานักเรียนในแต่ละปีการศึกษา",
    intro: "เป้าหมายที่ชัดเจน คือจุดเริ่มต้นของการทำงานที่ตรวจสอบได้",
    icon: ClipboardList,
    items: ["นโยบายและเป้าหมายประจำปี", "แผนการดำเนินงานและผู้รับผิดชอบ", "เอกสารสรุปผลและการประเมินงาน"],
    empty: "เอกสารนโยบายและแผนงานจะเผยแพร่เมื่อผ่านการตรวจสอบจากสภานักเรียน"
  },
  achievements: {
    title: "ผลงานสภานักเรียน", eyebrow: "OUR ACHIEVEMENTS",
    description: "รวบรวมผลงาน ความสำเร็จ และการได้รับการยอมรับจากการดำเนินงานของสภานักเรียน",
    intro: "บันทึกผลงานที่เกิดจากความร่วมมือและความตั้งใจ",
    icon: Trophy,
    items: ["ผลงานและรางวัลที่ได้รับ", "กิจกรรมที่สร้างประโยชน์ต่อโรงเรียน", "หลักฐานและรายละเอียดผลงาน"],
    empty: "ผลงานจะถูกเพิ่มพร้อมรายละเอียดและหลักฐานประกอบ"
  },
  feedback: {
    title: "เสนอความคิดเห็น", eyebrow: "YOUR VOICE MATTERS",
    description: "พื้นที่รับฟังข้อเสนอแนะ ไอเดียกิจกรรม ความเห็นต่อการทำงาน และการแจ้งปัญหา",
    intro: "ทุกความคิดเห็นมีส่วนช่วยให้โรงเรียนเป็นพื้นที่ที่ดีขึ้น",
    icon: MessageSquareText,
    items: ["เสนอไอเดียหรือกิจกรรมใหม่", "แสดงความคิดเห็นต่อการทำงานของสภา", "แจ้งปัญหาหรือเรื่องที่ต้องการประสานงาน"],
    empty: "แบบฟอร์มรับความคิดเห็นจะเปิดใช้งานหลังจากเชื่อมต่อระบบจัดเก็บข้อมูลและตรวจสอบความเป็นส่วนตัวแล้ว"
  },
  voting: {
    title: "โหวตออนไลน์", eyebrow: "ONLINE VOTING",
    description: "ร่วมลงคะแนนในหัวข้อที่สภานักเรียนเปิดให้โหวต โดยคำนึงถึงความถูกต้องและความเป็นส่วนตัว",
    intro: "เสียงของนักเรียนมีความหมายต่อการตัดสินใจร่วมกัน",
    icon: Vote,
    items: ["ยืนยันสิทธิ์ด้วยบัญชีอีเมลโรงเรียน", "หนึ่งบัญชีลงคะแนนได้หนึ่งครั้งต่อหัวข้อ", "แสดงผลคะแนนรวมโดยไม่เปิดเผยตัวเลือกของแต่ละคน"],
    empty: "ระบบโหวตยังไม่เปิดใช้งาน การลงคะแนนจะเปิดได้เมื่อเชื่อมระบบยืนยันตัวตนและทดสอบความปลอดภัยเรียบร้อยแล้ว"
  },
  faq: {
    title: "คำถามที่พบบ่อย", eyebrow: "HELP & FAQ",
    description: "คำตอบสำหรับข้อสงสัยเกี่ยวกับสภานักเรียน โครงการ ช่องทางติดต่อ และการมีส่วนร่วม",
    intro: "รวมคำตอบเบื้องต้นสำหรับคำถามที่นักเรียนมักสงสัย",
    icon: CircleHelp,
    items: ["สภานักเรียนทำหน้าที่อะไร?", "สามารถเสนอความคิดเห็นได้ทางไหน?", "ติดตามข่าวสารและกิจกรรมได้จากที่ใด?", "หากต้องการประสานงานควรติดต่อใคร?"],
    empty: "คำตอบเพิ่มเติมจะถูกรวบรวมและปรับปรุงตามคำถามที่ได้รับ"
  },
  projects: {
    title: "ติดตามโครงการ", eyebrow: "PROJECT TRACKER",
    description: "ติดตามสถานะ ความคืบหน้า ผู้รับผิดชอบ และผลการดำเนินงานของโครงการสภานักเรียน",
    intro: "ติดตามการทำงานอย่างโปร่งใส เห็นความคืบหน้าได้เป็นขั้นตอน",
    icon: FolderKanban,
    items: ["เร็ว ๆ นี้", "กำลังดำเนินกิจกรรม", "ดำเนินกิจกรรมแล้ว"],
    empty: "เมื่อมีโครงการที่ได้รับการยืนยันและเผยแพร่ จะมีรายละเอียดและสถานะปรากฏในหน้านี้"
  }
} as const;

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = pages[slug as keyof typeof pages];
  if (!data) notFound();
  const Icon = data.icon;

  return (
    <main className="min-h-screen bg-white">
      <header className="border-b border-[#f0eaf2] bg-white">
        <div className="container flex h-[76px] items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--magenta)] font-black text-white">YP</span>
            <span><span className="block text-sm font-extrabold text-[var(--navy-deep)]">Y.P. Student Council</span><span className="block text-xs text-[var(--muted)]">โรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span></span>
          </Link>
          <Link href="/" className="secondary-button text-sm"><ArrowLeft size={16} className="mr-2" /> กลับหน้าหลัก</Link>
        </div>
      </header>
      <section className="bg-[linear-gradient(120deg,#fff7fb_0%,#fff_55%,#f7f4ff_100%)]">
        <div className="container py-16 md:py-24">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[var(--magenta)] shadow-sm"><Icon size={27} /></div>
          <p className="mt-7 text-xs font-bold tracking-[.2em] text-[var(--magenta)]">{data.eyebrow}</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-[var(--navy-deep)] md:text-6xl">{data.title}</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-[var(--muted)] md:text-lg">{data.description}</p>
        </div>
      </section>
      <section className="container grid gap-10 py-16 md:grid-cols-[1fr_.8fr] md:py-20">
        <div>
          <span className="pill">Y.P. STUDENT COUNCIL</span>
          <h2 className="mt-5 text-2xl font-extrabold leading-snug text-[var(--navy-deep)] md:text-3xl">{data.intro}</h2>
          <div className="mt-8 space-y-4">
            {data.items.map((item, index) => (
              <div key={item} className="flex gap-4 rounded-2xl border border-[#f0eaf2] p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#fff0f8] text-sm font-bold text-[var(--magenta)]">{String(index + 1).padStart(2, "0")}</span>
                <p className="pt-1 text-sm leading-7 text-[var(--foreground)]">{item}</p>
              </div>
            ))}
          </div>
          {slug === "faq" && (
            <div className="mt-8 space-y-3">
              {[
                ["สภานักเรียนทำหน้าที่อะไร?", "เป็นตัวแทนเสียงของนักเรียน ประสานงาน รับฟังความคิดเห็น และร่วมดำเนินกิจกรรมเพื่อพัฒนาสภาพแวดล้อมในโรงเรียน"],
                ["สามารถเสนอความคิดเห็นได้ทางไหน?", "สามารถติดตามช่องทางรับความคิดเห็นที่สภานักเรียนประกาศอย่างเป็นทางการ โดยแบบฟอร์มบนเว็บไซต์จะเปิดเมื่อระบบจัดเก็บข้อมูลพร้อมใช้งาน"],
                ["ติดตามข่าวสารและกิจกรรมได้จากที่ใด?", "ติดตามได้จากเว็บไซต์นี้ รวมถึง Facebook SCYP.TRANG และ Instagram s.c.y.p_official"],
                ["หากต้องการประสานงานควรติดต่อใคร?", "ติดต่อผ่านช่องทางประชาสัมพันธ์ของสภานักเรียน หรือประสานงานที่ห้องสภานักเรียน อาคาร 4 ชั้น 1"]
              ].map(([question, answer]) => (
                <details key={question} className="group rounded-2xl border border-[#f0eaf2] bg-white p-5">
                  <summary className="cursor-pointer list-none font-bold text-[var(--navy-deep)] marker:hidden">{question}<span className="float-right ml-3 text-[var(--magenta)] transition-transform group-open:rotate-45">＋</span></summary>
                  <p className="mt-4 text-sm leading-7 text-[var(--muted)]">{answer}</p>
                </details>
              ))}
            </div>
          )}
        </div>
        <aside className="h-fit rounded-[28px] bg-[#fcf9fc] p-7 md:p-9">
          <div className="flex items-center gap-3 text-[var(--navy-deep)]"><ShieldCheck size={21} className="text-[var(--magenta)]" /><h2 className="font-extrabold">ข้อมูลจากสภานักเรียน</h2></div>
          <p className="mt-5 text-sm leading-7 text-[var(--muted)]">{data.empty}</p>
          <div className="mt-7 rounded-2xl border border-[#eee5ef] bg-white p-5">
            <p className="text-xs font-bold tracking-wide text-[var(--magenta)]">STAY CONNECTED</p>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">ติดตามประกาศและความเคลื่อนไหวผ่านช่องทางประชาสัมพันธ์ของสภานักเรียน</p>
            <a href="https://www.facebook.com/SCYP.TRANG" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center text-sm font-bold text-[var(--magenta)]">Facebook สภานักเรียน <ArrowRight size={15} className="ml-2" /></a>
          </div>
        </aside>
      </section>
      <footer className="border-t border-[#f0eaf2] bg-[#fcf9fc]">
        <div className="container flex flex-col gap-3 py-8 text-sm text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} Y.P. Student Council</span><Link href="/" className="font-bold text-[var(--magenta)]">กลับสู่หน้าหลัก <ArrowRight size={14} className="ml-1 inline" /></Link></div>
      </footer>
    </main>
  );
}
