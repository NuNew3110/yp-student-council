import Link from "next/link";
import { ArrowRight, CalendarDays, Camera, ClipboardList, FolderKanban, Mail, Megaphone, MessageSquareText, ShieldCheck, Sparkles, Trophy, Users, Vote, CircleHelp, Clock3 } from "lucide-react";

const sections = [
  { icon: Megaphone, title: "กิจกรรม", detail: "ข่าวสาร ประกาศ และกิจกรรมที่กำลังจะเกิดขึ้น", href: "/activities", number: "01" },
  { icon: Users, title: "โครงสร้างสภานักเรียน", detail: "รู้จักคณะกรรมการ ฝ่ายงาน และหน้าที่", href: "/organization", number: "02" },
  { icon: Mail, title: "ติดต่อเรา", detail: "ช่องทางติดต่อและประสานงานกับสภา", href: "/contact", number: "03" },
  { icon: CalendarDays, title: "ปฏิทินกิจกรรม", detail: "ติดตามกำหนดการสำคัญของโรงเรียน", href: "/calendar", number: "04" },
  { icon: Clock3, title: "กิจกรรมที่ผ่านมา", detail: "ย้อนชมกิจกรรมและผลการดำเนินงาน", href: "/past-activities", number: "05" },
  { icon: Camera, title: "คลังภาพ", detail: "ภาพบรรยากาศและอัลบั้มกิจกรรม", href: "/gallery", number: "06" },
  { icon: ClipboardList, title: "นโยบายและแผนงาน", detail: "แนวทางและเป้าหมายการทำงานของสภา", href: "/policies", number: "07" },
  { icon: Trophy, title: "ผลงานสภานักเรียน", detail: "รวบรวมผลงานและความสำเร็จ", href: "/achievements", number: "08" },
  { icon: MessageSquareText, title: "เสนอความคิดเห็น", detail: "ส่งไอเดีย ความเห็น หรือแจ้งปัญหา", href: "/feedback", number: "09" },
  { icon: Vote, title: "โหวตออนไลน์", detail: "ร่วมลงคะแนนในหัวข้อที่เปิดให้โหวต", href: "/voting", number: "10" },
  { icon: CircleHelp, title: "คำถามที่พบบ่อย", detail: "คำตอบสำหรับข้อสงสัยที่พบบ่อย", href: "/faq", number: "11" },
  { icon: FolderKanban, title: "ติดตามโครงการ", detail: "ดูสถานะและความคืบหน้าของโครงการ", href: "/projects", number: "12" }
];

export default function Home() {
  return (
    <main>
      <header className="sticky top-0 z-30 border-b border-[#f2edf3] bg-white/90 backdrop-blur-xl">
        <div className="container flex min-h-[72px] items-center justify-between gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--magenta)] text-base font-black text-white">YP</span>
            <span><span className="block text-sm font-extrabold tracking-tight text-[var(--navy-deep)]">Y.P. Student Council</span><span className="block text-[11px] text-[var(--muted)]">โรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span></span>
          </Link>
          <nav className="hidden items-center gap-6 lg:flex" aria-label="เมนูหลัก">
            <Link className="nav-link" href="/activities">กิจกรรม</Link>
            <Link className="nav-link" href="/organization">โครงสร้างสภา</Link>
            <Link className="nav-link" href="/policies">นโยบายและผลงาน</Link>
            <Link className="nav-link" href="/contact">ติดต่อเรา</Link>
          </nav>
          <Link className="primary-button text-xs sm:text-sm" href="/feedback">ร่วมเสนอความคิดเห็น <ArrowRight size={15} className="ml-2" /></Link>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[linear-gradient(120deg,#fff7fb_0%,#fff_48%,#f7f4ff_100%)]">
        <div className="pointer-events-none absolute -right-24 -top-32 h-[430px] w-[430px] rounded-full bg-[var(--soft-lilac)] opacity-60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 left-[-100px] h-[380px] w-[380px] rounded-full bg-[var(--soft-pink)] opacity-80 blur-3xl" />
        <div className="container relative grid min-h-[570px] items-center gap-12 py-20 md:grid-cols-[1.1fr_.9fr]">
          <div className="max-w-[650px]">
            <span className="pill"><Sparkles size={14} className="mr-2" /> Student voice · Student action</span>
            <p className="mt-7 text-sm font-bold tracking-[.18em] text-[var(--magenta)]">Y.P. STUDENT COUNCIL</p>
            <h1 className="mt-4 text-5xl leading-[1.13] font-black tracking-[-.055em] text-[var(--navy-deep)] md:text-7xl">เสียงของเรา<br /><span className="text-[var(--magenta)]">เปลี่ยนโรงเรียน</span>ได้</h1>
            <p className="mt-6 max-w-[520px] text-base leading-8 text-[var(--muted)] md:text-lg">พื้นที่กลางในการสื่อสาร ติดตามกิจกรรม และร่วมสร้างสรรค์โรงเรียนให้น่าอยู่ไปด้วยกัน</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link className="primary-button" href="/activities">สำรวจกิจกรรม <ArrowRight size={17} className="ml-2" /></Link>
              <Link className="secondary-button" href="/organization">รู้จักสภานักเรียน</Link>
            </div>
            <div className="mt-12 flex items-center gap-3 text-sm text-[var(--muted)]"><ShieldCheck size={18} className="text-[var(--magenta)]" /> พื้นที่สื่อสารเพื่อทุกคนในโรงเรียน</div>
          </div>
          <div className="relative mx-auto w-full max-w-[470px]">
            <div className="absolute -inset-5 rounded-[42px] bg-gradient-to-br from-[#f9d8ef] to-[#e7e3ff] blur-xl" />
            <div className="relative overflow-hidden rounded-[34px] border border-white/80 bg-white p-7 shadow-[0_30px_90px_rgba(61,24,83,.12)]">
              <div className="flex items-center justify-between"><span className="text-xs font-bold tracking-[.15em] text-[var(--magenta)]">OUR COMMUNITY</span><span className="rounded-full bg-[#f7f2fa] px-3 py-1 text-xs text-[var(--muted)]">Y.P. Council</span></div>
              <div className="mt-9 rounded-[26px] bg-gradient-to-br from-[var(--magenta)] to-[var(--navy-purple)] p-8 text-white">
                <div className="text-sm text-white/75">Together, we make</div><div className="mt-2 text-4xl font-black tracking-tight">A Better<br />School.</div>
                <div className="mt-8 flex items-center justify-between"><div className="text-xs text-white/75">Listen · Lead · Change</div><div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15"><ArrowRight /></div></div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#fff4fa] p-4"><div className="text-2xl font-black text-[var(--magenta)]">01</div><div className="mt-1 text-xs text-[var(--muted)]">รับฟังทุกเสียง</div></div>
                <div className="rounded-2xl bg-[#f5f3ff] p-4"><div className="text-2xl font-black text-[var(--navy-purple)]">02</div><div className="mt-1 text-xs text-[var(--muted)]">ลงมือทำอย่างตั้งใจ</div></div>
              </div>
            </div>
            <div className="absolute -left-8 top-20 hidden rounded-2xl border border-[#f2e9f3] bg-white px-4 py-3 shadow-lg sm:block"><div className="text-xs text-[var(--muted)]">Student voice</div><div className="font-bold text-[var(--navy-deep)]">Your voice matters.</div></div>
          </div>
        </div>
      </section>

      <section id="about" className="container py-20 md:py-24">
        <div className="mx-auto max-w-[700px] text-center">
          <span className="pill">WELCOME TO Y.P.</span>
          <h2 className="section-title mt-5 text-[var(--navy-deep)]">พื้นที่ของนักเรียน<br />เพื่อการเปลี่ยนแปลงที่ดีขึ้น</h2>
          <p className="mt-5 leading-8 text-[var(--muted)]">เว็บไซต์สภานักเรียนเป็นศูนย์กลางข้อมูลข่าวสาร การดำเนินงาน และช่องทางการมีส่วนร่วมของนักเรียนทุกระดับชั้น</p>
        </div>
      </section>

      <section id="sections" className="bg-[#fcf9fc] py-20 md:py-24">
        <div className="container">
          <div className="mx-auto max-w-[700px] text-center"><span className="pill">EXPLORE THE WEBSITE</span><h2 className="section-title mt-4 text-[var(--navy-deep)]">ทุกเรื่องของสภา อยู่ที่นี่</h2><p className="mt-3 leading-7 text-[var(--muted)]">เลือกหมวดหมู่เพื่อดูข้อมูลและรายละเอียดของแต่ละส่วน</p></div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map(({ icon: Icon, title, detail, href, number }) => (
              <Link key={href} href={href} className="soft-card group p-6">
                <div className="flex items-center justify-between"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0f8] text-[var(--magenta)]"><Icon size={22} /></div><span className="text-xs font-bold tracking-widest text-[#c4b7c7]">{number}</span></div>
                <h3 className="mt-5 text-lg font-extrabold text-[var(--navy-deep)]">{title}</h3>
                <p className="mt-2 min-h-[48px] text-sm leading-7 text-[var(--muted)]">{detail}</p>
                <div className="mt-4 flex items-center text-sm font-bold text-[var(--magenta)]">ดูรายละเอียด <ArrowRight size={15} className="ml-2 transition-transform group-hover:translate-x-1" /></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-20 md:py-24">
        <div className="grid items-center gap-8 rounded-[32px] bg-[var(--navy-deep)] p-8 text-white md:grid-cols-[1fr_auto] md:p-14">
          <div><span className="text-xs font-bold tracking-[.2em] text-[#f6b9e6]">OUR COMMITMENT</span><h2 className="mt-4 text-3xl leading-tight font-black md:text-4xl">ตั้งใจรับฟัง<br />พร้อมลงมือทำ</h2><p className="mt-4 max-w-[570px] leading-8 text-white/70">ติดตามนโยบาย แผนงาน และผลงานของสภานักเรียนได้ในพื้นที่เดียว</p></div>
          <Link href="/policies" className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 font-bold text-[var(--navy-deep)]">ดูนโยบายและแผนงาน <ArrowRight size={17} className="ml-2" /></Link>
        </div>
      </section>

      <footer id="contact" className="border-t border-[#f0eaf2] bg-[#fcf9fc]">
        <div className="container flex flex-col gap-6 py-12 md:flex-row md:items-center md:justify-between">
          <div><div className="font-extrabold text-[var(--navy-deep)]">Y.P. Student Council</div><p className="mt-2 text-sm text-[var(--muted)]">โรงเรียนย่านตาขาวรัฐชนูปถัมภ์ · จังหวัดตรัง</p></div>
          <div className="flex flex-wrap gap-5 text-sm text-[var(--muted)]"><Link href="/activities">กิจกรรม</Link><Link href="/organization">โครงสร้างสภา</Link><Link href="/feedback">ความคิดเห็น</Link><Link href="/contact">ติดต่อเรา</Link></div>
          <div className="text-xs text-[var(--muted)]">© {new Date().getFullYear()} Y.P. Student Council</div>
        </div>
      </footer>
    </main>
  );
}
