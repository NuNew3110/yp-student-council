import { ArrowRight, CalendarDays, Camera, ChevronRight, ClipboardList, Megaphone, MessageCircle, ShieldCheck, Sparkles, Vote } from "lucide-react";

const sections = [
  { icon: Megaphone, title: "ข่าวสารและกิจกรรม", detail: "ติดตามประกาศและกิจกรรมล่าสุดของสภานักเรียน", href: "#activities", tone: "pink" },
  { icon: ClipboardList, title: "นโยบายและแผนงาน", detail: "ดูแนวทางการทำงานและโครงการของสภานักเรียน", href: "#plans", tone: "purple" },
  { icon: CalendarDays, title: "ปฏิทินกิจกรรม", detail: "ตรวจสอบกำหนดการสำคัญของโรงเรียน", href: "#calendar", tone: "pink" },
  { icon: Camera, title: "คลังภาพกิจกรรม", detail: "ย้อนชมภาพบรรยากาศกิจกรรมที่ผ่านมา", href: "#gallery", tone: "purple" },
  { icon: Vote, title: "โหวตออนไลน์", detail: "ร่วมแสดงความคิดเห็นผ่านการลงคะแนน", href: "#vote", tone: "pink" },
  { icon: MessageCircle, title: "ส่งความคิดเห็น", detail: "พื้นที่รับฟังข้อเสนอแนะจากนักเรียน", href: "#feedback", tone: "purple" }
];

export default function Home() {
  return (
    <main>
      <header className="sticky top-0 z-20 border-b border-[#f2edf3] bg-white/90 backdrop-blur-xl">
        <div className="container flex h-[76px] items-center justify-between gap-6">
          <a href="#" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--magenta)] text-lg font-black text-white">YP</div>
            <div>
              <div className="text-[15px] font-extrabold tracking-tight text-[var(--navy-deep)]">Y.P. Student Council</div>
              <div className="text-[11px] text-[var(--muted)]">โรงเรียนย่านตาขาวรัฐชนูปถัมภ์</div>
            </div>
          </a>
          <nav className="hidden items-center gap-7 md:flex" aria-label="เมนูหลัก">
            <a className="nav-link" href="#about">เกี่ยวกับเรา</a>
            <a className="nav-link" href="#activities">กิจกรรม</a>
            <a className="nav-link" href="#plans">นโยบายและผลงาน</a>
            <a className="nav-link" href="#contact">ติดต่อ</a>
          </nav>
          <a className="primary-button text-sm" href="#feedback">ร่วมเสนอความคิดเห็น <ArrowRight size={16} className="ml-2" /></a>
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
              <a className="primary-button" href="#activities">สำรวจกิจกรรม <ArrowRight size={17} className="ml-2" /></a>
              <a className="secondary-button" href="#about">รู้จักสภานักเรียน</a>
            </div>
            <div className="mt-12 flex items-center gap-3 text-sm text-[var(--muted)]"><ShieldCheck size={18} className="text-[var(--magenta)]" /> พื้นที่สื่อสารเพื่อทุกคนในโรงเรียน</div>
          </div>
          <div className="relative mx-auto w-full max-w-[470px]">
            <div className="absolute -inset-5 rounded-[42px] bg-gradient-to-br from-[#f9d8ef] to-[#e7e3ff] blur-xl" />
            <div className="relative overflow-hidden rounded-[34px] border border-white/80 bg-white p-7 shadow-[0_30px_90px_rgba(61,24,83,.12)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-[.15em] text-[var(--magenta)]">OUR COMMUNITY</span>
                <span className="rounded-full bg-[#f7f2fa] px-3 py-1 text-xs text-[var(--muted)]">Y.P. Council</span>
              </div>
              <div className="mt-9 rounded-[26px] bg-gradient-to-br from-[var(--magenta)] to-[var(--navy-purple)] p-8 text-white">
                <div className="text-sm text-white/75">Together, we make</div>
                <div className="mt-2 text-4xl font-black tracking-tight">A Better<br />School.</div>
                <div className="mt-8 flex items-center justify-between">
                  <div className="text-xs text-white/75">Listen · Lead · Change</div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15"><ArrowRight /></div>
                </div>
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

      <section id="about" className="container py-24">
        <div className="mx-auto max-w-[680px] text-center">
          <span className="pill">WELCOME TO Y.P.</span>
          <h2 className="section-title mt-5 text-[var(--navy-deep)]">พื้นที่ของนักเรียน<br />เพื่อการเปลี่ยนแปลงที่ดีขึ้น</h2>
          <p className="mt-5 leading-8 text-[var(--muted)]">เว็บไซต์สภานักเรียนเป็นศูนย์กลางข้อมูลข่าวสาร การดำเนินงาน และช่องทางการมีส่วนร่วมของนักเรียนทุกระดับชั้น</p>
        </div>
      </section>

      <section id="activities" className="bg-[#fcf9fc] py-24">
        <div className="container">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div><span className="pill">EXPLORE</span><h2 className="section-title mt-4 text-[var(--navy-deep)]">ค้นพบสิ่งที่เราทำ</h2><p className="mt-3 text-[var(--muted)]">ทุกส่วนของสภานักเรียน เริ่มต้นจากการมีส่วนร่วมของทุกคน</p></div>
            <a href="#contact" className="hidden items-center gap-2 text-sm font-bold text-[var(--magenta)] sm:flex">ดูข้อมูลเพิ่มเติม <ChevronRight size={17} /></a>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map(({ icon: Icon, title, detail, href, tone }) => (
              <a key={title} href={href} className="soft-card group p-7">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone === "pink" ? "bg-[#fff0f8] text-[var(--magenta)]" : "bg-[#f1efff] text-[var(--navy-purple)]"}`}><Icon size={22} /></div>
                <h3 className="mt-6 text-lg font-extrabold text-[var(--navy-deep)]">{title}</h3>
                <p className="mt-2 min-h-[52px] text-sm leading-7 text-[var(--muted)]">{detail}</p>
                <div className="mt-5 flex items-center text-sm font-bold text-[var(--magenta)]">สำรวจเพิ่มเติม <ArrowRight size={16} className="ml-2 transition-transform group-hover:translate-x-1" /></div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section id="plans" className="container py-24">
        <div className="grid items-center gap-12 rounded-[32px] bg-[var(--navy-deep)] p-8 text-white md:grid-cols-[1fr_auto] md:p-14">
          <div><span className="text-xs font-bold tracking-[.2em] text-[#f6b9e6]">OUR COMMITMENT</span><h2 className="mt-4 text-3xl leading-tight font-black md:text-4xl">ตั้งใจรับฟัง<br />พร้อมลงมือทำ</h2><p className="mt-4 max-w-[570px] leading-8 text-white/70">ติดตามนโยบาย แผนงาน และผลงานของสภานักเรียนได้ในพื้นที่เดียว</p></div>
          <a href="#contact" className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 font-bold text-[var(--navy-deep)]">รู้จักการทำงาน <ArrowRight size={17} className="ml-2" /></a>
        </div>
      </section>

      <section id="calendar" className="container pb-24">
        <div className="soft-card flex flex-col gap-5 p-8 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff0f8] text-[var(--magenta)]"><CalendarDays size={26} /></div><div><h2 className="text-xl font-extrabold text-[var(--navy-deep)]">ไม่พลาดทุกกำหนดการ</h2><p className="mt-1 text-sm text-[var(--muted)]">ปฏิทินกิจกรรมและข่าวสารจากสภานักเรียน</p></div></div>
          <a className="secondary-button" href="#activities">ดูปฏิทินกิจกรรม <ArrowRight size={16} className="ml-2" /></a>
        </div>
      </section>

      <footer id="contact" className="border-t border-[#f0eaf2] bg-[#fcf9fc]">
        <div className="container flex flex-col gap-8 py-12 md:flex-row md:items-center md:justify-between">
          <div><div className="font-extrabold text-[var(--navy-deep)]">Y.P. Student Council</div><p className="mt-2 text-sm text-[var(--muted)]">โรงเรียนย่านตาขาวรัฐชนูปถัมภ์ · จังหวัดตรัง</p></div>
          <div className="flex flex-wrap gap-5 text-sm text-[var(--muted)]"><a href="#about">เกี่ยวกับเรา</a><a href="#activities">กิจกรรม</a><a href="#feedback">ความคิดเห็น</a></div>
          <div className="text-xs text-[var(--muted)]">© {new Date().getFullYear()} Y.P. Student Council</div>
        </div>
      </footer>
    </main>
  );
}