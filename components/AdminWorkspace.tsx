"use client";

import { useMemo, useState } from "react";

type Section = "dashboard" | "news" | "projects" | "voting" | "organization" | "pages" | "feedback" | "archive";

const sections: { id: Section; label: string; short: string; description: string }[] = [
  { id: "dashboard", label: "ภาพรวมระบบ", short: "ภาพรวม", description: "ติดตามงานที่ต้องดำเนินการและสถานะของข้อมูลทั้งหมด" },
  { id: "news", label: "ข่าวสารและกิจกรรม", short: "ข่าวสาร", description: "สร้างข่าว กิจกรรม และกำหนดการเผยแพร่" },
  { id: "projects", label: "โครงการและความคืบหน้า", short: "โครงการ", description: "จัดการโครงการ ผู้รับผิดชอบ และบันทึกความคืบหน้า" },
  { id: "voting", label: "จัดการระบบโหวต", short: "โหวต", description: "สร้างหัวข้อ กำหนดตัวเลือก และควบคุมช่วงเวลาโหวต" },
  { id: "organization", label: "โครงสร้างและสมาชิก", short: "สมาชิก", description: "จัดการทำเนียบกรรมการแยกตามตำแหน่งและปีการศึกษา" },
  { id: "pages", label: "นโยบาย คลังภาพ ปฏิทิน FAQ", short: "เนื้อหา", description: "จัดการเนื้อหาเว็บไซต์แต่ละประเภทด้วยเครื่องมือเฉพาะ" },
  { id: "feedback", label: "ข้อเสนอแนะนักเรียน", short: "ข้อเสนอแนะ", description: "ตรวจสอบ รับเรื่อง มอบหมาย และติดตามการตอบกลับ" },
  { id: "archive", label: "ปีการศึกษาและสำรองข้อมูล", short: "คลังข้อมูล", description: "ตั้งค่าปีการศึกษา ดูข้อมูลย้อนหลัง และจัดการการสำรองข้อมูล" },
];

const demo = {
  news: [
    { title: "มหกรรมกีฬาสีสัมพันธ์ 2569 (ย่านตาขาวเกมส์)", type: "กิจกรรม", status: "เผยแพร่แล้ว", date: "18 ธ.ค. 2569" },
    { title: "Y.P. Eco School คัดแยกขยะแลกแต้มความดี", type: "ข่าวสาร", status: "ฉบับร่าง", date: "—" },
    { title: "Y.P. Music Fest & Folk Song", type: "กิจกรรม", status: "ตั้งเวลาเผยแพร่", date: "22 ธ.ค. 2569" },
  ],
  projects: [
    { title: "Y.P. Co-Learning Space มุมพักผ่อนและอ่านหนังสือ", progress: 65, status: "กำลังดำเนินการ", owner: "ฝ่ายบริหารทั่วไป" },
    { title: "ปรับปรุงห้องน้ำนักเรียน", progress: 100, status: "เสร็จสิ้น", owner: "ฝ่ายบริหารกิจการนักเรียน" },
    { title: "เพิ่มจุดเติมน้ำดื่มเย็นอาคาร 3", progress: 20, status: "กำลังดำเนินการ", owner: "ฝ่ายบริหารทั่วไป" },
  ],
  polls: [
    { title: "โหวตธีมงานกีฬาสีสัมพันธ์ ประจำปีการศึกษา 2569", status: "กำลังเปิดรับโหวต", period: "10–20 ธ.ค. 2569" },
    { title: "เลือกกิจกรรมวันสัปดาห์วิทยาศาสตร์", status: "ปิดแล้ว", period: "1–5 ส.ค. 2569" },
  ],
  feedback: [
    { title: "ขอเพิ่มจุดเติมน้ำดื่มเย็นบริเวณหน้าอาคาร 3", category: "เสนอไอเดีย", status: "ใหม่", date: "9 ธ.ค. 2569" },
    { title: "เสนอจัดเวที Open Mic ช่วงพักเที่ยงทุกวันศุกร์", category: "เสนอไอเดีย", status: "รับเรื่องแล้ว", date: "8 ธ.ค. 2569" },
  ],
};

const pageTabs = ["คลังภาพ Google Drive", "ปฏิทินกิจกรรม", "นโยบาย", "ผลงานเด่น", "คำถามที่พบบ่อย"];

function Button({ children, onClick, kind = "primary" }: { children: React.ReactNode; onClick?: () => void; kind?: "primary" | "secondary" | "quiet" | "danger" }) {
  const styles = {
    primary: "bg-[#94007D] text-white hover:bg-[#7b0068]",
    secondary: "border border-[#e7dce8] bg-white text-[#211C8A] hover:bg-[#FFECF5]",
    quiet: "text-[#6c6070] hover:bg-[#faf5fa]",
    danger: "bg-red-50 text-red-700 hover:bg-red-100",
  };
  return <button type="button" onClick={onClick} className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition ${styles[kind]}`}>{children}</button>;
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-[#eee6ef] bg-white p-5 shadow-[0_2px_12px_rgba(40,20,50,.025)] ${className}`}>{children}</section>;
}

function Status({ children }: { children: string }) {
  const color = children.includes("เผยแพร่") || children.includes("เสร็จ") || children.includes("ปิดแล้ว") ? "bg-emerald-50 text-emerald-700" : children.includes("ใหม่") || children.includes("ร่าง") ? "bg-amber-50 text-amber-700" : "bg-[#f7eafa] text-[#7d247a]";
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${color}`}>{children}</span>;
}

function Field({ label, placeholder, type = "text", required = false }: { label: string; placeholder?: string; type?: string; required?: boolean }) {
  return <label className="grid gap-1.5 text-sm font-medium text-[#34283a]">{label}{required && <span className="text-[#94007D]">*</span>}<input type={type} placeholder={placeholder} required={required} className="min-h-11 w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 font-normal outline-none transition placeholder:text-[#a69ba8] focus:border-[#94007D] focus:ring-2 focus:ring-[#94007D]/10" /></label>;
}

function TextArea({ label, placeholder }: { label: string; placeholder?: string }) {
  return <label className="grid gap-1.5 text-sm font-medium text-[#34283a]">{label}<textarea rows={4} placeholder={placeholder} className="w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 py-3 font-normal outline-none placeholder:text-[#a69ba8] focus:border-[#94007D] focus:ring-2 focus:ring-[#94007D]/10" /></label>;
}

function SelectField({ label, options }: { label: string; options: string[] }) {
  return <label className="grid gap-1.5 text-sm font-medium text-[#34283a]">{label}<select className="min-h-11 rounded-xl border border-[#e7dce8] bg-white px-3.5 font-normal outline-none focus:border-[#94007D]">{options.map((x) => <option key={x}>{x}</option>)}</select></label>;
}

export default function AdminWorkspace({ section }: { section: Section }) {
  const [active, setActive] = useState<Section>(section);
  const [showEditor, setShowEditor] = useState(false);
  const [editorKind, setEditorKind] = useState("create");
  const [pageTab, setPageTab] = useState(pageTabs[0]);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ทั้งหมด");
  const [selectedFeedback, setSelectedFeedback] = useState(0);
  const [showPreview, setShowPreview] = useState(false);

  const current = sections.find((x) => x.id === active) ?? sections[0];
  const openEditor = (kind = "create") => { setEditorKind(kind); setShowEditor(true); setNotice(""); };
  const savePreview = () => { setShowEditor(false); setNotice("บันทึกการเปลี่ยนแปลงในหน้าตัวอย่างแล้ว — ยังไม่ได้เชื่อมต่อฐานข้อมูล"); };
  const filteredNews = useMemo(() => demo.news.filter((x) => (filter === "ทั้งหมด" || x.status === filter) && x.title.toLowerCase().includes(query.toLowerCase())), [filter, query]);
  const filteredFeedback = demo.feedback.filter((x) => (filter === "ทั้งหมด" || x.status === filter) && x.title.toLowerCase().includes(query.toLowerCase()));

  return <div className="min-h-screen bg-[#faf8fb] text-[#241b2b]">
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[#eee6ef] bg-white/95 px-4 backdrop-blur md:px-7">
      <div className="flex items-center gap-3">
        <div className="grid size-10 place-items-center rounded-xl bg-[#FFECF5] text-lg font-black text-[#94007D]">Y.P.</div>
        <div><div className="text-sm font-bold text-[#211C8A]">Y.P. Student Council</div><div className="text-xs text-[#827785]">ระบบจัดการหลังบ้าน</div></div>
      </div>
      <div className="flex items-center gap-2 sm:gap-4">
        <span className="hidden rounded-full bg-[#FFECF5] px-3 py-2 text-xs font-semibold text-[#7d247a] sm:inline-flex">ปีการศึกษา 2569</span>
        <div className="text-right"><div className="text-sm font-semibold">ผู้ดูแลระบบ</div><div className="text-xs text-[#827785]">โหมดตัวอย่าง</div></div>
      </div>
    </header>

    <div className="mx-auto flex max-w-[1600px]">
      <aside className="sticky top-[68px] hidden h-[calc(100dvh-68px)] w-[250px] shrink-0 flex-col border-r border-[#eee6ef] bg-white p-4 lg:flex">
        <p className="px-3 pb-3 pt-2 text-[11px] font-bold tracking-wider text-[#988c9b]">เมนูจัดการ</p>
        <nav className="grid gap-1">
          {sections.map((item, i) => <button key={item.id} onClick={() => { setActive(item.id); setNotice(""); }} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active === item.id ? "bg-[#FFECF5] font-bold text-[#94007D]" : "text-[#655a6b] hover:bg-[#faf6fb]"}`}><span className="grid size-7 place-items-center rounded-lg bg-[#f6f0f7] text-xs font-bold">{String(i + 1).padStart(2, "0")}</span>{item.label}</button>)}
        </nav>
        <div className="mt-auto rounded-xl bg-[#faf6fb] p-3 text-xs leading-5 text-[#817584]">ต้นแบบการใช้งาน<br/><strong className="text-[#94007D]">ยังไม่เชื่อมต่อฐานข้อมูล</strong><br/>การเปลี่ยนแปลงจะไม่ถูกบันทึกถาวร</div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:px-9">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div><div className="mb-2 text-xs font-semibold text-[#94007D]">Y.P. ADMIN / {current.short.toUpperCase()}</div><h1 className="text-2xl font-bold tracking-tight text-[#211C8A] md:text-3xl">{current.label}</h1><p className="mt-2 text-sm text-[#817584]">{current.description}</p></div>
          {active !== "dashboard" && active !== "archive" && <Button onClick={() => openEditor()}>{active === "news" ? "+ สร้างข่าวหรือกิจกรรม" : active === "projects" ? "+ เพิ่มโครงการ" : active === "voting" ? "+ สร้างหัวข้อโหวต" : active === "organization" ? "+ เพิ่มสมาชิก" : active === "pages" ? "+ เพิ่มเนื้อหา" : "+ จัดการข้อเสนอแนะ"}</Button>}
        </div>

        <div className="mb-5 rounded-xl border border-[#ead7e9] bg-[#fff7fc] px-4 py-3 text-sm text-[#71316f]"><strong>โหมดตัวอย่าง:</strong> ข้อมูลที่เห็นเป็นข้อมูลประกอบหน้าต้นแบบ ไม่ใช่ข้อมูลจริง และยังไม่มีการบันทึกลงฐานข้อมูล</div>
        {notice && <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

        {active === "dashboard" && <div className="grid gap-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{ n: "ข่าวสาร", v: "—", s: "รายการเผยแพร่" }, { n: "โครงการ", v: "—", s: "กำลังดำเนินการ" }, { n: "ระบบโหวต", v: "—", s: "หัวข้อที่เปิดอยู่" }, { n: "ข้อเสนอแนะ", v: "—", s: "เรื่องที่รอตรวจสอบ" }].map(x => <Panel key={x.n}><div className="text-sm text-[#817584]">{x.n}</div><div className="mt-2 text-3xl font-bold text-[#211C8A]">{x.v}</div><div className="mt-1 text-xs text-[#9a8e9e]">{x.s} · ยังไม่มีข้อมูลจริง</div></Panel>)}</div>
          <Panel><div className="mb-4 flex items-center justify-between"><div><h2 className="font-bold text-[#211C8A]">งานที่ควรตรวจสอบ</h2><p className="mt-1 text-xs text-[#817584]">ทางลัดไปยังรายการที่ต้องจัดการในแต่ละหมวด</p></div></div><div className="grid gap-3 md:grid-cols-2">{[{ t: "ตรวจสอบข้อเสนอแนะใหม่", d: "เปิดกล่องข้อเสนอแนะและพิจารณารับเรื่อง", s: "feedback" as Section },{t:"ตรวจทานข่าวก่อนเผยแพร่",d:"ตรวจสอบเนื้อหา รูปภาพ และกำหนดการ",s:"news" as Section},{t:"อัปเดตความคืบหน้าโครงการ",d:"บันทึกความคืบหน้าพร้อมหลักฐาน",s:"projects" as Section},{t:"ตรวจสอบช่วงเวลาโหวต",d:"ดูสถานะและช่วงเวลาของหัวข้อโหวต",s:"voting" as Section}].map(x=><button key={x.t} onClick={()=>setActive(x.s)} className="rounded-xl border border-[#eee6ef] p-4 text-left hover:border-[#d9b5d6] hover:bg-[#fffafe]"><div className="font-semibold">{x.t}</div><div className="mt-1 text-xs text-[#817584]">{x.d}</div><div className="mt-3 text-xs font-bold text-[#94007D]">ไปยังหมวดนี้ →</div></button>)}</div></Panel>
          <Panel><h2 className="font-bold text-[#211C8A]">เริ่มต้นใช้งาน</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#817584]">เลือกหมวดจากแถบเมนูด้านซ้าย แต่ละหมวดมีเครื่องมือเฉพาะตามชนิดข้อมูล เช่น ตัวแก้ไขข่าว ตัวติดตามโครงการ และตัวสร้างโพล ไม่ใช้แบบฟอร์มกลางร่วมกัน</p></Panel>
        </div>}

        {active === "news" && <div className="grid gap-4"><Panel><div className="grid gap-3 md:grid-cols-[1fr_220px]"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ค้นหาชื่อข่าวหรือกิจกรรม..." className="min-h-11 rounded-xl border border-[#e7dce8] px-3.5 text-sm outline-none focus:border-[#94007D]"/><select value={filter} onChange={e=>setFilter(e.target.value)} className="min-h-11 rounded-xl border border-[#e7dce8] px-3 text-sm"><option>ทั้งหมด</option><option>ฉบับร่าง</option><option>เผยแพร่แล้ว</option><option>ตั้งเวลาเผยแพร่</option></select></div></Panel><Panel><h2 className="mb-4 font-bold">รายการข่าวสารและกิจกรรม</h2><div className="grid gap-3">{filteredNews.map((x,i)=><div key={x.title} className="flex flex-col justify-between gap-3 rounded-xl border border-[#f0eaf2] p-4 sm:flex-row sm:items-center"><div><div className="mb-2 flex flex-wrap items-center gap-2"><Status>{x.status}</Status><span className="text-xs text-[#817584]">{x.type} · {x.date}</span></div><div className="font-semibold">{x.title}</div></div><div className="flex gap-2"><Button kind="secondary" onClick={()=>openEditor("edit")}>แก้ไข</Button><Button kind="quiet" onClick={()=>setShowPreview(true)}>ดูตัวอย่าง</Button></div></div>)}</div></Panel></div>}

        {active === "projects" && <div className="grid gap-4"><Panel><div className="flex flex-wrap gap-2">{["ทั้งหมด","เร็ว ๆ นี้","กำลังดำเนินการ","เสร็จสิ้น"].map(x=><button key={x} onClick={()=>setFilter(x)} className={`rounded-full px-4 py-2 text-xs font-semibold ${filter===x?"bg-[#94007D] text-white":"bg-[#f6f0f7] text-[#6c6070]"}`}>{x}</button>)}</div></Panel><div className="grid gap-4 xl:grid-cols-2">{demo.projects.filter(x=>filter==="ทั้งหมด"||x.status===filter).map(x=><Panel key={x.title}><div className="flex items-start justify-between gap-3"><div><Status>{x.status}</Status><h2 className="mt-3 font-bold">{x.title}</h2><p className="mt-1 text-xs text-[#817584]">ผู้รับผิดชอบ: {x.owner}</p></div><Button kind="secondary" onClick={()=>openEditor("progress")}>อัปเดต</Button></div><div className="mt-5 flex items-center justify-between text-sm"><span>ความคืบหน้า</span><strong className="text-[#211C8A]">{x.progress}%</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[#f1eaf2]"><div className="h-full rounded-full bg-[#94007D]" style={{width:x.progress+"%"}}/></div><div className="mt-4 flex justify-end"><Button kind="quiet" onClick={()=>openEditor("edit")}>แก้ไขรายละเอียด</Button></div></Panel>)}</div></div>}

        {active === "voting" && <div className="grid gap-5"><Panel><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-xs font-semibold text-[#94007D]">หัวข้อที่กำลังดำเนินการ</div><h2 className="mt-2 text-lg font-bold text-[#211C8A]">{demo.polls[0].title}</h2><p className="mt-1 text-sm text-[#817584]">ช่วงเวลา: {demo.polls[0].period}</p></div><Status>{demo.polls[0].status}</Status></div><div className="mt-5 flex flex-wrap gap-2"><Button kind="secondary" onClick={()=>openEditor("options")}>จัดการตัวเลือก</Button><Button kind="danger" onClick={()=>setNotice("การปิดโพลเป็นการกระทำสำคัญ ต้องเชื่อมระบบยืนยันและ backend ก่อนใช้งานจริง")}>ปิดหีบโหวต</Button></div></Panel><Panel><h2 className="font-bold">ประวัติการโหวต</h2><div className="mt-3 divide-y divide-[#f0eaf2]">{demo.polls.map(p=><div key={p.title} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="font-semibold">{p.title}</div><div className="mt-1 text-xs text-[#817584]">{p.period}</div></div><Status>{p.status}</Status></div>)}</div></Panel></div>}

        {active === "organization" && <div className="grid gap-4"><Panel><div className="grid gap-3 sm:grid-cols-[1fr_220px] sm:items-end"><div><h2 className="font-bold">ทำเนียบคณะกรรมการ</h2><p className="mt-1 text-xs text-[#817584]">จัดการรายชื่อแยกตามปีการศึกษาและตำแหน่ง</p></div><SelectField label="ปีการศึกษา" options={["2569","2568","2567","2566"]}/></div></Panel><div className="grid gap-4 md:grid-cols-2"><Panel><div className="text-xs font-semibold text-[#94007D]">ตำแหน่งผู้บริหาร</div><h3 className="mt-2 font-bold">ประธานและคณะรองประธาน</h3><p className="mt-2 text-sm text-[#817584]">จัดการประธาน เลขานุการ และรองประธานตามโครงสร้างที่กำหนด</p><Button kind="secondary" onClick={()=>openEditor("member")}>จัดการตำแหน่งผู้บริหาร</Button></Panel><Panel><div className="text-xs font-semibold text-[#94007D]">ฝ่ายและสายงาน</div><h3 className="mt-2 font-bold">หัวหน้างานและผู้ช่วยงาน 13 ตำแหน่ง</h3><p className="mt-2 text-sm text-[#817584]">จัดการตำแหน่งตาม 4 ฝ่าย รวมถึงคณะที่ปรึกษา</p><Button kind="secondary" onClick={()=>openEditor("member")}>จัดการรายชื่อแต่ละฝ่าย</Button></Panel></div><Panel><div className="flex items-center justify-between gap-3"><h2 className="font-bold">รายการสมาชิก</h2><span className="text-xs text-[#817584]">แสดงเฉพาะข้อมูลที่เพิ่มในระบบ</span></div><div className="mt-4 rounded-xl bg-[#faf6fb] p-6 text-center text-sm text-[#817584]">ยังไม่มีข้อมูลสมาชิกที่เชื่อมต่อฐานข้อมูล<br/>เริ่มเพิ่มสมาชิกผ่านปุ่ม “เพิ่มสมาชิก”</div></Panel></div>}

        {active === "pages" && <div className="grid gap-4"><Panel><div className="flex flex-wrap gap-2">{pageTabs.map(t=><button key={t} onClick={()=>setPageTab(t)} className={`rounded-full px-4 py-2 text-xs font-semibold ${pageTab===t?"bg-[#94007D] text-white":"bg-[#f6f0f7] text-[#6c6070]"}`}>{t}</button>)}</div></Panel><Panel><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold text-[#211C8A]">{pageTab}</h2><p className="mt-1 text-sm text-[#817584]">{pageTab==="คลังภาพ Google Drive"?"จัดการภาพปก ชื่ออัลบั้ม วันที่ และลิงก์ Google Drive":pageTab==="ปฏิทินกิจกรรม"?"เพิ่มกำหนดการ ระบุวัน เวลา สถานที่ และรายละเอียด":pageTab==="นโยบาย"?"จัดการนโยบาย เป้าหมาย ฝ่ายรับผิดชอบ และสถานะ":pageTab==="ผลงานเด่น"?"บันทึกผลลัพธ์ ตัวชี้วัด และหลักฐานความสำเร็จ":"จัดการคำถาม คำตอบ หมวดหมู่ และลำดับการแสดงผล"}</p></div><Button onClick={()=>openEditor(pageTab)}>+ เพิ่ม{pageTab==="คลังภาพ Google Drive"?"อัลบั้ม":pageTab==="ปฏิทินกิจกรรม"?"กำหนดการ":pageTab==="นโยบาย"?"นโยบาย":pageTab==="ผลงานเด่น"?"ผลงาน":"คำถาม"}</Button></div><div className="mt-5 rounded-xl border border-dashed border-[#dfd0e1] bg-[#fdfafd] p-8 text-center"><div className="font-semibold text-[#55465b]">ยังไม่มีรายการที่เชื่อมต่อฐานข้อมูล</div><p className="mt-1 text-sm text-[#8c7f90]">รายการที่สร้างในโหมดตัวอย่างจะไม่ถูกเผยแพร่บนเว็บไซต์จริง</p></div></Panel></div>}

        {active === "feedback" && <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.85fr)]"><Panel><div className="grid gap-3"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ค้นหาข้อเสนอแนะ..." className="min-h-11 rounded-xl border border-[#e7dce8] px-3.5 text-sm"/><select value={filter} onChange={e=>setFilter(e.target.value)} className="min-h-11 rounded-xl border border-[#e7dce8] px-3 text-sm"><option>ทั้งหมด</option><option>ใหม่</option><option>รับเรื่องแล้ว</option></select></div><div className="mt-4 grid gap-2">{filteredFeedback.map((f,i)=><button key={f.title} onClick={()=>setSelectedFeedback(i)} className={`rounded-xl border p-4 text-left ${selectedFeedback===i?"border-[#c78bc2] bg-[#fff8fd]":"border-[#eee6ef]"}`}><div className="mb-2 flex items-center justify-between gap-2"><Status>{f.status}</Status><span className="text-xs text-[#817584]">{f.date}</span></div><div className="text-sm font-semibold">{f.title}</div><div className="mt-1 text-xs text-[#817584]">{f.category}</div></button>)}</div></Panel><Panel><div className="text-xs font-semibold text-[#94007D]">รายละเอียดข้อเสนอแนะ</div><h2 className="mt-2 font-bold">{filteredFeedback[selectedFeedback]?.title ?? "เลือกเรื่องที่ต้องการตรวจสอบ"}</h2><p className="mt-3 text-sm leading-6 text-[#817584]">พื้นที่นี้ใช้ตรวจสอบข้อความฉบับเต็ม มอบหมายฝ่ายผู้รับผิดชอบ บันทึกการดำเนินงาน และตอบกลับผู้ส่ง เมื่อเชื่อมต่อระบบจริง</p><div className="mt-5 grid gap-3"><SelectField label="สถานะการดำเนินงาน" options={["ใหม่","รับเรื่องแล้ว","กำลังดำเนินการ","ตอบกลับแล้ว","ปิดเรื่อง"]}/><SelectField label="มอบหมายฝ่าย" options={["ยังไม่มอบหมาย","ฝ่ายบริหารวิชาการ","ฝ่ายบริหารกิจการนักเรียน","ฝ่ายบริหารงบประมาณ","ฝ่ายบริหารทั่วไป"]}/><TextArea label="ข้อความตอบกลับ" placeholder="เขียนข้อความตอบกลับหลังตรวจสอบข้อมูลแล้ว..."/><div className="flex flex-wrap gap-2"><Button onClick={()=>setNotice("บันทึกสถานะในหน้าตัวอย่างแล้ว — ยังไม่ส่งข้อความจริง")}>บันทึกการดำเนินงาน</Button><Button kind="secondary" onClick={()=>setNotice("การแปลงข้อเสนอแนะเป็นโครงการจะสร้างฉบับร่างเมื่อเชื่อม backend")}>รับเรื่องเป็นโครงการ</Button></div></div></Panel></div>}

        {active === "archive" && <div className="grid gap-4"><Panel><h2 className="font-bold text-[#211C8A]">ปีการศึกษาที่เปิดใช้งานบนเว็บไซต์</h2><div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#faf6fb] p-4"><div><div className="text-xs text-[#817584]">ปีการศึกษาปัจจุบัน</div><div className="mt-1 text-2xl font-bold">2569</div></div><Button kind="secondary" onClick={()=>setNotice("การเปลี่ยนปีการศึกษาต้องตรวจสอบข้อมูลและยืนยันผ่าน backend ก่อนใช้งานจริง")}>เปลี่ยนปีการศึกษา</Button></div></Panel><div className="grid gap-4 md:grid-cols-2"><Panel><h2 className="font-bold">คลังข้อมูลย้อนหลัง</h2><p className="mt-2 text-sm text-[#817584]">เรียกดูข้อมูลของปีการศึกษาก่อนหน้าในโหมดอ่านอย่างเดียว</p><div className="mt-4"><SelectField label="เลือกปีการศึกษา" options={["2568","2567","2566","2565"]}/></div><Button kind="secondary" onClick={()=>setNotice("ยังไม่มีคลังข้อมูลย้อนหลังที่เชื่อมต่อฐานข้อมูล")}>ดูข้อมูลย้อนหลัง</Button></Panel><Panel><h2 className="font-bold">สำรองและกู้คืนข้อมูล</h2><p className="mt-2 text-sm text-[#817584]">การสำรองข้อมูลจะเปิดใช้งานเมื่อเชื่อมต่อฐานข้อมูลและระบบจัดเก็บไฟล์แล้ว</p><div className="mt-4 rounded-xl bg-[#faf6fb] p-3 text-xs text-[#817584]">สถานะ: ยังไม่เชื่อมต่อระบบสำรองข้อมูล</div><Button kind="secondary" onClick={()=>setNotice("ยังไม่สามารถสำรองข้อมูลจริงได้ เนื่องจากยังไม่มี backend")}>ตรวจสอบระบบสำรองข้อมูล</Button></Panel></div><Panel><h2 className="font-bold">บัญชีผู้ดูแลระบบ</h2><p className="mt-2 text-sm text-[#817584]">สิทธิ์จะตรวจสอบจากรายชื่อกรรมการสภานักเรียนที่ได้รับอนุมัติ ไม่ใช้เพียงโดเมนอีเมลโรงเรียน</p><div className="mt-3 rounded-xl border border-dashed border-[#dfd0e1] p-5 text-center text-sm text-[#817584]">ยังไม่มีบัญชีผู้ดูแลที่เชื่อมต่อ Firebase Authentication</div></Panel></div>}
      </main>
    </div>

    <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#eee6ef] bg-white/95 px-2 py-2 backdrop-blur lg:hidden">{sections.slice(0,4).map(s=><button key={s.id} onClick={()=>setActive(s.id)} className={`rounded-lg px-1 py-2 text-[11px] font-semibold ${active===s.id?"bg-[#FFECF5] text-[#94007D]":"text-[#766a7a]"}`}>{s.short}</button>)}<button onClick={()=>setActive("organization")} className="rounded-lg px-1 py-2 text-[11px] font-semibold text-[#766a7a]">สมาชิก</button><button onClick={()=>setActive("pages")} className="rounded-lg px-1 py-2 text-[11px] font-semibold text-[#766a7a]">เนื้อหา</button><button onClick={()=>setActive("feedback")} className="rounded-lg px-1 py-2 text-[11px] font-semibold text-[#766a7a]">กล่องข้อความ</button><button onClick={()=>setActive("archive")} className="rounded-lg px-1 py-2 text-[11px] font-semibold text-[#766a7a]">ตั้งค่า</button></nav>

    {showEditor && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1c1022]/45 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true"><div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7"><div className="mb-5 flex items-start justify-between gap-3"><div><div className="text-xs font-semibold text-[#94007D]">Y.P. ADMIN / {current.short.toUpperCase()}</div><h2 className="mt-1 text-xl font-bold text-[#211C8A]">{editorKind==="edit"?"แก้ไขข้อมูล":editorKind==="progress"?"บันทึกความคืบหน้า":editorKind==="options"?"จัดการตัวเลือกโหวต":editorKind==="member"?"จัดการข้อมูลสมาชิก":typeof editorKind==="string"&&pageTabs.includes(editorKind)?"เพิ่ม"+editorKind:"สร้าง"+(active==="news"?"ข่าวสารหรือกิจกรรม":active==="projects"?"โครงการ":active==="voting"?"หัวข้อโหวต":active==="organization"?"สมาชิก":active==="feedback"?"บันทึกการตอบกลับ":"ข้อมูล")}</h2></div><button onClick={()=>setShowEditor(false)} className="grid size-9 place-items-center rounded-full bg-[#f6f0f7] text-lg">×</button></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {active==="news" && <><Field label="หัวข้อข่าว / กิจกรรม" placeholder="ระบุชื่อข่าวหรือกิจกรรม" required/><SelectField label="ประเภท" options={["ข่าวสาร","กิจกรรม","ประกาศ"]}/><Field label="วันที่จัดกิจกรรม" type="date"/><Field label="วันเผยแพร่" type="datetime-local"/><Field label="ลิงก์ที่เกี่ยวข้อง" placeholder="https://..."/><Field label="ลิงก์ภาพปก" placeholder="URL ภาพปก"/></>}
        {active==="projects" && <><Field label="ชื่อโครงการ" placeholder="ชื่อโครงการ" required/><SelectField label="ฝ่ายรับผิดชอบ" options={["ฝ่ายบริหารวิชาการ","ฝ่ายบริหารกิจการนักเรียน","ฝ่ายบริหารงบประมาณ","ฝ่ายบริหารทั่วไป"]}/><Field label="ผู้รับผิดชอบ" placeholder="ชื่อผู้รับผิดชอบ"/><Field label="วันเริ่มต้น" type="date"/><Field label="กำหนดเสร็จ" type="date"/><Field label="ความคืบหน้า (%)" type="number"/></>}
        {active==="voting" && <><Field label="คำถาม / หัวข้อโหวต" placeholder="ระบุหัวข้อโหวต" required/><Field label="วันเวลาเริ่มต้น" type="datetime-local"/><Field label="วันเวลาสิ้นสุด" type="datetime-local"/><Field label="ปีการศึกษา" placeholder="2569"/><Field label="ตัวเลือกที่ 1" placeholder="ชื่อตัวเลือก"/><Field label="ตัวเลือกที่ 2" placeholder="ชื่อตัวเลือก"/></>}
        {active==="organization" && <><Field label="ชื่อ-นามสกุล" placeholder="ชื่อกรรมการ" required/><Field label="ชั้นเรียน" placeholder="เช่น ม.5/1"/><SelectField label="ตำแหน่ง" options={["ประธานสภานักเรียน","รองประธานฝ่ายบริหารวิชาการ","เลขานุการ","หัวหน้างาน","ผู้ช่วยงาน","คณะที่ปรึกษา"]}/><SelectField label="ปีการศึกษา" options={["2569","2568","2567"]}/><Field label="ลิงก์รูปถ่าย" placeholder="URL รูปภาพ"/><Field label="ลำดับแสดงผล" type="number"/></>}
        {active==="pages" && pageTab==="คลังภาพ Google Drive" && <><Field label="ชื่ออัลบั้ม" placeholder="ชื่อกิจกรรม" required/><Field label="วันที่จัดกิจกรรม" type="date"/><Field label="ลิงก์ Google Drive" placeholder="https://drive.google.com/..."/><Field label="ลิงก์ภาพปก" placeholder="URL ภาพปก"/></>}
        {active==="pages" && pageTab==="ปฏิทินกิจกรรม" && <><Field label="ชื่อกำหนดการ" placeholder="ชื่อกิจกรรม" required/><Field label="วันเริ่มต้น" type="date"/><Field label="เวลาเริ่มต้น" type="time"/><Field label="วันสิ้นสุด" type="date"/><Field label="สถานที่" placeholder="สถานที่จัดกิจกรรม"/><Field label="ลิงก์ที่เกี่ยวข้อง" placeholder="URL (ถ้ามี)"/></>}
        {active==="pages" && pageTab==="นโยบาย" && <><Field label="ชื่อนโยบาย" placeholder="ชื่อนโยบาย" required/><SelectField label="ปีการศึกษา" options={["2569","2568","2567"]}/><SelectField label="ฝ่ายรับผิดชอบ" options={["ฝ่ายบริหารวิชาการ","ฝ่ายบริหารกิจการนักเรียน","ฝ่ายบริหารงบประมาณ","ฝ่ายบริหารทั่วไป"]}/><SelectField label="สถานะ" options={["วางแผน","กำลังดำเนินการ","ดำเนินการแล้ว"]}/></>}
        {active==="pages" && pageTab==="ผลงานเด่น" && <><Field label="ชื่อผลงาน" placeholder="ชื่อผลงานที่สำเร็จ" required/><Field label="ปีการศึกษา" placeholder="2569"/><Field label="ตัวชี้วัดความสำเร็จ" placeholder="ผลลัพธ์ที่วัดได้"/><Field label="ลิงก์ภาพหลักฐาน" placeholder="URL ภาพ"/></>}
        {active==="pages" && pageTab==="คำถามที่พบบ่อย" && <><Field label="คำถาม" placeholder="พิมพ์คำถาม" required/><SelectField label="หมวดหมู่" options={["การโหวตออนไลน์","ข้อเสนอแนะ","การติดต่อสภาฯ","ทั่วไป"]}/><Field label="ลำดับแสดงผล" type="number"/></>}
        {active==="feedback" && <><SelectField label="สถานะ" options={["รับเรื่องแล้ว","กำลังดำเนินการ","ตอบกลับแล้ว","ปิดเรื่อง"]}/><SelectField label="ฝ่ายที่รับผิดชอบ" options={["ฝ่ายบริหารวิชาการ","ฝ่ายบริหารกิจการนักเรียน","ฝ่ายบริหารงบประมาณ","ฝ่ายบริหารทั่วไป"]}/></>}
      </div>
      {active==="news" && <div className="mt-4"><TextArea label="รายละเอียดข่าว / กิจกรรม" placeholder="เขียนเนื้อหาโดยแบ่งย่อหน้าให้อ่านง่าย..."/></div>}
      {active==="projects" && <div className="mt-4"><TextArea label={editorKind==="progress"?"บันทึกความคืบหน้าครั้งนี้":"วัตถุประสงค์และรายละเอียดโครงการ"} placeholder="รายละเอียดที่ต้องการบันทึก..."/></div>}
      {active==="voting" && <div className="mt-4"><TextArea label="คำอธิบายและเงื่อนไขการโหวต" placeholder="ระบุรายละเอียดให้ผู้มีสิทธิ์เข้าใจตรงกัน..."/></div>}
      {active==="pages" && (pageTab==="นโยบาย"||pageTab==="ผลงานเด่น"||pageTab==="คำถามที่พบบ่อย") && <div className="mt-4"><TextArea label={pageTab==="คำถามที่พบบ่อย"?"คำตอบ":"รายละเอียด"} placeholder="กรอกรายละเอียด..."/></div>}
      {active==="organization" && <div className="mt-4"><TextArea label="หมายเหตุเพิ่มเติม" placeholder="ข้อมูลเพิ่มเติม (ถ้ามี)"/></div>}
      {active==="feedback" && <div className="mt-4"><TextArea label="ข้อความตอบกลับ / บันทึกภายใน" placeholder="ระบุข้อความที่ต้องการบันทึก..."/></div>}
      <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-[#eee6ef] pt-4"><Button kind="secondary" onClick={()=>setShowEditor(false)}>ยกเลิก</Button><Button onClick={savePreview}>บันทึกในโหมดตัวอย่าง</Button></div>
    </div></div>}

    {showPreview && <div className="fixed inset-0 z-50 grid place-items-center bg-[#1c1022]/45 p-4"><div className="w-full max-w-lg rounded-2xl bg-white p-6"><h2 className="text-lg font-bold text-[#211C8A]">ตัวอย่างการแสดงผล</h2><p className="mt-2 text-sm text-[#817584]">หน้าตัวอย่างนี้ยังไม่เชื่อมกับเนื้อหาจริงบนเว็บไซต์สาธารณะ</p><div className="mt-5 flex justify-end"><Button onClick={()=>setShowPreview(false)}>ปิด</Button></div></div></div>}
  </div>;
}
