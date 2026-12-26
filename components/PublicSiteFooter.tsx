import Link from "next/link";

const logo = "/api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP";

export default function PublicSiteFooter() {
  return (
    <footer className="border-t border-[#f0eaf2] bg-[#fcf9fc] py-8">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-6 px-5 md:flex-row md:px-6">
        <Link href="/" aria-label="กลับหน้าหลัก SCYP STUDENT COUNCIL" className="flex items-center gap-4">
          <img src={logo} alt="ตราสภานักเรียน" className="h-12 w-12 object-contain" />
          <span className="flex flex-col gap-1">
            <strong className="font-semibold text-[#211c8a]">SCYP STUDENT COUNCIL</strong>
            <span className="text-sm text-[#716b7c]">สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
          </span>
        </Link>
        <nav aria-label="ลิงก์ท้ายเว็บไซต์" className="flex flex-wrap items-center justify-center gap-5 text-sm">
          <Link href="/contact" className="text-[#716b7c] hover:text-[#94007d]">ติดต่อสภาฯ</Link>
          <Link href="/faq" className="text-[#716b7c] hover:text-[#94007d]">คำถามที่พบบ่อย</Link>
          <Link href="/admin/dashboard" className="font-semibold text-[#211c8a] hover:underline">สำหรับผู้ดูแลระบบ</Link>
        </nav>
      </div>
    </footer>
  );
}
