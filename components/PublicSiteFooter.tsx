import Link from "next/link";

const logo = "/api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP";

export default function PublicSiteFooter() {
  return (
    <footer className="scyp-shared-footer">
      <div className="scyp-shared-footer-inner">
        <Link href="/" aria-label="กลับสู่หน้าแรก SCYP STUDENT COUNCIL" className="scyp-shared-footer-brand">
          <img src={logo} alt="ตราสภานักเรียน" />
          <span>
            <strong>SCYP STUDENT COUNCIL</strong>
            <span>สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
          </span>
        </Link>
        <nav aria-label="ลิงก์ท้ายเว็บไซต์">
          <Link href="/contact">ติดต่อสภาฯ</Link>
          <Link href="/faq">คำถามที่พบบ่อย</Link>
          <Link href="/admin/dashboard">สำหรับผู้ดูแลระบบ</Link>
        </nav>
      </div>
    </footer>
  );
}
