"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import PreviewLogin from "./PreviewLogin";
import { db } from "@/lib/firebase";
import { useActiveAcademicYear } from "@/lib/useActiveAcademicYear";

const FALLBACK_COUNCIL_LOGO = "/images/council-logo.png";

export default function PublicSiteHeader() {
  const pathname = usePathname() || "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoUrl, setLogoUrl] = useState(FALLBACK_COUNCIL_LOGO);
  const academicYear = useActiveAcademicYear();
  const yearLabel = (mobile: boolean) => (
    <span className={mobile ? "scyp-mobile-active-year" : "scyp-home-year-pill"}>
      {!mobile && "ปีการศึกษา "}{academicYear || "—"}
    </span>
  );
  const desktopActive = pathname === "/" ? "top" : pathname.startsWith("/activities") ? "activities" : pathname.startsWith("/policies") ? "policies" : pathname.startsWith("/online-voting") || pathname.startsWith("/voting") ? "voting" : "";
  const mobileActive = pathname === "/" ? "top" : pathname.startsWith("/activities") ? "activities" : pathname.startsWith("/feedback") ? "feedback" : "";

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, "settings", "global"),
      (snapshot) => {
        const storedLogo = snapshot.data()?.branding?.logoUrl;
        const trimmed = typeof storedLogo === "string" ? storedLogo.trim() : "";
        if (trimmed === "/api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP") {
          setLogoUrl(FALLBACK_COUNCIL_LOGO);
        } else if (trimmed && (/^https:\/\//i.test(trimmed) || trimmed.startsWith("/api/media/") || trimmed.startsWith("/images/"))) {
          setLogoUrl(trimmed);
        } else {
          setLogoUrl(FALLBACK_COUNCIL_LOGO);
        }
      },
      () => setLogoUrl(FALLBACK_COUNCIL_LOGO),
    );
  }, []);

  const handleLogoError = () => setLogoUrl(FALLBACK_COUNCIL_LOGO);

  const desktopLinks = [
    { href: "/", id: "top", label: "หน้าหลัก" },
    { href: "/activities", id: "activities", label: "กิจกรรม" },
    { href: "/policies", id: "policies", label: "นโยบายและแผนงาน" },
    { href: "/online-voting", id: "voting", label: "โหวตออนไลน์" },
  ];
  const mobileLinks = [
    { href: "/", id: "top", label: "หน้าหลัก" },
    { href: "/activities", id: "activities", label: "กิจกรรม" },
    { href: "/organization", id: "organization", label: "โครงสร้างสภาฯ" },
    { href: "/calendar", id: "calendar", label: "ปฏิทินกิจกรรม" },
    { href: "/past-activities", id: "past-activities", label: "กิจกรรมที่ผ่านมา" },
    { href: "/gallery", id: "gallery", label: "คลังภาพ" },
    { href: "/policies", id: "policies", label: "นโยบายและแผนงาน" },
    { href: "/achievements", id: "achievements", label: "ผลงานสภาฯ" },
    { href: "/feedback", id: "feedback", label: "เสนอความคิดเห็น" },
    { href: "/online-voting", id: "voting", label: "โหวตออนไลน์" },
    { href: "/faq", id: "faq", label: "คำถามที่พบบ่อย" },
    { href: "/contact", id: "contact", label: "ช่องทางติดต่อ" },
  ];

  return (
    <>
      {process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1" && <PreviewLogin />}
      <header className="scyp-home-header scyp-home-header-desktop">
        <div className="scyp-home-header-inner">
          <Link href="/" aria-label="กลับหน้าหลัก" className="scyp-home-brand">
            <img
              src={logoUrl}
              onError={handleLogoError}
              alt="ตราสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"
              className="scyp-home-logo-desktop"
            />
            <span className="scyp-home-brand-copy">
              <span className="scyp-home-brand-title">SCYP STUDENT COUNCIL</span>
              <span className="scyp-home-brand-subtitle">สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
            </span>
          </Link>

          <nav aria-label="เมนูหลัก" className="scyp-home-desktop-nav">
            {desktopLinks.map((item) => {
              const selected = item.id === desktopActive;
              return (
                <Link key={item.id} href={item.href} aria-current={selected ? "page" : undefined}
                  className={selected ? "scyp-home-nav-link is-active" : "scyp-home-nav-link"}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="scyp-home-header-actions">
            {yearLabel(false)}
            <Link href="/contact" className="scyp-home-contact">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="scyp-contact-icon">
                <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>ช่องทางติดต่อ</span>
            </Link>
          </div>
        </div>
      </header>

      <header className="scyp-home-header scyp-home-header-mobile">
        <div className="scyp-mobile-brand">
          <img
            src={logoUrl}
            onError={handleLogoError}
            alt="ตราสภานักเรียน"
            className="scyp-home-logo-mobile"
          />
          <span className="scyp-mobile-brand-copy">
            <span className="scyp-mobile-brand-title">SCYP STUDENT COUNCIL</span>
            <span className="scyp-mobile-brand-year">สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
          </span>
        </div>
        <div className="scyp-mobile-actions">
          <Link href="/contact" className="scyp-mobile-line">ช่องทางติดต่อ</Link>
          <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "ปิดเมนู" : "เปิดเมนู"} aria-expanded={menuOpen} className="scyp-mobile-menu-button">
            <span aria-hidden="true" style={{ display: "inline-flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: "4px", width: "22px", height: "22px" }}><span style={{ display: "block", width: "19px", height: "2px", borderRadius: "999px", background: "currentColor" }} /><span style={{ display: "block", width: "19px", height: "2px", borderRadius: "999px", background: "currentColor" }} /><span style={{ display: "block", width: "19px", height: "2px", borderRadius: "999px", background: "currentColor" }} /></span>
          </button>
        </div>
      </header>

      <nav id="mobile-menu" aria-label="เมนูมือถือ" className={`scyp-mobile-menu ${menuOpen ? "is-open" : ""}`}>
        <div className="scyp-mobile-year-row">
          <span>ปีการศึกษา</span>
          {yearLabel(true)}
        </div>
        <div className="scyp-mobile-menu-grid">
          {mobileLinks.map((item) => {
            const selected = item.id === mobileActive || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link key={item.id} href={item.href} aria-current={selected ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
                className={selected ? "scyp-mobile-menu-link is-active" : "scyp-mobile-menu-link"}>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
