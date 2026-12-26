"use client";

import { useEffect, useRef } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { collection, doc, getDoc, doc as firestoreDoc, onSnapshot, or, query, where } from "firebase/firestore";
import { auth, db, firebaseApp, firebaseFunctions, googleProvider } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";

const ACADEMIC_YEAR_PATTERN = /^25\d{2}$/;

const routeByAnchor: Record<string, string> = {
  top: "/", categories: "/#categories", activities: "/activities", all: "/#categories", announcements: "/announcements", news: "/announcements", projects: "/projects", "project-tracking": "/projects",
  voting: "/online-voting", organization: "/organization", contact: "/contact",
  calendar: "/calendar", "past-activities": "/past-activities", gallery: "/gallery",
  policies: "/policies", achievements: "/achievements", faq: "/faq",
  feedback: "/feedback", admin: "/admin/dashboard"
};

type Branding = {
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
};

const defaultBranding = {
  primaryColor: "#94007D",
  secondaryColor: "#211C8A",
  backgroundColor: "#FFECF5",
  textColor: "#241B2B",
  accentColor: "#FFFFFF",
};

function navigateTopLevel(doc: Document, destination: string) {
  const view = doc.defaultView;
  if (!view) return;
  // Public pages are rendered inside an iframe; route changes must leave the iframe.
  (view.parent || view).location.assign(destination);
}

function connectHomeNavigation(doc: Document) {
  doc.querySelectorAll<HTMLImageElement>('img[alt*="ตราสภานักเรียน"]').forEach((logo) => {
    const target = logo.closest("a") ?? logo.parentElement;
    if (!target || target.getAttribute("data-yp-home-bound") === "true") return;
    target.setAttribute("data-yp-home-bound", "true");
    target.setAttribute("aria-label", "กลับสู่หน้าแรก SCYP STUDENT COUNCIL");
    target.setAttribute("title", "กลับสู่หน้าแรก");
    (target as HTMLElement).style.cursor = "pointer";
    target.addEventListener("click", (event) => {
      event.preventDefault(); event.stopPropagation(); navigateTopLevel(doc, "/");
    }, true);
  });
}

function addHomeButton(doc: Document) {
  if (doc.getElementById("yp-return-home")) return;
  const button = doc.createElement("button");
  button.id = "yp-return-home";
  button.type = "button";
  button.textContent = "⌂  กลับหน้าแรก";
  button.setAttribute("aria-label", "กลับสู่หน้าแรก SCYP STUDENT COUNCIL");
  button.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483000;border:1px solid #e8c9e3;border-radius:999px;background:#ffffff;color:#4b155b;padding:10px 16px;font:600 13px/1.2 'Noto Sans Thai',sans-serif;box-shadow:0 4px 18px rgba(35,15,55,.14);cursor:pointer";
  button.addEventListener("click", () => navigateTopLevel(doc, "/"));
  doc.body.appendChild(button);
}

function applyCouncilIdentity(doc: Document, academicYear = doc.documentElement.dataset.ypAcademicYear || "") {
  if (!doc.body) return;
  const replacements: [string, string][] = [
    ["Y.P. Student Council", "SCYP STUDENT COUNCIL"],
    ["Y.P. Council", "SCYP STUDENT COUNCIL"],
    ["Y.P. Conucil", "SCYP STUDENT COUNCIL"],
    ...(academicYear ? [["รุ่นปีล่าสุด", "สภานักเรียน ปีการศึกษา " + academicYear] as [string, string]] : []),
    ["สภานักเรียน ร.ร.ย่านตาขาวรัฐชนูปถัมภ์", "สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"],
    ["สภานักเรียน ร.ร.ย่านตาขาวฯ", "สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"],
    ["คณะกรรมการสภานักเรียน โรงเรียนย่านตาขาวรัฐชนูปถัมภ์", "สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"],
    ["คณะกรรมการสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์", "สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์"],
  ];
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.parentElement?.closest("script,style,noscript,textarea,input,select,option")) continue;
    nodes.push(node);
  }
  for (const node of nodes) {
    let value = node.nodeValue || "";
    for (const [from, to] of replacements) value = value.split(from).join(to);
    if (academicYear) {
      const trimmed = value.trim();
      if (/^ปีการศึกษา\s+25\d{2}(?:\s*[•·].*)?$/.test(trimmed)) {
        value = value.replace(/ปีการศึกษา\s+25\d{2}/, "ปีการศึกษา " + academicYear);
      } else if (/^สภานักเรียน ปีการศึกษา 25\d{2}$/.test(trimmed)) {
        value = "สภานักเรียน ปีการศึกษา " + academicYear;
      } else if (/^สรุปผลสำเร็จที่เป็นรูปธรรมตลอดปีการศึกษา 25\d{2}$/.test(trimmed)) {
        value = value.replace(/ปีการศึกษา 25\d{2}$/, "ปีการศึกษา " + academicYear);
      } else if (/^วิสัยทัศน์หลักของพรรคพลังย่านตาขาว ประจำปีการศึกษา 25\d{2}$/.test(trimmed)) {
        value = value.replace(/ปีการศึกษา 25\d{2}$/, "ปีการศึกษา " + academicYear);
      } else if (/^Q[1-4]–Q[1-4]\s*\/\s*25\d{2}$/.test(trimmed)) {
        value = value.replace(/25\d{2}$/, academicYear);
      }
    }
    if (value !== node.nodeValue) node.nodeValue = value;
  }
  const sharedYear = doc.getElementById("yp-shared-year");
  if (sharedYear && academicYear) sharedYear.textContent = "สภานักเรียน ปีการศึกษา " + academicYear;
  normalizeCouncilHeader(doc);
  normalizeMobileMenuIcons(doc);

  if (academicYear) {
    doc.querySelectorAll<HTMLSelectElement>("#mobile-menu select").forEach((selector) => {
      const optionText = academicYear + " (ปัจจุบัน)";
      const alreadyCurrent =
        selector.options.length === 1 &&
        selector.options[0].value === academicYear &&
        selector.options[0].textContent === optionText;

      if (!alreadyCurrent) {
        const option = doc.createElement("option");
        option.value = academicYear;
        option.textContent = optionText;
        selector.replaceChildren(option);
      }

      if (selector.value !== academicYear) selector.value = academicYear;
      if (!selector.disabled) selector.disabled = true;
    });
  }

  // The header identity is limited to the two council-name lines; remove the extra year label.
  doc.querySelectorAll<HTMLElement>("header span.font-mono").forEach((label) => {
    if (ACADEMIC_YEAR_PATTERN.test(label.textContent?.trim() || "") || /^ปีการศึกษา\\s+25\\d{2}$/.test(label.textContent?.trim() || "")) {
      label.remove();
    }
  });
}

function normalizeCouncilHeader(doc: Document) {
  const logo = doc.querySelector<HTMLImageElement>('header img[alt*="ตราสภานักเรียน"]');
  const brandLink = logo?.closest("a");
  const mobileBrand = logo?.parentElement?.querySelector<HTMLElement>("div.flex.flex-col");
  const brandContainer = brandLink ?? mobileBrand?.parentElement;
  const brandText = brandLink?.querySelector<HTMLElement>("div.flex.flex-col") ?? mobileBrand;
  const brandLines = brandText?.querySelectorAll<HTMLElement>("span");

  if (logo) {
    logo.style.flex = "0 0 auto";
    logo.style.objectFit = "contain";
    logo.style.width = doc.defaultView?.matchMedia("(hover: hover) and (pointer: fine)").matches ? "40px" : "34px";
    logo.style.height = logo.style.width;
  }

  if (brandContainer) {
    brandContainer.style.display = "flex";
    brandContainer.style.alignItems = "center";
    brandContainer.style.flex = "0 1 auto";
    brandContainer.style.minWidth = "0";
    brandContainer.style.gap = "8px";
    brandContainer.style.textDecoration = "none";
  }

  if (brandText) {
    brandText.style.display = "flex";
    brandText.style.flexDirection = "column";
    brandText.style.justifyContent = "center";
    brandText.style.alignItems = "flex-start";
    brandText.style.minWidth = "0";
    brandText.style.maxWidth = doc.defaultView?.matchMedia("(hover: hover) and (pointer: fine)").matches ? "360px" : "230px";
    brandText.style.gap = "2px";
  }

  if (brandLines && brandLines.length >= 1) {
    const english = brandLines[0];
    english.textContent = "SCYP STUDENT COUNCIL";
    english.style.fontFamily = "'Noto Sans Thai', sans-serif";
    english.style.fontSize = doc.defaultView?.matchMedia("(hover: hover) and (pointer: fine)").matches ? "15px" : "11px";
    english.style.fontWeight = "700";
    english.style.lineHeight = "1.25";
    english.style.letterSpacing = "0.01em";
    english.style.whiteSpace = "nowrap";
    english.style.color = "#211C8A";

    if (brandLines.length >= 2) {
      const thai = brandLines[1];
      thai.textContent = "สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์";
      thai.style.fontFamily = "'Noto Sans Thai', sans-serif";
      thai.style.fontSize = doc.defaultView?.matchMedia("(hover: hover) and (pointer: fine)").matches ? "10px" : "8px";
      thai.style.fontWeight = "400";
      thai.style.lineHeight = "1.35";
      thai.style.letterSpacing = "0";
      thai.style.whiteSpace = "nowrap";
      thai.style.color = "#55414D";
    }
  }

  // Preserve the shared desktop academic-year pill; its text is updated from settings/global.

  // Remove the standalone academic-year label beside the mobile brand.
  doc.querySelectorAll<HTMLElement>("header span.font-mono").forEach((label) => {
    if (ACADEMIC_YEAR_PATTERN.test(label.textContent?.trim() || "") || /^ปีการศึกษา\s+25\d{2}$/.test(label.textContent?.trim() || "")) {
      label.remove();
    }
  });

  // Give the mobile header enough room for the two-line identity without crowding the menu button.
  if (doc.defaultView?.matchMedia("(hover: none) and (pointer: coarse)").matches) {
    const header = doc.querySelector<HTMLElement>("header");
    if (header) {
      header.style.minHeight = "60px";
      header.style.height = "auto";
      header.style.paddingTop = "8px";
      header.style.paddingBottom = "8px";
    }
  }

  // Normalize every visible LINE label, including labels embedded in longer text.
  doc.querySelectorAll<HTMLAnchorElement>('a[href="#line-oa"], a[href*="line.me"]').forEach((link) => {
    link.href = "/contact";
    link.setAttribute("aria-label", "ช่องทางติดต่อสภานักเรียน");
  });
  const contactLabelWalker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  let contactLabelNode: Node | null;
  while ((contactLabelNode = contactLabelWalker.nextNode())) {
    const parent = contactLabelNode.parentElement;
    if (!parent || parent.closest("script,style,noscript,textarea,input,select,option")) continue;
    const value = contactLabelNode.nodeValue || "";
    const updated = value.replace(/LINE\s*OA|LINE\s*Official\s*Account/gi, "ช่องทางติดต่อ");
    if (updated !== value) contactLabelNode.nodeValue = updated;
  }
  doc.querySelectorAll<HTMLAnchorElement>('a[href="/contact"]').forEach((link) => {
    if (/ช่องทางติดต่อ/.test(link.textContent || "")) return;
    if (/line/i.test(link.textContent || "")) link.textContent = "ช่องทางติดต่อ";
  });

  if (doc.title) doc.title = doc.title.replace(/Y\.P\. (?:Student )?Council/g, "SCYP STUDENT COUNCIL");
}
function normalizeMobileMenuIcons(doc: Document) {
  // Never rely on an icon font for the hamburger: its ligature can appear as
  // the literal word "menu" when the font is unavailable or loads too late.
  const makeHamburger = (target: HTMLElement) => {
    target.replaceChildren();
    target.classList.remove("material-symbols-outlined");
    if (target.tagName !== "BUTTON") target.setAttribute("aria-hidden", "true");
    target.style.setProperty("display", "inline-flex", "important");
    target.style.setProperty("flex-direction", "column", "important");
    target.style.setProperty("justify-content", "center", "important");
    target.style.setProperty("align-items", "center", "important");
    target.style.setProperty("gap", "4px", "important");
    target.style.setProperty("width", "22px", "important");
    target.style.setProperty("height", "22px", "important");
    target.style.setProperty("overflow", "visible", "important");
    for (let i = 0; i < 3; i += 1) {
      const bar = doc.createElement("span");
      bar.style.cssText = "display:block!important;width:19px!important;height:2px!important;border-radius:999px!important;background:currentColor!important;flex:none!important;";
      target.appendChild(bar);
    }
  };

  doc.querySelectorAll<HTMLElement>("*").forEach((element) => {
    if (element.tagName === "BUTTON" || element.children.length !== 0 || (element.textContent || "").trim().toLowerCase() !== "menu") return;
    const isIcon = element.classList.contains("material-symbols-outlined") ||
      element.closest("button,[role='button'],[aria-label*='เมนู']");
    if (isIcon) makeHamburger(element);
  });
  doc.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
    if ((button.textContent || "").trim().toLowerCase() === "menu") {
      button.replaceChildren();
      makeHamburger(button);
      button.setAttribute("aria-label", "เปิดเมนู");
    }
  });
}

function ensureSharedHeader(doc: Document, pageKey: string) {
  if (!doc.body || doc.getElementById("yp-shared-header")) return;

  // All StitchFrame routes use this exact header. Remove every template-level
  // header/menu outside main, including those nested inside legacy wrapper divs.
  // Do not rely on body > header: several templates wrap their header in a div.
  doc.querySelectorAll<HTMLElement>("header").forEach((header) => {
    if (!header.closest("main")) header.remove();
  });
  doc.querySelectorAll<HTMLElement>("body nav").forEach((nav) => {
    if (!nav.closest("main") && !nav.closest("header")) nav.remove();
  });

  const activeByPage: Record<string, string> = {
    home: "home",
    activities: "activities",
    announcements: "activities",
    "project-tracking": "policies",
    projects: "policies",
    policies: "policies",
    "online-voting": "voting",
    voting: "voting",
    organization: "",
    contact: "",
    feedback: "",
    calendar: "activities",
    "past-activities": "activities",
    gallery: "",
    achievements: "",
    faq: "",
  };
  const active = activeByPage[pageKey] || "";
  const links = [
    { id: "home", href: "/", label: "หน้าหลัก" },
    { id: "activities", href: "/activities", label: "กิจกรรม" },
    { id: "policies", href: "/policies", label: "นโยบายและแผนงาน" },
    { id: "voting", href: "/online-voting", label: "โหวตออนไลน์" },
  ];

  const header = doc.createElement("header");
  header.id = "yp-shared-header";
  header.setAttribute("aria-label", "ส่วนหัวเว็บไซต์ SCYP STUDENT COUNCIL");
  header.innerHTML = `
    <div class="yp-header-inner">
      <a class="yp-header-brand" href="/" aria-label="กลับสู่หน้าแรก">
        <img src="/api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP" alt="ตราสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์">
        <span class="yp-header-brand-copy">
          <strong>SCYP STUDENT COUNCIL</strong>
          <span>สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
        </span>
      </a>
      <nav class="yp-header-desktop-nav" aria-label="เมนูหลัก">
        ${links.map((item) => `<a href="${item.href}" data-nav-id="${item.id}" ${active === item.id ? 'aria-current="page"' : ""}>${item.label}</a>`).join("")}
      </nav>
      <div class="yp-header-actions">
        <span id="yp-shared-year">สภานักเรียน ปีการศึกษา 2569</span>
        <a class="yp-header-contact" href="/contact" aria-label="ช่องทางติดต่อ">◉ <span>ช่องทางติดต่อ</span></a>
        <button class="yp-header-menu-toggle" type="button" aria-label="เปิดเมนู" aria-expanded="false" aria-controls="yp-shared-mobile-menu">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>
    <nav id="yp-shared-mobile-menu" class="yp-header-mobile-nav" aria-label="เมนูมือถือ" hidden>
      ${[
        ...links,
        { id: "organization", href: "/organization", label: "โครงสร้างสภาฯ" },
        { id: "calendar", href: "/calendar", label: "ปฏิทินกิจกรรม" },
        { id: "gallery", href: "/gallery", label: "คลังภาพ" },
        { id: "achievements", href: "/achievements", label: "ผลงานสภาฯ" },
        { id: "faq", href: "/faq", label: "คำถามที่พบบ่อย" },
        { id: "contact", href: "/contact", label: "ช่องทางติดต่อ" },
      ].map((item) => `<a href="${item.href}" ${active === item.id ? 'aria-current="page"' : ""}>${item.label}</a>`).join("")}
    </nav>`;

  const style = doc.createElement("style");
  style.id = "yp-shared-header-styles";
  style.textContent = `
    #yp-shared-header { position:sticky;top:0;z-index:2147482000;width:100%;background:#fff;border-bottom:1px solid #e9e3ec;box-shadow:0 3px 14px rgba(42,20,54,.035);font-family:'Noto Sans Thai',Arial,sans-serif;color:#211c35;isolation:isolate; }
    #yp-shared-header * { box-sizing:border-box; }
    #yp-shared-header .yp-header-inner { width:min(1200px,100%);height:64px;margin:0 auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:20px; }
    #yp-shared-header .yp-header-brand { display:flex;align-items:center;gap:10px;min-width:0;text-decoration:none;color:inherit;flex:0 1 auto; }
    #yp-shared-header .yp-header-brand img { width:40px;height:40px;object-fit:contain;flex:none; }
    #yp-shared-header .yp-header-brand-copy { display:flex;flex-direction:column;gap:2px;min-width:0; }
    #yp-shared-header .yp-header-brand-copy strong { color:#211c8a;font-size:16px;line-height:1.25;font-weight:600;letter-spacing:.01em;white-space:nowrap; }
    #yp-shared-header .yp-header-brand-copy span { color:#55414d;font-size:12px;line-height:16px;font-weight:500;white-space:nowrap; }
    #yp-shared-header .yp-header-desktop-nav { display:flex;align-items:center;justify-content:center;gap:24px; }
    #yp-shared-header .yp-header-desktop-nav a { color:#55414d;text-decoration:none;font-size:14px;font-weight:600;line-height:20px;white-space:nowrap;transition:color .18s ease; }
    #yp-shared-header .yp-header-desktop-nav a:hover,#yp-shared-header .yp-header-desktop-nav a[aria-current="page"] { color:#94007d; }
    #yp-shared-header .yp-header-actions { display:flex;align-items:center;gap:10px;flex:none; }
    #yp-shared-header #yp-shared-year { display:inline-flex;align-items:center;white-space:nowrap;border:1px solid #e8e1eb;border-radius:999px;background:#fcf9fc;padding:6px 12px;color:#211c8a;font-size:12px;font-weight:500;line-height:16px; }
    #yp-shared-header .yp-header-contact { display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;border-radius:999px;background:#94007d;color:#fff;text-decoration:none;padding:8px 16px;font-size:14px;font-weight:600;line-height:20px; }
    #yp-shared-header .yp-header-menu-toggle,#yp-shared-header .yp-header-mobile-nav { display:none; }
    #yp-shared-mobile-menu { display:none; }
    @media(max-width:900px) {
      #yp-shared-header .yp-header-inner { min-height:58px;padding:8px 16px;gap:10px; }
      #yp-shared-header .yp-header-desktop-nav { gap:10px; }
      #yp-shared-header .yp-header-desktop-nav a { font-size:11px; }
      #yp-shared-header #yp-shared-year { display:none; }
    }
    @media(max-width:700px) {
      #yp-shared-header .yp-header-inner { min-height:58px;padding:8px 14px;gap:8px; }
      #yp-shared-header .yp-header-brand { gap:8px; }
      #yp-shared-header .yp-header-brand img { width:32px;height:32px; }
      #yp-shared-header .yp-header-brand-copy strong { font-size:11px; }
      #yp-shared-header .yp-header-brand-copy span { font-size:8px; }
      #yp-shared-header .yp-header-desktop-nav { display:none; }
      #yp-shared-header .yp-header-actions { gap:7px; }
      #yp-shared-header .yp-header-contact { padding:6px 12px;font-size:12px; }
      #yp-shared-header .yp-header-menu-toggle { display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;width:36px;height:36px;border:1px solid #e8e1eb;border-radius:50%;background:#fcf9fc;color:#211c8a;padding:0;cursor:pointer; }
      #yp-shared-header .yp-header-menu-toggle span { display:block;width:17px;height:2px;border-radius:99px;background:currentColor; }
      #yp-shared-mobile-menu { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;width:100%;padding:12px 14px 16px;border-top:1px solid #eee7f0;background:#fcf9fc; }
      #yp-shared-mobile-menu[hidden] { display:none !important; }
      #yp-shared-mobile-menu a { display:flex;align-items:center;min-height:40px;padding:8px 11px;border-radius:9px;background:#fff;color:#55414d;text-decoration:none;font-size:12px;font-weight:600; }
      #yp-shared-mobile-menu a[aria-current="page"] { background:#f7e8f4;color:#94007d; }
    }
    @media(prefers-reduced-motion:reduce) { #yp-shared-header * { transition:none !important; } }
  `;
  doc.head?.appendChild(style);
  doc.body.insertBefore(header, doc.body.firstChild);

  const toggle = header.querySelector<HTMLButtonElement>(".yp-header-menu-toggle");
  const menu = header.querySelector<HTMLElement>("#yp-shared-mobile-menu");
  toggle?.addEventListener("click", () => {
    if (!menu || !toggle) return;
    const opening = menu.hidden;
    menu.hidden = !opening;
    toggle.setAttribute("aria-expanded", String(opening));
    toggle.setAttribute("aria-label", opening ? "ปิดเมนู" : "เปิดเมนู");
  });
  menu?.querySelectorAll<HTMLAnchorElement>("a").forEach((link) => {
    link.addEventListener("click", () => {
      if (menu) menu.hidden = true;
      toggle?.setAttribute("aria-expanded", "false");
    });
  });
}

function ensureSharedFooter(doc: Document) {
  if (!doc.body || doc.getElementById("yp-shared-footer")) return;

  // Replace the page-level footer in every StitchFrame page, while preserving
  // footers that belong to individual cards or embedded content.
  Array.from(doc.querySelectorAll<HTMLElement>("footer")).forEach((footer) => {
    const hasCouncilLogo = !!footer.querySelector('img[alt*="ตราสภานักเรียน"]');
    const links = Array.from(footer.querySelectorAll<HTMLAnchorElement>("a[href]")).map((link) => link.getAttribute("href"));
    const isCouncilFooter = hasCouncilLogo || (links.includes("#contact") && links.includes("#admin"));
    if (isCouncilFooter) footer.remove();
  });

  const footer = doc.createElement("footer");
  footer.id = "yp-shared-footer";
  footer.setAttribute("aria-label", "ส่วนท้ายเว็บไซต์ SCYP STUDENT COUNCIL");
  footer.style.cssText = "width:100%;border-top:2px solid #94007D;background:#FAF7FC;padding:32px 24px;font-family:'Noto Sans Thai',Arial,sans-serif;color:#211C35";
  footer.innerHTML = `
    <div style="width:min(1200px,100%);margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px">
      <div style="display:flex;align-items:center;gap:16px">
        <img src="/api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP" alt="ตราสภานักเรียน" style="width:48px;height:48px;object-fit:contain">
        <span style="display:flex;flex-direction:column;gap:4px">
          <strong style="font-size:14px;font-weight:700;line-height:1.4;color:#211C8A">Y.P. Student Council</strong>
          <span style="font-size:12px;line-height:1.5;color:#55414D">คณะกรรมการสภานักเรียน โรงเรียนย่านตาขาวรัฐชนูปถัมภ์</span>
        </span>
      </div>
      <nav aria-label="ลิงก์ท้ายเว็บไซต์" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:24px;font-size:13px;font-weight:600">
        <a href="/contact" style="color:#55414D;text-decoration:none">ติดต่อสภาฯ</a>
        <a href="/faq" style="color:#55414D;text-decoration:none">คำถามที่พบบ่อย</a>
        <a href="/gallery" style="color:#55414D;text-decoration:none">คลังภาพ Google Drive</a>
        <a href="/admin/dashboard" style="color:#211C8A;text-decoration:none">สำหรับผู้ดูแลระบบ</a>
      </nav>
    </div>`;
  doc.body.appendChild(footer);
}

function installPageReveal(doc: Document) {
  if (!doc.body) return;

  // Page visibility must never depend on fonts, timers, animations, or observers.
  // The previous implementation set body opacity to 0 and only revealed it after
  // requestAnimationFrame/font readiness or a timeout, which could leave the
  // iframe blank when those callbacks were delayed or interrupted.
  doc.documentElement.dataset.ypRevealInstalled = "true";
  doc.body.style.setProperty("opacity", "1", "important");
  doc.body.style.removeProperty("transition");
  doc.body.style.removeProperty("will-change");

  // Keep content visible by default. Motion is strictly decorative.
  doc.querySelectorAll<HTMLElement>(
    "main > section, main article, main [data-component-type='card'], main details"
  ).forEach((element) => {
    element.style.setProperty("opacity", "1", "important");
    element.style.removeProperty("transform");
    element.classList.add("yp-revealed");
    element.dataset.ypRevealState = "visible";
  });

  const view = doc.defaultView as (Window & { __ypRevealObserver?: IntersectionObserver }) | null;
  view?.__ypRevealObserver?.disconnect();
  if (view) delete view.__ypRevealObserver;
  doc.documentElement.dataset.ypScrollRevealInstalled = "true";
}

function installSharedMotionStyles(doc: Document) {
  if (!doc.head || doc.getElementById("yp-shared-motion-styles")) return;
  const style = doc.createElement("style");
  style.id = "yp-shared-motion-styles";
  style.textContent = `
    @keyframes ypGradientFlow {
      0% { background-position: 0% 50%; }
      100% { background-position: 200% 50%; }
    }
    @keyframes ypSectionEnter {
      from { opacity: 0; transform: translateY(14px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes ypSoftGlow {
      0%, 100% { box-shadow: 0 12px 34px rgba(148, 0, 125, .12), 0 0 18px rgba(217, 54, 217, .12); }
      50% { box-shadow: 0 16px 42px rgba(148, 0, 125, .2), 0 0 30px rgba(217, 54, 217, .22); }
    }
    html { scroll-behavior: smooth; }
    header { isolation: isolate; }
    header::after {
      content: "";
      position: absolute;
      z-index: 2;
      left: 8%;
      right: 8%;
      bottom: -7px;
      height: 14px;
      background: radial-gradient(ellipse at center, rgba(217, 54, 217, .34) 0%, rgba(148, 0, 125, .2) 38%, rgba(33, 28, 138, .08) 66%, transparent 78%);
      filter: blur(8px);
      opacity: .9;
      pointer-events: none;
      animation: ypHeaderAura 5s ease-in-out infinite;
    }
    @keyframes ypHeaderAura {
      0%, 100% { opacity: .58; transform: scaleX(.94); }
      50% { opacity: 1; transform: scaleX(1); }
    }
    /* Keep public sections visible if an observer misses an intersection event.
       Motion is progressive enhancement, never a prerequisite for page content. */
    main > section,
    main article,
    main [data-component-type="card"],
    main details {
      opacity: 1;
      transform: translate3d(0, 18px, 0);
      transition: transform .68s cubic-bezier(.22, 1, .36, 1);
    }
    main > section.yp-revealed,
    main article.yp-revealed,
    main [data-component-type="card"].yp-revealed,
    main details.yp-revealed {
      opacity: 1;
      transform: translate3d(0, 0, 0);
    }
    main article,
    main [data-component-type="card"],
    main a.rounded-xl {
      transition: transform .24s ease, box-shadow .24s ease, border-color .24s ease;
    }
    @media (hover: hover) and (pointer: fine) {
      main article:hover,
      main [data-component-type="card"]:hover,
      main a.rounded-xl:hover {
        transform: translateY(-4px);
        box-shadow: 0 12px 28px rgba(33, 28, 138, .11), 0 0 16px rgba(217, 54, 217, .1);
      }
    }
    section[aria-label="แบนเนอร์ประชาสัมพันธ์"] {
      position: relative;
      isolation: isolate;
    }
    section[aria-label="แบนเนอร์ประชาสัมพันธ์"]::before {
      content: "";
      position: absolute;
      z-index: -1;
      inset: 8px -24px;
      border-radius: 40px;
      background: radial-gradient(ellipse at 50% 50%, rgba(217, 54, 217, .36) 0%, rgba(148, 0, 125, .20) 38%, rgba(33, 28, 138, .09) 62%, transparent 78%);
      filter: blur(28px);
      opacity: .84;
      pointer-events: none;
      animation: ypHeaderAura 6s ease-in-out infinite;
    }
    section[aria-label="แบนเนอร์ประชาสัมพันธ์"] > div {
      position: relative;
      box-shadow: 0 14px 38px rgba(148, 0, 125, .13), 0 0 24px rgba(217, 54, 217, .10);
      animation: ypSoftGlow 6s ease-in-out infinite;
    }
    #yp-shared-footer {
      position: relative;
      border-top: 1px solid rgba(148, 0, 125, .18);
    }
    #yp-shared-footer::before {
      content: "";
      position: absolute;
      top: -2px;
      left: 0;
      right: 0;
      height: 2px;
      background: linear-gradient(90deg, #94007D, #D946EF, #211C8A);
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      *, *::before, *::after {
        animation-duration: .01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: .01ms !important;
      }
      main > section, main article, main [data-component-type="card"], main details {
        opacity: 1 !important;
        transform: none !important;
      }
    }
  `;
  doc.head.appendChild(style);
}

function connectNavigation(frame: HTMLIFrameElement, pageKey: string, isMobile: boolean) {
  const doc = frame.contentDocument;
  if (!doc) return;

  const bindLinks = () => {
    doc.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((anchor) => {
      if (anchor.dataset.ypNavigationBound === "true") return;
      const href = anchor.getAttribute("href") || "";
      const isHashLink = href.startsWith("#");
      const isInternalRoute = href.startsWith("/") && !href.startsWith("//");
      if (!isHashLink && !isInternalRoute) return;
      anchor.dataset.ypNavigationBound = "true";
      anchor.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (isHashLink) {
          const destination = routeByAnchor[href.slice(1)];
          if (!destination) return;
          event.preventDefault();
          navigateTopLevel(doc, destination);
          return;
        }
        event.preventDefault();
        navigateTopLevel(doc, href);
      });
    });
  };

  const connectAll = () => {
    installPageReveal(doc);
    installSharedMotionStyles(doc);
    ensureSharedHeader(doc, pageKey);
    ensureSharedFooter(doc);
    applyCouncilIdentity(doc);
    connectHomeNavigation(doc);
    bindLinks();
    addHomeButton(doc);
    frame.style.opacity = "1";
  };
  connectAll();

  if (doc.body && !doc.body.dataset.ypObserverBound) {
    doc.body.dataset.ypObserverBound = "true";
    let reconnectScheduled = false;
    const observer = new MutationObserver((records) => {
      if (!records.some((record) => record.addedNodes.length)) return;
      if (reconnectScheduled) return;
      reconnectScheduled = true;
      const reconnect = () => {
        reconnectScheduled = false;
        bindLinks();
      };
      if (doc.defaultView) doc.defaultView.requestAnimationFrame(reconnect);
      else reconnect();
    });
    observer.observe(doc.body, { childList: true, subtree: true });
  }
}

type TextOverride = { originalText: string; replacementText: string };

function applyTextOverrides(doc: Document, overrides: TextOverride[]) {
  if (!doc.body || overrides.length === 0) return;
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (!parent || parent.closest("script,style,noscript,textarea,input,select,option")) continue;
    nodes.push(node);
  }
  for (const node of nodes) {
    let value = node.nodeValue || "";
    for (const item of overrides) {
      if (item.originalText && value.includes(item.originalText)) value = value.split(item.originalText).join(item.replacementText);
    }
    if (value !== node.nodeValue) node.nodeValue = value;
  }
}

function applyBranding(doc: Document, raw: Branding | undefined) {
  if (!doc.body) return;
  const branding = { ...defaultBranding, ...(raw || {}) };
  const colorMap: Record<string, string> = {
    "#94007d": branding.primaryColor,
    "#211c8a": branding.secondaryColor,
    "#13087d": branding.secondaryColor,
    "#ffecf5": branding.backgroundColor,
    "#fff7fb": branding.backgroundColor,
    "#f7f4ff": branding.backgroundColor,
    "#fcf9fc": branding.backgroundColor,
    "#241b2b": branding.textColor,
  };
  const normalize = (value: string) => {
    const rgb = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (rgb) return "#" + rgb.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, "0")).join("");
    return value.trim().toLowerCase();
  };
  doc.documentElement.style.setProperty("--yp-primary", branding.primaryColor);
  doc.documentElement.style.setProperty("--yp-secondary", branding.secondaryColor);
  doc.documentElement.style.setProperty("--yp-soft-background", branding.backgroundColor);
  doc.documentElement.style.setProperty("--yp-text", branding.textColor);
  doc.documentElement.style.setProperty("--yp-accent", branding.accentColor);

  // Recolor elements by their current rendered color, preserving layout and typography.
  doc.querySelectorAll<HTMLElement>("body *").forEach((element) => {
    if (element.id === "yp-return-home") return;
    try {
      const style = doc.defaultView?.getComputedStyle(element);
      if (!style) return;
      const color = colorMap[normalize(style.color)];
      const background = colorMap[normalize(style.backgroundColor)];
      const border = colorMap[normalize(style.borderTopColor)];
      if (color) element.style.setProperty("color", color, "important");
      if (background) element.style.setProperty("background-color", background, "important");
      if (border) element.style.setProperty("border-color", border, "important");
    } catch { /* Skip elements whose computed style is unavailable. */ }
  });

  const councilLogoUrl = branding.logoUrl?.trim() || "/api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP";
  doc.querySelectorAll<HTMLImageElement>('img[alt*="ตราสภานักเรียน"]').forEach((image) => {
    if (image.getAttribute("src") !== councilLogoUrl) image.src = councilLogoUrl;
  });
  let themeMeta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!themeMeta) {
    themeMeta = doc.createElement("meta");
    themeMeta.name = "theme-color";
    doc.head.appendChild(themeMeta);
  }
  themeMeta.content = branding.primaryColor;
}


type ContactSettings = {
  instagramUrl?: string; instagramHandle?: string;
  facebookUrl?: string; facebookName?: string;
  tiktokUrl?: string; tiktokHandle?: string;
  lineUrl?: string; lineHandle?: string;
  email?: string; location?: string; hours?: string;
};

function applyContactSettings(doc: Document, contact: ContactSettings | undefined) {
  if (!doc.body) return;
  const contactCards = Array.from(doc.querySelectorAll<HTMLElement>("main article"));
  if (!contact) {
    contactCards.forEach((card) => { card.style.display = "none"; card.setAttribute("aria-hidden", "true"); });
    return;
  }
  const findCard = (name: string) => {
    if (name === "LINE Official Account") {
      const marked = doc.querySelector<HTMLElement>('[data-yp-contact="line"]');
      if (marked) return marked;
    }
    const articles = Array.from(doc.querySelectorAll<HTMLElement>("main article"));
    return articles.find((card) =>
      Array.from(card.querySelectorAll("h2, h3, span")).some((node) => node.textContent?.trim() === name)
    ) || articles.find((card) => (card.textContent || "").includes(name));
  };
  const updateSocial = (name: string, url?: string, handle?: string) => {
    const card = findCard(name);
    if (!card) return;
    const handleNode = card.querySelector<HTMLElement>(".font-mono");
    if (handleNode) handleNode.textContent = handle || "";
    const hasRealContact = !!(url && /^https:\/\//i.test(url.trim())) || !!handle;
    if (hasRealContact) {
      card.classList.remove("hidden");
      card.style.removeProperty("display");
      card.style.display = "flex";
      card.removeAttribute("aria-hidden");
    } else {
      card.style.display = "none";
      card.setAttribute("aria-hidden", "true");
    }

    // Make the whole visual card an unobtrusive link. The URL stays hidden;
    // tapping anywhere on the card opens the platform's app when supported.
    let cardLink = card.querySelector<HTMLAnchorElement>("a[data-yp-contact-link]");
    if (url && /^https:\/\//i.test(url.trim())) {
      if (!cardLink) {
        cardLink = doc.createElement("a");
        cardLink.dataset.ypContactLink = "true";
        card.appendChild(cardLink);
      }
      card.style.position = "relative";
      cardLink.href = url.trim();
      // Social platforms block iframe embedding; always open them in a new tab.
      cardLink.target = "_blank";
      cardLink.rel = "noopener noreferrer";
      cardLink.setAttribute("aria-label", "เปิด " + name);
      cardLink.setAttribute("title", "เปิด " + name);
      cardLink.style.cssText = "position:absolute;inset:0;z-index:5;display:block;border-radius:inherit;background:transparent;cursor:pointer";
    } else if (cardLink) {
      cardLink.remove();
    }

    const buttonLink = Array.from(card.querySelectorAll<HTMLAnchorElement>("a[href]"))
      .find((anchor) => anchor !== cardLink && !anchor.hasAttribute("data-yp-contact-link"));
    if (url && /^https:\/\//i.test(url.trim()) && buttonLink) {
      buttonLink.href = url.trim();
      buttonLink.target = "_blank";
      buttonLink.rel = "noopener noreferrer";
    } else if (buttonLink) {
      buttonLink.removeAttribute("href");
      buttonLink.setAttribute("aria-disabled", "true");
    }
  };
  updateSocial("Instagram", contact.instagramUrl, contact.instagramHandle);
  updateSocial("Facebook", contact.facebookUrl, contact.facebookName);
  updateSocial("TikTok", contact.tiktokUrl, contact.tiktokHandle);
  updateSocial("LINE Official Account", contact.lineUrl, contact.lineHandle);

  // Desktop email/location card.
  const emailCard = findCard("ห้องสภานักเรียนและอีเมล");
  if (emailCard) {
    const hasEmailDetails = !!(contact.email || contact.location || contact.hours);
    emailCard.style.display = hasEmailDetails ? "" : "none";
    if (hasEmailDetails) emailCard.removeAttribute("aria-hidden");
    else emailCard.setAttribute("aria-hidden", "true");
    const emailNode = Array.from(emailCard.querySelectorAll<HTMLElement>(".font-mono")).find((node) => node.textContent?.includes("@"));
    if (emailNode) emailNode.textContent = contact.email || "";
    const mailLink = emailCard.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
    if (mailLink) {
      if (contact.email) {
        mailLink.href = "mailto:" + contact.email;
        // Mail handlers may redirect to Gmail; open outside the embedded iframe.
        mailLink.target = "_blank";
        mailLink.rel = "noopener noreferrer";
      } else {
        mailLink.remove();
      }
    }
    const detail = emailCard.querySelector("p");
    if (detail) detail.textContent = [contact.location, contact.hours].filter(Boolean).join(" • ");
  }

  // Mobile contact layout has a separate room-hours card.
  const mobileLocationCard = Array.from(doc.querySelectorAll<HTMLElement>("article")).find((card) =>
    Array.from(card.querySelectorAll("p, span")).some((node) => node.textContent?.includes("เปิดทำการ"))
  );
  if (mobileLocationCard) {
    const hasLocationDetails = !!(contact.location || contact.hours);
    mobileLocationCard.style.display = hasLocationDetails ? "" : "none";
    if (hasLocationDetails) mobileLocationCard.removeAttribute("aria-hidden");
    else mobileLocationCard.setAttribute("aria-hidden", "true");
    const heading = mobileLocationCard.querySelector<HTMLElement>("span.font-title");
    const hoursNode = mobileLocationCard.querySelector<HTMLElement>("span.font-body");
    if (heading) heading.textContent = contact.location || "";
    if (hoursNode) hoursNode.textContent = contact.hours ? "เปิดทำการ " + contact.hours : "";
  }
}


type HomeNews = { id: string; title?: string; type?: string; category?: string; contentType?: string; featured?: boolean; summary?: string; content?: string; coverImage?: string; eventDate?: string; eventEndDate?: string; startTime?: string; endTime?: string; link?: string; academicYear?: string | number; academic_year?: string | number; year?: string | number; status?: string; visible?: boolean };

function normalizeHomeAcademicYear(value: unknown, fallback = "") {
  const year = String(value ?? "").trim();
  return /^25\d{2}$/.test(year) ? year : fallback;
}

function isHomeActivity(item: HomeNews) {
  const rawType = String(item.type ?? item.category ?? item.contentType ?? "").trim().toLocaleLowerCase("th");
  if (["กิจกรรม", "activity", "activities", "event", "events"].includes(rawType)) return true;
  if (["ประกาศ", "announcement", "announcements", "news"].includes(rawType)) return false;
  return Boolean(item.eventDate || item.eventEndDate || item.startTime || item.endTime);
}

function homeActivityYear(item: HomeNews, fallback = "") {
  return normalizeHomeAcademicYear(item.academicYear ?? item.academic_year ?? item.year, fallback);
}

function normalizeStoredDate(value: string): string {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return value;
  const year = Number(match[1]);
  // Some admin/browser date inputs may persist a Buddhist Era year.
  // JavaScript Date and Intl expect Gregorian years, so convert only those values.
  const gregorianYear = year >= 2400 ? year - 543 : year;
  return `${String(gregorianYear).padStart(4, "0")}-${match[2]}-${match[3]}`;
}

function formatThaiDate(value?: string) {
  if (!value) return "";
  const normalized = normalizeStoredDate(value);
  const date = new Date(normalized + (normalized.length === 10 ? "T00:00:00" : ""));
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

// Accept public HTTPS images and this site's own media endpoint. The latter is
// required because Drive images are served through /api/media/:fileId.
function resolvePublicImageUrl(value: string | undefined, doc: Document): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const resolved = new URL(value.trim(), doc.baseURI);
    const base = new URL(doc.baseURI);
    const isHttps = resolved.protocol === "https:";
    const isLocalMedia = resolved.origin === base.origin && resolved.pathname.startsWith("/api/media/");
    return isHttps || isLocalMedia ? resolved.href : undefined;
  } catch {
    return undefined;
  }
}

function activityBoundary(dateValue: string, timeValue?: string, endOfDay = false) {
  const [year, month, day] = normalizeStoredDate(dateValue).split("-").map(Number);
  const timeParts = timeValue ? timeValue.split(":").map(Number) : [];
  const hour = timeParts[0] ?? (endOfDay ? 23 : 0);
  const minute = timeParts[1] ?? (endOfDay ? 59 : 0);
  return new Date(year, month - 1, day, hour, minute, endOfDay && !timeValue ? 59 : 0);
}

function formatCompactActivityDate(value?: string) {
  if (!value) return "";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return value;
  const storedYear = Number(match[1]);
  const buddhistYear = (storedYear >= 2400 ? storedYear : storedYear + 543) % 100;
  return `${match[3]}/${match[2]}/${String(buddhistYear).padStart(2, "0")}`;
}

function formatActivitySchedule(item: HomeNews) {
  if (!item.eventDate) return "";
  const endDate = item.eventEndDate || item.eventDate;
  const dateLabel = endDate === item.eventDate
    ? formatCompactActivityDate(item.eventDate)
    : formatCompactActivityDate(item.eventDate) + " - " + formatCompactActivityDate(endDate);
  const timeLabel = item.startTime && item.endTime
    ? item.startTime + " - " + item.endTime + " น."
    : item.startTime
      ? "เริ่ม " + item.startTime + " น."
      : item.endTime ? "สิ้นสุด " + item.endTime + " น." : "";
  return "กิจกรรมเริ่ม " + dateLabel + (timeLabel ? " • " + timeLabel : "");
}

function renderHomeNews(doc: Document, items: HomeNews[], selectedYear = "") {
  const now = new Date();
  const visible = items
    .filter((item) => {
      if (item.visible === false || !selectedYear || !isHomeActivity(item) || homeActivityYear(item, selectedYear) !== selectedYear || !item.eventDate) return false;
      const startAt = activityBoundary(item.eventDate, item.startTime);
      const endAt = activityBoundary(item.eventEndDate || item.eventDate, item.endTime, !item.endTime);
      return !Number.isNaN(startAt.getTime()) && !Number.isNaN(endAt.getTime()) && endAt.getTime() >= now.getTime();
    })
    .sort((a, b) => activityBoundary(a.eventDate || "9999-12-31", a.startTime).getTime()
      - activityBoundary(b.eventDate || "9999-12-31", b.startTime).getTime());

  const section = doc.querySelector<HTMLElement>("section#activities");
  if (!section) return;
  const activityState = section as HTMLElement & { __ypActivityItems?: HomeNews[]; __ypActivityYear?: string; __ypActivityTimer?: number };
  activityState.__ypActivityItems = items;
  activityState.__ypActivityYear = selectedYear;
  const view = doc.defaultView;
  if (view && !activityState.__ypActivityTimer) {
    activityState.__ypActivityTimer = view.setInterval(() => {
      renderHomeNews(doc, activityState.__ypActivityItems || [], activityState.__ypActivityYear || "");
    }, 60_000);
  }

  let container = section.querySelector<HTMLElement>("[data-yp-activity-track], .grid");
  if (!container) {
    container = doc.createElement("div");
    container.dataset.ypActivityTrack = "true";
    const heading = section.querySelector("h2");
    const firstCard = section.querySelector<HTMLElement>("article");
    if (firstCard) {
      firstCard.before(container);
      container.appendChild(firstCard);
    } else if (heading) {
      heading.after(container);
    } else {
      section.appendChild(container);
    }
  }
  const template = container.querySelector<HTMLElement>("article");
  if (!template) return;

  const isMobile = !!doc.defaultView?.matchMedia("(max-width: 767px)").matches;
  container.style.display = "flex";
  container.style.flexWrap = "nowrap";
  container.style.gap = "16px";
  container.style.width = "100%";
  container.style.overflowX = "auto";
  container.style.overflowY = "hidden";
  container.style.scrollSnapType = "x mandatory";
  container.style.overscrollBehaviorX = "contain";
  container.style.paddingBottom = "10px";
  container.style.scrollbarWidth = "thin";
  container.style.setProperty("-webkit-overflow-scrolling", "touch");

  container.querySelectorAll("[data-yp-dynamic-news], [data-yp-news-empty]").forEach((node) => node.remove());
  Array.from(container.querySelectorAll<HTMLElement>("article")).forEach((node) => {
    if (node !== template) node.remove();
  });
  template.style.display = "none";

  if (visible.length === 0) {
    const empty = doc.createElement("p");
    empty.dataset.ypNewsEmpty = "true";
    empty.className = "rounded-xl border border-dashed border-light-outline-variant p-6 text-center text-sm text-light-on-surface-variant";
    empty.textContent = "ยังไม่มีกิจกรรมที่กำลังจะจัดหรือกำลังดำเนินอยู่";
    container.appendChild(empty);
    return;
  }

  visible.forEach((item) => {
    const card = template.cloneNode(true) as HTMLElement;
    card.removeAttribute("aria-hidden");
    card.dataset.ypDynamicNews = "true";
    card.style.display = "";
    card.style.flex = isMobile ? "0 0 min(86vw, 360px)" : "0 0 min(42vw, 420px)";
    card.style.maxWidth = "100%";
    card.style.scrollSnapAlign = "start";
    card.style.height = "auto";

    const image = card.querySelector<HTMLImageElement>("img");
    const imageUrl = resolvePublicImageUrl(item.coverImage, doc);
    if (image) {
      if (imageUrl) {
        image.src = imageUrl;
        image.alt = item.title || "ภาพกิจกรรม";
        image.removeAttribute("srcset");
      } else {
        image.remove();
      }
    }

    const spans = Array.from(card.querySelectorAll<HTMLElement>("span"));
    const badge = spans.find((node) => /เปิดรับ|ดำเนิน|กิจกรรม|ประกาศ|ข่าว/.test(node.textContent || ""));
    const startAt = activityBoundary(item.eventDate || "9999-12-31", item.startTime);
    const endAt = activityBoundary(item.eventEndDate || item.eventDate || "9999-12-31", item.endTime, !item.endTime);
    const isOngoing = now.getTime() >= startAt.getTime() && now.getTime() <= endAt.getTime();
    if (badge) {
      badge.textContent = isOngoing ? "กำลังจัดกิจกรรม" : "เร็ว ๆ นี้";
      badge.classList.add("whitespace-nowrap", "shrink-0");
      if (isOngoing) {
        badge.classList.add("bg-success-container", "text-on-success-container");
      }
    }
    const dateNode = spans.find((node) => /\d{1,2}\s*(ธ\.ค\.|ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.)/.test(node.textContent || ""));
    dateNode?.remove();

    const heading = card.querySelector<HTMLElement>("h3");
    if (heading) heading.textContent = item.title || "กิจกรรม";
    const paragraphs = Array.from(card.querySelectorAll<HTMLElement>("p"));
    if (paragraphs[0]) paragraphs[0].textContent = item.summary || item.content || "";
    const scheduleText = formatActivitySchedule(item);
    if (scheduleText) {
      const scheduleNode = doc.createElement("p");
      scheduleNode.textContent = scheduleText;
      scheduleNode.className = "mt-3 text-xs font-medium text-light-on-surface-variant";
      if (paragraphs[0]) paragraphs[0].after(scheduleNode);
      else heading?.after(scheduleNode);
    }

    const button = card.querySelector<HTMLAnchorElement>("a[href],button");
    const safeLink = item.link?.trim() && /^https:\/\//i.test(item.link.trim()) ? item.link.trim() : undefined;
    if (safeLink) {
      const link = button?.tagName === "A" ? button as HTMLAnchorElement : doc.createElement("a");
      link.href = safeLink;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "เปิดลิงก์";
      if (button && button !== link) {
        link.className = button.className;
        button.replaceWith(link);
      } else if (!button) {
        link.className = "inline-flex items-center justify-center rounded-full bg-light-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90";
        card.appendChild(link);
      }
    } else {
      button?.remove();
      card.querySelector("footer")?.remove();
    }
    container.appendChild(card);
  });
}

function createAnnouncementSlider(doc: Document, items: HomeNews[], heightClass: string) {
  const slider = doc.createElement("div");
  slider.dataset.ypAnnouncementSlider = "true";
  slider.className = `relative w-full ${heightClass} overflow-hidden bg-[#211C8A]`;
  const imageLink = doc.createElement("a");
  imageLink.className = "absolute inset-0 z-[1] block";
  imageLink.setAttribute("aria-label", "เปิดรายละเอียดประกาศ");
  const image = doc.createElement("img");
  image.className = "absolute inset-0 h-full w-full object-contain transition-opacity duration-500";
  image.alt = "";
  image.loading = "eager";
  imageLink.appendChild(image);
  slider.appendChild(imageLink);

  let activeIndex = 0;
  const dots: HTMLButtonElement[] = [];
  const show = (nextIndex: number) => {
    activeIndex = (nextIndex + items.length) % items.length;
    const current = items[activeIndex];
    image.style.opacity = "0.35";
    image.src = resolvePublicImageUrl(current.coverImage, doc) || "";
    image.alt = current.title || "ภาพประกาศจากสภานักเรียน";
    const safeLink = current.link?.trim() && /^https:\/\//i.test(current.link.trim()) ? current.link.trim() : "";
    imageLink.href = safeLink || "#";
    imageLink.style.cursor = safeLink ? "pointer" : "default";
    imageLink.setAttribute("aria-label", safeLink ? `เปิดประกาศ: ${current.title || "รายละเอียด"}` : (current.title || "ภาพประกาศ"));
    imageLink.onclick = (event) => { if (!safeLink) event.preventDefault(); };
    if (safeLink) { imageLink.target = "_blank"; imageLink.rel = "noopener noreferrer"; } else { imageLink.removeAttribute("target"); imageLink.removeAttribute("rel"); }
    image.onload = () => { image.style.opacity = "1"; };
    dots.forEach((dot, index) => {
      dot.style.width = index === activeIndex ? "26px" : "8px";
      dot.style.backgroundColor = index === activeIndex ? "#ffffff" : "rgba(255,255,255,.55)";
      dot.setAttribute("aria-current", index === activeIndex ? "true" : "false");
    });
  };

  if (items.length > 1) {
    const makeArrow = (direction: "previous" | "next") => {
      const button = doc.createElement("button");
      button.type = "button";
      button.className = `absolute top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-black/30 text-2xl leading-none text-white shadow-sm backdrop-blur-sm transition hover:bg-black/55 focus:outline-none focus:ring-2 focus:ring-white ${direction === "previous" ? "left-3" : "right-3"}`;
      button.setAttribute("aria-label", direction === "previous" ? "ประกาศก่อนหน้า" : "ประกาศถัดไป");
      button.textContent = direction === "previous" ? "‹" : "›";
      button.addEventListener("click", () => show(activeIndex + (direction === "previous" ? -1 : 1)));
      slider.appendChild(button);
    };
    makeArrow("previous");
    makeArrow("next");

    const dotsWrap = doc.createElement("div");
    dotsWrap.className = "absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/25 px-3 py-2 backdrop-blur-sm";
    items.forEach((item, index) => {
      const dot = doc.createElement("button");
      dot.type = "button";
      dot.className = "h-2 rounded-full transition-all";
      dot.style.width = "8px";
      dot.style.backgroundColor = "rgba(255,255,255,.55)";
      dot.setAttribute("aria-label", `ดูประกาศภาพที่ ${index + 1}`);
      dot.addEventListener("click", () => show(index));
      dots.push(dot);
      dotsWrap.appendChild(dot);
    });
    slider.appendChild(dotsWrap);

    const view = doc.defaultView;
    if (view) {
      let timer = view.setInterval(() => show(activeIndex + 1), 5000);
      (slider as HTMLElement & { __ypTimer?: number }).__ypTimer = timer;
      const pause = () => { view.clearInterval(timer); };
      const resume = () => { view.clearInterval(timer); timer = view.setInterval(() => show(activeIndex + 1), 5000); };
      slider.addEventListener("mouseenter", pause);
      slider.addEventListener("mouseleave", resume);
      slider.addEventListener("focusin", pause);
      slider.addEventListener("focusout", resume);
    }
  }
  show(0);
  return slider;
}

function renderHomeAnnouncement(doc: Document, items: HomeNews[], selectedYear = "") {
  const announcements = items
    .filter((item) => item.visible !== false && !!selectedYear && item.type !== "กิจกรรม"
      && (item.academicYear || selectedYear) === selectedYear
      && !!resolvePublicImageUrl(item.coverImage, doc))
    .sort((a, b) => (b.eventDate || "").localeCompare(a.eventDate || ""));
  const desktopSlides = doc.querySelector<HTMLElement>("#hero-slides");
  const mobileCard = doc.querySelector<HTMLElement>("main#top > section[aria-label='แบนเนอร์ประชาสัมพันธ์'] > div.rounded-xl");
  if (announcements.length === 0) {
    // Never leave the old static/demo banner visible when there is no published announcement.
    if (desktopSlides) {
      const previous = desktopSlides.querySelector<HTMLElement>("[data-yp-announcement-slider]") as (HTMLElement & { __ypTimer?: number }) | null;
      if (previous?.__ypTimer && doc.defaultView) doc.defaultView.clearInterval(previous.__ypTimer);
      desktopSlides.replaceChildren();
      desktopSlides.style.display = "none";
      desktopSlides.style.visibility = "hidden";
    }
    mobileCard?.querySelector("img")?.remove();
    mobileCard?.querySelector("[data-yp-announcement-slider]")?.remove();
    return;
  }
  if (desktopSlides) {
    const previous = desktopSlides.querySelector<HTMLElement>("[data-yp-announcement-slider]") as (HTMLElement & { __ypTimer?: number }) | null;
    if (previous?.__ypTimer && doc.defaultView) doc.defaultView.clearInterval(previous.__ypTimer);
    // Keep the original Stitch hero width (1200px); 1600x600 is the
    // recommended source-image size, not the rendered website width.
    const heroSection = desktopSlides.closest<HTMLElement>("section");
    if (heroSection) {
      heroSection.style.maxWidth = "none";
      heroSection.style.width = "100%";
    }
    const heroFrame = desktopSlides.parentElement as HTMLElement | null;
    if (heroFrame) {
      heroFrame.style.width = "100%";
      heroFrame.style.maxWidth = "none";
      heroFrame.style.overflow = "hidden";
    }
    desktopSlides.className = "relative w-full";
    desktopSlides.style.display = "block";
    desktopSlides.style.visibility = "visible";
    desktopSlides.style.minHeight = "0";
    desktopSlides.style.height = "auto";
    desktopSlides.style.gridTemplateColumns = "none";
    desktopSlides.replaceChildren(createAnnouncementSlider(doc, announcements, "aspect-[8/3]"));
    const banner = desktopSlides.querySelector<HTMLElement>("[data-yp-announcement-slider]");
    if (banner) {
      banner.style.width = "100%";
      banner.style.aspectRatio = "8 / 3";
      banner.style.height = "auto";
      banner.style.maxHeight = "none";
    }
    heroSection?.querySelectorAll<HTMLElement>(".slide-dot, button[onclick*='prevSlide'], button[onclick*='nextSlide'], button[onclick*='showSlide']").forEach((button) => button.remove());
  }

  if (mobileCard) {
    mobileCard.style.display = "block";
    const previous = mobileCard.querySelector<HTMLElement>("[data-yp-announcement-slider]") as (HTMLElement & { __ypTimer?: number }) | null;
    if (previous?.__ypTimer && doc.defaultView) doc.defaultView.clearInterval(previous.__ypTimer);
    mobileCard.replaceChildren(createAnnouncementSlider(doc, announcements, "aspect-[8/3]"));
  }
}

function setAnimatedProgress(doc: Document, bar: HTMLElement, progress: number) {
  if (!doc.getElementById("yp-progress-motion-style")) {
    const style = doc.createElement("style");
    style.id = "yp-progress-motion-style";
    style.textContent = `
      @keyframes ypProgressShimmer {
        from { transform: translateX(-110%); }
        to { transform: translateX(245%); }
      }
      @keyframes ypPolicyCardEnter {
        from { opacity: 0; transform: translateY(12px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .yp-progress-wave {
        position: relative;
        overflow: hidden;
        background: #94007D !important;
        transition: width .9s cubic-bezier(.22,.75,.25,1);
      }
      .yp-progress-wave::after {
        content: "";
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: 45%;
        pointer-events: none;
        background: linear-gradient(110deg,transparent 0%,rgba(255,255,255,.05) 25%,rgba(255,255,255,.5) 50%,rgba(255,255,255,.05) 75%,transparent 100%);
        animation: ypProgressShimmer 2.8s linear infinite;
      }
      .yp-policy-card-enter {
        animation: ypPolicyCardEnter .52s cubic-bezier(.22,1,.36,1) both;
      }
      @media(prefers-reduced-motion:reduce) {
        .yp-progress-wave, .yp-policy-card-enter { animation: none; transition: none; }
        .yp-progress-wave::after { animation: none; }
      }`;
    doc.head.appendChild(style);
  }
  bar.classList.add("yp-progress-wave");
  bar.style.width = Math.max(0, Math.min(100, progress)) + "%";
}

function renderHomeAnnualActivities(doc: Document, policyRows: PublicRow[], selectedYear = "") {
  const visible = policyRows
    .filter((row) => !!selectedYear && row.visible !== false && !!String(row.title || "").trim() && (!row.academicYear || String(row.academicYear) === selectedYear))
    .sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")));
  const section = doc.querySelector<HTMLElement>("section#projects");
  if (!section) return;
  const heading = section.querySelector<HTMLElement>("h2");
  if (heading) heading.textContent = `นโยบายและแผนงาน ปีการศึกษา ${selectedYear}`;
  const grid = section.querySelector<HTMLElement>(".grid") || section;
  const template = grid.querySelector<HTMLElement>("article");
  if (!template) return;
  grid.querySelectorAll("[data-yp-dynamic-annual-activity], [data-yp-annual-activity-empty]").forEach((node) => node.remove());
  Array.from(grid.querySelectorAll<HTMLElement>("article")).forEach((node) => {
    if (node !== template) node.remove();
  });
  template.style.display = "none";

  if (!visible.length) {
    let empty = grid.querySelector<HTMLElement>("[data-yp-annual-activity-empty]");
    if (!empty) {
      empty = doc.createElement("p");
      empty.dataset.ypAnnualActivityEmpty = "true";
      empty.className = "rounded-xl border border-dashed border-light-outline-variant p-6 text-center text-sm text-light-on-surface-variant";
      grid.appendChild(empty);
    }
    empty.textContent = "ยังไม่มีนโยบายหรือแผนงานที่เผยแพร่ในปีการศึกษานี้";
    return;
  }

  visible.forEach((item) => {
    const card = template.cloneNode(true) as HTMLElement;
    card.removeAttribute("aria-hidden");
    card.dataset.ypDynamicAnnualActivity = "true";
    card.style.display = "";
    const image = card.querySelector<HTMLImageElement>("img");
    const imageUrl = resolvePublicImageUrl(String(item.coverImage || ""), doc);
    if (image && imageUrl) {
      image.src = imageUrl;
      image.alt = item.title || "ภาพประกอบนโยบายและแผนงาน";
      image.removeAttribute("srcset");
      image.className = "w-24 h-24 rounded-lg object-cover shrink-0";
    } else {
      image?.remove();
    }
    const badge = card.querySelector<HTMLElement>(".badge-status") || card.querySelector<HTMLElement>("span");
    if (badge && item.status) badge.textContent = String(item.status);
    else badge?.remove();
    const title = card.querySelector<HTMLElement>("h3");
    if (title) title.textContent = item.title || "";
    const paragraph = card.querySelector<HTMLElement>("p");
    if (paragraph) {
      const details = [item.description, item.owner ? "ฝ่ายรับผิดชอบ: " + item.owner : ""].filter(Boolean);
      paragraph.textContent = details.join(" • ");
    }
    const progress = Math.max(0, Math.min(100, Number(item.progress) || 0));
    const progressBar = card.querySelector<HTMLElement>(".h-full");
    if (progressBar) setAnimatedProgress(doc, progressBar, progress);
    const progressText = Array.from(card.querySelectorAll<HTMLElement>("span")).find((node) => /ความคืบหน้า|\d+%/.test(node.textContent || ""));
    if (progressText) progressText.textContent = progress + "%";
    card.querySelector("footer")?.remove();
    card.querySelector("a[href],button")?.remove();
    grid.appendChild(card);
  });
}


type FaqCategoryRow = { id: string; title: string; sortOrder: number };

function renderFaq(doc: Document, rows: PublicRow[], categories: FaqCategoryRow[]) {
 const template = doc.querySelector<HTMLElement>("main details");
 const section = template?.parentElement;
 if (!template || !section) return;
 const state = doc as Document & { __ypFaqCategory?: string; __ypFaqOpenId?: string };
 const categoryFor = (row: PublicRow) => {
  const value = String((row as PublicRow & { category?: string }).category || "").trim();
  return categories.find(category => category.id === value || category.title === value)?.title || value || "ทั่วไป";
 };
 const categoryNames = Array.from(new Set([
  ...categories.sort((a,b)=>a.sortOrder-b.sortOrder).map(category=>category.title),
  ...rows.map(categoryFor),
 ])).filter(name => !!name && name !== "ทั้งหมด");
 const selected = categoryNames.includes(state.__ypFaqCategory || "") ? state.__ypFaqCategory! : "ทั้งหมด";
 state.__ypFaqCategory = selected;
 let tabs = section.querySelector<HTMLElement>("[data-yp-faq-categories]");
 if (!tabs) {
  tabs = doc.createElement("div");
  tabs.dataset.ypFaqCategories = "true";
  tabs.className = "mb-4 flex flex-nowrap gap-2 overflow-x-auto pb-2";
  section.insertBefore(tabs, template);
 }
 let list = section.querySelector<HTMLElement>("[data-yp-faq-list]");
 if (!list) {
  list = doc.createElement("div");
  list.dataset.ypFaqList = "true";
  list.className = "flex flex-col gap-3";
  template.insertAdjacentElement("afterend", list);
 }
 section.querySelectorAll("details").forEach(item => {
  if (item !== template && !item.closest("[data-yp-faq-list]")) item.remove();
 });
 template.style.display = "none";
 tabs.replaceChildren();
 ["ทั้งหมด", ...categoryNames].forEach(name => {
  const button = doc.createElement("button");
  button.type = "button";
  button.textContent = name;
  button.setAttribute("aria-pressed", String(name === selected));
  button.className = "shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold";
  button.style.borderColor = name === selected ? "#94007D" : "#eaddea";
  button.style.background = name === selected ? "#94007D" : "#FFFFFF";
  button.style.color = name === selected ? "#FFFFFF" : "#55465b";
  button.addEventListener("click", () => {
   state.__ypFaqCategory = name;
   state.__ypFaqOpenId = undefined;
   renderFaq(doc, rows, categories);
  });
  tabs!.appendChild(button);
 });
 const visibleRows = rows
  .filter(row => row.visible !== false && (selected === "ทั้งหมด" || categoryFor(row) === selected))
  .sort((a,b)=>(Number(a.sortOrder)||0)-(Number(b.sortOrder)||0));
 list.replaceChildren();
 if (!visibleRows.length) {
  const empty = doc.createElement("p");
  empty.className = "rounded-xl border border-dashed border-[#dfd0e1] bg-white p-6 text-center text-sm text-[#817584]";
  empty.textContent = rows.length ? "ยังไม่มีคำถามในหมวดหมู่นี้" : "ยังไม่มีคำถามที่เผยแพร่ในขณะนี้";
  list.appendChild(empty);
  return;
 }
 visibleRows.forEach(row => {
  const item = template.cloneNode(true) as HTMLDetailsElement;
  item.removeAttribute("aria-hidden");
  item.style.display = "";
  item.removeAttribute("open");
  item.dataset.ypFaqRow = "true";
  item.dataset.ypFaqId = row.id;
  item.style.overflow = "hidden";
  item.style.transition = "border-color 220ms ease, box-shadow 220ms ease";
  const summary = item.querySelector("summary");
  const textSpan = summary?.querySelector<HTMLElement>("span:not(.material-symbols-outlined)");
  if (textSpan) textSpan.textContent = String(row.question || row.title || "คำถาม");
  else if (summary) summary.textContent = String(row.question || row.title || "คำถาม");
  let answer = item.querySelector<HTMLElement>("p");
  if (!answer) {
   answer = doc.createElement("p");
   item.appendChild(answer);
  }
  answer.textContent = String(row.answer || row.description || "");
  answer.style.whiteSpace = "pre-line";
  answer.style.overflow = "hidden";
  answer.style.maxHeight = "0px";
  answer.style.opacity = "0";
  answer.style.transition = "max-height 360ms cubic-bezier(.2,.75,.25,1), opacity 240ms ease";
  answer.style.willChange = "max-height, opacity";
  const icon = summary?.querySelector<HTMLElement>(".material-symbols-outlined");
  if (icon) {
   icon.style.display = "inline-block";
   icon.style.transition = "transform 300ms ease";
   icon.style.transform = "rotate(0deg)";
  }
  if (summary) {
   summary.setAttribute("role", "button");
   summary.setAttribute("aria-expanded", "false");
   summary.style.cursor = "pointer";
   summary.addEventListener("click", event => {
    event.preventDefault();
    const opening = state.__ypFaqOpenId !== row.id;
    list!.querySelectorAll<HTMLDetailsElement>("[data-yp-faq-row]").forEach(other => {
     if (other.dataset.ypFaqId === row.id) return;
     const otherSummary = other.querySelector("summary");
     const otherAnswer = other.querySelector<HTMLElement>("p");
     const otherIcon = otherSummary?.querySelector<HTMLElement>(".material-symbols-outlined");
     otherSummary?.setAttribute("aria-expanded", "false");
     if (otherAnswer) {
      // Keep the <details> open until its answer has slid closed; otherwise
      // the browser's native closed state hides the panel before it can animate.
      otherAnswer.style.maxHeight = otherAnswer.scrollHeight + "px";
      otherAnswer.style.opacity = "1";
      requestAnimationFrame(() => {
       otherAnswer.style.maxHeight = "0px";
       otherAnswer.style.opacity = "0";
      });
      otherAnswer.addEventListener("transitionend", event => {
       if (event.propertyName === "max-height" && otherAnswer.style.maxHeight === "0px") other.open = false;
      }, { once: true });
     } else {
      other.open = false;
     }
     if (otherIcon) otherIcon.style.transform = "rotate(0deg)";
     other.style.borderColor = "#eaddea";
     other.style.boxShadow = "none";
    });
    if (!opening) {
     state.__ypFaqOpenId = undefined;
     summary.setAttribute("aria-expanded", "false");
     answer!.style.maxHeight = answer!.scrollHeight + "px";
     answer!.style.opacity = "1";
     requestAnimationFrame(() => {
      answer!.style.maxHeight = "0px";
      answer!.style.opacity = "0";
     });
     answer!.addEventListener("transitionend", event => {
      if (event.propertyName === "max-height" && answer!.style.maxHeight === "0px") item.open = false;
     }, { once: true });
     if (icon) icon.style.transform = "rotate(0deg)";
     item.style.borderColor = "#eaddea";
     item.style.boxShadow = "none";
     return;
    }
    state.__ypFaqOpenId = row.id;
    item.open = true;
    summary.setAttribute("aria-expanded", "true");
    answer!.style.maxHeight = "0px";
    answer!.style.opacity = "0";
    requestAnimationFrame(() => {
     answer!.style.maxHeight = answer!.scrollHeight + "px";
     answer!.style.opacity = "1";
    });
    if (icon) icon.style.transform = "rotate(180deg)";
    item.style.borderColor = "#d9a4d0";
    item.style.boxShadow = "0 8px 24px rgba(148,0,125,.08)";
   });
  }
  item.open = false;
  list!.appendChild(item);
 });
}
function updateVotingAuthUI(doc: Document, user: User | null) {
 const status = doc.getElementById("voter-auth-status");
 const button = doc.getElementById("voter-signin-btn") as HTMLButtonElement | null;
 if (status) {
  status.textContent = user?.email
   ? (user.emailVerified && user.email.toLowerCase().endsWith("@yantakao.ac.th") ? "เข้าสู่ระบบแล้ว: " + user.email : "บัญชีนี้ไม่ใช่อีเมลโรงเรียนที่ได้รับอนุญาต")
   : "กรุณาเข้าสู่ระบบด้วยอีเมลโรงเรียน";
 }
 if (button) button.textContent = user ? "ออกจากระบบ" : "เข้าสู่ระบบด้วย Google";
}

function showSchoolEmailRequiredModal(doc:Document,user:User){
 const state=doc as Document & {__ypSchoolEmailModal?:HTMLElement;__ypSchoolEmailLoginPending?:boolean};
 const email=(user.email||"").toLowerCase();
 if(user.emailVerified&&email.endsWith("@yantakao.ac.th")){state.__ypSchoolEmailModal?.remove();state.__ypSchoolEmailModal=undefined;return;}
 if(state.__ypSchoolEmailModal)return;
 const overlay=doc.createElement("div");
 overlay.setAttribute("role","presentation");
 overlay.style.cssText="position:fixed;inset:0;z-index:2147483601;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(22,12,32,.72);backdrop-filter:blur(7px)";
 const panel=doc.createElement("section");
 panel.setAttribute("role","alertdialog");panel.setAttribute("aria-modal","true");
 panel.style.cssText="width:min(100%,480px);border:1px solid #f0d5e9;border-radius:24px;background:#fff;padding:clamp(24px,5vw,34px);box-shadow:0 24px 90px rgba(20,8,30,.34);font-family:sans-serif;text-align:center";
 const icon=doc.createElement("div");icon.textContent="!";icon.style.cssText="width:54px;height:54px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:#fff0f8;color:#94007D;font-size:32px;font-weight:800";
 const title=doc.createElement("h2");title.textContent="กรุณาเข้าสู่ระบบด้วยอีเมลโรงเรียน";title.style.cssText="margin:0 0 12px;color:#211C8A;font-size:21px;font-weight:800;line-height:1.45";
 const message=doc.createElement("p");message.textContent="ขณะนี้คุณเข้าสู่ระบบด้วยอีเมลอื่นที่ไม่ใช่อีเมลโรงเรียน โปรดเข้าสู่ระบบใหม่ด้วยบัญชี Google ที่ลงท้ายด้วย @yantakao.ac.th และต้องเป็นบัญชีที่ยืนยันอีเมลแล้ว";message.style.cssText="margin:0;color:#55465b;font-size:14px;line-height:1.9;overflow-wrap:anywhere";
 const current=doc.createElement("p");current.textContent="บัญชีที่ใช้อยู่: "+(user.email||"ไม่พบอีเมล");current.style.cssText="margin:12px 0 0;color:#94007D;font-size:13px;font-weight:700;overflow-wrap:anywhere";
 const error=doc.createElement("p");error.setAttribute("role","status");error.style.cssText="min-height:20px;margin:10px 0 0;color:#b42318;font-size:13px";
 const login=doc.createElement("button");login.type="button";login.textContent="เข้าสู่ระบบด้วยอีเมลโรงเรียน";login.style.cssText="width:100%;min-height:48px;margin-top:20px;padding:12px 18px;border:0;border-radius:999px;background:linear-gradient(135deg,#a00083,#6e168f);color:#fff;font-size:14px;font-weight:800;cursor:pointer";
 login.addEventListener("click",async()=>{
  if(state.__ypSchoolEmailLoginPending||!auth)return;
  state.__ypSchoolEmailLoginPending=true;login.disabled=true;login.textContent="กำลังเข้าสู่ระบบ...";
  try{
   if(auth.currentUser)await signOut(auth);
   const credential=await signInWithPopup(auth,googleProvider);
   const nextEmail=(credential.user.email||"").toLowerCase();
   if(!credential.user.emailVerified||!nextEmail.endsWith("@yantakao.ac.th")){
    await signOut(auth);
    error.textContent="บัญชีที่เลือกยังไม่ใช่อีเมลโรงเรียนที่ได้รับอนุญาต กรุณาลองอีกครั้ง";
    login.textContent="ลองเข้าสู่ระบบอีกครั้ง";
   }else{overlay.remove();state.__ypSchoolEmailModal=undefined;}
  }catch(e){error.textContent=e instanceof Error?e.message:"เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง";login.textContent="ลองเข้าสู่ระบบอีกครั้ง";}
  finally{state.__ypSchoolEmailLoginPending=false;login.disabled=false;}
 });
 panel.append(icon,title,message,current,error,login);overlay.appendChild(panel);doc.body.appendChild(overlay);state.__ypSchoolEmailModal=overlay;login.focus();
}

function parseClientPollDate(value: unknown): number | null {
 if (value && typeof value === "object" && "toMillis" in value && typeof (value as {toMillis?:unknown}).toMillis === "function") return (value as {toMillis:()=>number}).toMillis();
 if (value && typeof value === "object" && "toDate" in value && typeof (value as {toDate?:unknown}).toDate === "function") { const date=(value as {toDate:()=>Date}).toDate(); return Number.isNaN(date.getTime())?null:date.getTime(); }
 if (typeof value !== "string" || !value.trim()) return null;
 const raw = value.trim();
 const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
 const normalized = hasTimezone ? raw : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) ? raw + ":00+07:00" : raw;
 const date = new Date(normalized);
 return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function showVotingModal(doc: Document, options: { title: string; message: string; confirmText: string; cancelText?: string; highlightMessage?: boolean; }): Promise<boolean> {
 return new Promise((resolve) => {
  const overlay = doc.createElement("div");
  overlay.setAttribute("role", "presentation");
  overlay.style.cssText = "position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(22,12,32,.68);backdrop-filter:blur(7px)";
  const panel = doc.createElement("section");
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "yp-voting-modal-title");
  panel.style.cssText = "width:min(100%,520px);max-height:90vh;overflow:auto;border:1px solid #f0d5e9;border-radius:26px;background:#fff;padding:clamp(24px,5vw,36px);box-shadow:0 24px 90px rgba(20,8,30,.34);font-family:sans-serif;text-align:center";
  const icon = doc.createElement("div"); icon.textContent = "!"; icon.setAttribute("aria-hidden", "true");
  icon.style.cssText = "width:58px;height:58px;margin:0 auto 16px;border-radius:50%;display:grid;place-items:center;background:#fff0f8;color:#94007D;font-size:34px;font-weight:800;border:1px solid #f3cce6";
  const title = doc.createElement("h2"); title.id = "yp-voting-modal-title"; title.textContent = options.title;
  title.style.cssText = "margin:0 0 14px;color:#211C8A;font-size:clamp(20px,4vw,25px);font-weight:800;line-height:1.4";
  const message = doc.createElement("div");
  message.style.cssText = "margin:0;color:#4b4050;font-size:15px;line-height:1.9;text-align:left";
  if (options.highlightMessage) {
   const line = doc.createElement("p");
   const addText = (text: string) => line.appendChild(doc.createTextNode(text));
   const addHighlight = (text: string) => {
    const mark = doc.createElement("span"); mark.textContent = text;
    mark.style.cssText = "display:inline;background:#FCE7F6;color:#94007D;font-weight:800;padding:2px 5px;border-radius:6px;box-decoration-break:clone;-webkit-box-decoration-break:clone";
    line.appendChild(mark);
   };
   addText("ระบบจะตรวจสอบสิทธิ์ผ่าน ");
   addHighlight("อีเมลของโรงเรียนเท่านั้น");
   addText(" เพื่อป้องกันการลงคะแนนซ้ำ ระบบจะ ");
   addHighlight("ไม่เปิดเผยตัวตนหรือคำตอบรายบุคคลต่อสาธารณะ");
   addText(" โปรดตรวจสอบตัวเลือกให้ถูกต้อง เพราะเมื่อส่งคะแนนแล้ว ");
   addHighlight("จะไม่สามารถแก้ไขได้");
   message.appendChild(line);
  } else {
   message.textContent = options.message;
  }
  const actions = doc.createElement("div"); actions.style.cssText = "display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:26px";
  const finish = (confirmed: boolean) => { overlay.remove(); resolve(confirmed); };
  if (options.cancelText) { const cancel = doc.createElement("button"); cancel.type = "button"; cancel.textContent = options.cancelText;
   cancel.style.cssText = "min-height:46px;padding:11px 20px;border:1px solid #dfd3e2;border-radius:999px;background:#fff;color:#51445a;font-size:14px;font-weight:700;cursor:pointer";
   cancel.addEventListener("click", () => finish(false)); actions.appendChild(cancel); }
  const confirm = doc.createElement("button"); confirm.type = "button"; confirm.textContent = options.confirmText;
  confirm.style.cssText = "min-height:46px;padding:11px 24px;border:0;border-radius:999px;background:linear-gradient(135deg,#a00083,#6e168f);color:#fff;font-size:14px;font-weight:800;box-shadow:0 7px 20px rgba(148,0,125,.24);cursor:pointer";
  confirm.addEventListener("click", () => finish(true)); actions.appendChild(confirm);
  panel.append(icon, title, message, actions); overlay.appendChild(panel); doc.body.appendChild(overlay); confirm.focus();
 });
}

function showVotingPrivacyNotice(doc: Document) {
 const state = doc.documentElement.dataset;
 if (state.ypVotingNoticeShown === "true") return;
 state.ypVotingNoticeShown = "true";
 void showVotingModal(doc, {
  title: "โปรดอ่านก่อนใช้สิทธิ์ลงคะแนน",
  message: "ระบบตรวจสอบสิทธิ์จากรายชื่อผู้มีสิทธิ์ที่ผู้ดูแลอนุมัติรายหัวข้อ เพื่อป้องกันการลงคะแนนซ้ำ ระบบจะแยกข้อมูลการใช้สิทธิ์ออกจากตัวเลือกและไม่เปิดเผยคำตอบรายบุคคลต่อสาธารณะ โปรดตรวจสอบตัวเลือกให้ถูกต้อง เพราะเมื่อส่งคะแนนแล้วจะไม่สามารถแก้ไขได้",
  highlightMessage: true,
  confirmText: "รับทราบและดำเนินการต่อ",
 });
}
function renderVotingHub(doc:Document,polls:PublicRow[],activeAcademicYear=""){
 showVotingPrivacyNotice(doc);
 const main=doc.querySelector("main");if(!main)return;
 const state=doc as Document & {__ypSelectedPollId?:string;__ypVotingPolls?:PublicRow[];__ypVotingView?:"list"|"detail"};
 let hub=doc.querySelector<HTMLElement>("[data-yp-voting-hub]");
 if(!hub||hub.parentElement!==main){
  hub?.remove();
  hub=doc.createElement("section");
  hub.dataset.ypVotingHub="true";
  hub.className="mb-8 grid gap-4";
  const heading=doc.createElement("h2");
  heading.dataset.ypVotingHeading="true";
  heading.className="text-xl font-bold text-[#211C8A]";
  heading.textContent="เลือกหัวข้อที่ต้องการโหวต";
  const back=doc.createElement("button");
  back.type="button";
  back.dataset.ypVotingBack="true";
  back.textContent="← กลับไปเลือกหัวข้อ";
  back.className="w-fit rounded-full border px-4 py-2 text-sm font-semibold";
  back.style.cssText="display:none;border-color:#eaddea;color:#94007D;background:#fff";
  back.addEventListener("click",()=>{
   state.__ypVotingView="list";
   state.__ypSelectedPollId=undefined;
   renderVotingHub(doc,state.__ypVotingPolls||[],activeAcademicYear);
  });
  const cards=doc.createElement("div");
  cards.dataset.ypVotingCards="true";
  cards.className="grid gap-3 md:grid-cols-2";
  hub.append(heading,back,cards);
  const ballotSection=main.querySelector("#vote-form")?.closest("section") as HTMLElement|null;
  const resultsPanel=main.querySelector("#vote-results-list")?.closest("aside") as HTMLElement|null;
  const detailGrid=ballotSection?.parentElement;
  // Desktop keeps ballot + results in one grid; mobile renders them as siblings.
  // Mark the complete detail area so the old ballot/results cannot remain visible
  // underneath the poll chooser.
  if(detailGrid && detailGrid!==main && detailGrid.classList.contains("grid") && resultsPanel && resultsPanel.parentElement===detailGrid){
   detailGrid.dataset.ypVotingDetail="true";
  }else{
   if(ballotSection)ballotSection.dataset.ypVotingSection="true";
   if(resultsPanel)resultsPanel.dataset.ypVotingSection="true";
  }

  // Keep the complete page heading/authentication block and privacy notice
  // above the poll chooser on both desktop and mobile templates.
  // Walk from the H1 to its direct child of this iframe's main element;
  // parent-window instanceof HTMLElement checks do not work across realms.
  const pageTitle=main.querySelector("h1");
  let titleBlock:Element|null=pageTitle;
  while(titleBlock && titleBlock.parentElement!==main) titleBlock=titleBlock.parentElement;
  const privacyNotice=titleBlock?.nextElementSibling;
  if(privacyNotice && privacyNotice!==hub){
   main.insertBefore(hub,privacyNotice.nextSibling);
  }else if(titleBlock){
   main.insertBefore(hub,titleBlock.nextSibling);
  }else{
   main.insertBefore(hub,main.firstChild);
  }
 }
 const cards=hub.querySelector<HTMLElement>("[data-yp-voting-cards]")!;
 const heading=hub.querySelector<HTMLElement>("[data-yp-voting-heading]");
 const back=hub.querySelector<HTMLButtonElement>("[data-yp-voting-back]");
 const ballotSection=main.querySelector("#vote-form")?.closest("section") as HTMLElement|null;
 const resultsPanel=main.querySelector("#vote-results-list")?.closest("aside") as HTMLElement|null;
 const detailGrid=main.querySelector<HTMLElement>("[data-yp-voting-detail]");
 const detailViews=detailGrid ? [detailGrid] : [
  main.querySelector<HTMLElement>("[data-yp-voting-section]") || ballotSection,
  resultsPanel,
 ].filter((element): element is HTMLElement=>!!element);
 if(!polls.some(p=>p.id===state.__ypSelectedPollId)){
  state.__ypSelectedPollId=undefined;
  state.__ypVotingView="list";
 }
 state.__ypVotingView=state.__ypVotingView==="detail"&&state.__ypSelectedPollId?"detail":"list";
 state.__ypVotingPolls=polls;
 const isDetail=state.__ypVotingView==="detail";
 cards.replaceChildren();
 cards.style.display=isDetail?"none":"grid";
 if(heading)heading.style.display=isDetail?"none":"block";
 if(back)back.style.display=isDetail?"inline-flex":"none";
 detailViews.forEach(view=>{view.style.display=isDetail?"":"none";});
 polls.forEach(poll=>{
  const card=doc.createElement("button");
  card.type="button";
  card.className="rounded-2xl border p-5 text-left transition-colors";
  card.style.cssText="border-color:#eaddea;background:#fff";
  card.addEventListener("mouseenter",()=>{card.style.borderColor="#94007D";card.style.background="#fff5fb";});
  card.addEventListener("mouseleave",()=>{card.style.borderColor="#eaddea";card.style.background="#fff";});
  const title=doc.createElement("strong");
  title.className="block text-2xl md:text-3xl font-extrabold leading-snug tracking-tight text-[#211C8A]";
  title.textContent=poll.title||"หัวข้อโหวต";
  const desc=doc.createElement("span");
  desc.className="mt-2 block text-sm text-[#756879]";
  desc.textContent=poll.description||"ร่วมแสดงความคิดเห็นผ่านการลงคะแนน";
  const year=doc.createElement("span");
  year.className="mt-3 block text-xs text-[#817584]";
  year.textContent="ปีการศึกษา "+(poll.academicYear||activeAcademicYear||"");
  const action=doc.createElement("span");
  action.className="mt-4 block text-sm font-semibold";
  action.style.color="#94007D";
  action.textContent="ดูรายละเอียดและร่วมลงคะแนน →";
  card.append(title,desc,year,action);
  card.addEventListener("click",()=>{
   state.__ypSelectedPollId=poll.id;
   state.__ypVotingView="detail";
   renderVotingHub(doc,state.__ypVotingPolls||[],activeAcademicYear);
  });
  cards.appendChild(card);
 });
 if(!polls.length){
  const empty=doc.createElement("p");
  empty.className="rounded-xl border border-dashed p-5 text-sm text-[#817584]";
  empty.textContent="ขณะนี้ยังไม่มีหัวข้อที่เปิดรับโหวต";
  cards.appendChild(empty);
 }
 if(isDetail)renderActivePoll(doc,polls.find(p=>p.id===state.__ypSelectedPollId));
}

function renderActivePoll(doc:Document,poll:PublicRow|undefined){
 const form=doc.getElementById("vote-form") as HTMLElement|null;
 const ballotSection=form?.closest("section") as HTMLElement|null;
 const heading=doc.getElementById("active-poll-title")||ballotSection?.querySelector<HTMLElement>("h2")||form?.querySelector<HTMLElement>("h2")||null;
 const description=doc.getElementById("active-poll-description")||heading?.parentElement?.querySelector<HTMLElement>("p")||null;
 const button=doc.getElementById("submit-vote-btn") as HTMLButtonElement|null;
 const message=doc.getElementById("vote-status-msg");
 const status=doc.getElementById("poll-status");
 const endAt=doc.getElementById("poll-end-at");
 const totalNode=doc.getElementById("total-votes");
 const results=doc.getElementById("vote-results-list");
 const authButton=doc.getElementById("voter-signin-btn") as HTMLButtonElement|null;
 if(authButton) authButton.onclick=async()=>{
  if(!auth)return;
  try{if(auth.currentUser)await signOut(auth);else await signInWithPopup(auth,googleProvider);}
  catch(error){if(message)message.textContent=error instanceof Error?error.message:"เข้าสู่ระบบไม่สำเร็จ";}
 };
 if(!poll){
  if(heading)heading.textContent="ขณะนี้ยังไม่มีหัวข้อที่เปิดรับโหวต";
  if(description)description.textContent="โปรดติดตามประกาศจากสภานักเรียน";
  if(form)form.querySelectorAll("label.vote-option").forEach(x=>x.remove());
  if(button){button.disabled=true;button.textContent="ยังไม่เปิดรับโหวต";button.onclick=null;}
  if(message)message.textContent="ขณะนี้ยังไม่มีหัวข้อที่เปิดรับโหวต";
  if(status)status.textContent="ยังไม่มีหัวข้อเปิดรับ";
  if(endAt)endAt.textContent="";
  if(totalNode)totalNode.textContent="0 คนโหวต";
  results?.replaceChildren();
  updateVotingAuthUI(doc,auth?.currentUser||null);
  return;
 }
 if(heading)heading.textContent=poll.title||"หัวข้อโหวต";
 if(description)description.textContent=poll.description||"กรุณาเลือก 1 ตัวเลือกที่ต้องการ";
 const options=Array.isArray(poll.options)?poll.options:[];
 const voteUiState=doc as Document & {__ypSelectedVoteOptions?:Record<string,number>};
 if(form){
  form.querySelectorAll("label.vote-option").forEach(x=>x.remove());
  const submitRow=form.querySelector<HTMLElement>("[data-vote-submit-row],div.pt-gutter-sm");
  options.forEach((option,index)=>{
   const label=doc.createElement("label");label.className="vote-option cursor-pointer rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex items-center gap-gutter-md hover:border-light-primary transition-colors";
   const radio=doc.createElement("input");radio.type="radio";radio.name="poll_theme";radio.value=String(index);radio.className="w-5 h-5 text-light-primary focus:ring-light-primary";radio.checked=voteUiState.__ypSelectedVoteOptions?.[poll.id]===index;radio.addEventListener("change",()=>{voteUiState.__ypSelectedVoteOptions={...(voteUiState.__ypSelectedVoteOptions||{}),[poll.id]:index};});
   const span=doc.createElement("span");span.className="font-title text-title-md text-light-on-surface";span.textContent=(index+1)+". "+option;
   label.append(radio,span);if(submitRow)form.insertBefore(label,submitRow);else form.appendChild(label);
  });
 }
 const counts=(poll.counts&&typeof poll.counts==="object"?poll.counts:{}) as Record<string,number>;
 const total=options.reduce((sum,option,index)=>sum+Number(counts[String(index)]??counts[option]??0),0);
 if(totalNode)totalNode.textContent=total.toLocaleString("th-TH")+" คนโหวต";
 if(results){
  results.replaceChildren();
  options.forEach((option,index)=>{
   const count=Number(counts[String(index)]??counts[option]??0),pct=total?Math.round(count/total*100):0;
   const row=doc.createElement("div");row.className="flex flex-col gap-2";
   const label=doc.createElement("div");label.className="flex justify-between gap-3 text-sm";
   const name=doc.createElement("span");name.textContent=(index+1)+". "+option;
   const value=doc.createElement("strong");value.className="shrink-0 font-mono text-[#94007D]";value.textContent=pct+"% ("+count.toLocaleString("th-TH")+")";
   label.append(name,value);
   const track=doc.createElement("div");track.className="h-3 w-full overflow-hidden rounded-full bg-light-surface-container-high";
   const bar=doc.createElement("div");bar.className="h-full rounded-full bg-light-primary";bar.style.width=pct+"%";track.appendChild(bar);
   row.append(label,track);results.appendChild(row);
  });
 }
 const start=parseClientPollDate(poll.startAtTs??poll.startAt),end=parseClientPollDate(poll.endAtTs??poll.endAt),now=Date.now();
 const beforeStart=start!==null&&now<start,afterEnd=end!==null&&now>=end;
 const votingState=doc as Document & {__ypVotedPollKeys?:string[]};
 const voteKey=auth?.currentUser?auth.currentUser.uid+":"+poll.id:"";
 const voteStatusState=doc as Document & {__ypVoteStatusChecked?:string[];__ypVoteStatusPending?:string[];__ypVoteAccessDenied?:string[]};
 const hasVoted=!!voteKey&&!!votingState.__ypVotedPollKeys?.includes(voteKey);
 const notEligible=!!voteKey&&!!voteStatusState.__ypVoteAccessDenied?.includes(voteKey);
 if(voteKey&&auth?.currentUser&&firebaseFunctions&&!voteStatusState.__ypVoteStatusChecked?.includes(voteKey)&&!voteStatusState.__ypVoteStatusPending?.includes(voteKey)){
  voteStatusState.__ypVoteStatusPending=[...(voteStatusState.__ypVoteStatusPending||[]),voteKey];
  const getVoteStatus=httpsCallable<{pollId:string},{hasVoted:boolean}>(firebaseFunctions,"getVoteStatus");
  void getVoteStatus({pollId:poll.id}).then(({data})=>{
   if(data.hasVoted)votingState.__ypVotedPollKeys=Array.from(new Set([...(votingState.__ypVotedPollKeys||[]),voteKey]));
   voteStatusState.__ypVoteAccessDenied=(voteStatusState.__ypVoteAccessDenied||[]).filter(key=>key!==voteKey);
   voteStatusState.__ypVoteStatusChecked=Array.from(new Set([...(voteStatusState.__ypVoteStatusChecked||[]),voteKey]));
   voteStatusState.__ypVoteStatusPending=(voteStatusState.__ypVoteStatusPending||[]).filter(key=>key!==voteKey);
   if((doc as Document & {__ypSelectedPollId?:string}).__ypSelectedPollId===poll.id)renderActivePoll(doc,poll);
  }).catch((cause)=>{
   const code=(cause as {code?:string})?.code||"";
   if(code.includes("permission-denied"))voteStatusState.__ypVoteAccessDenied=Array.from(new Set([...(voteStatusState.__ypVoteAccessDenied||[]),voteKey]));
   voteStatusState.__ypVoteStatusChecked=Array.from(new Set([...(voteStatusState.__ypVoteStatusChecked||[]),voteKey]));
   voteStatusState.__ypVoteStatusPending=(voteStatusState.__ypVoteStatusPending||[]).filter(key=>key!==voteKey);
   if((doc as Document & {__ypSelectedPollId?:string}).__ypSelectedPollId===poll.id)renderActivePoll(doc,poll);
  });
 }
 if(status)status.textContent=beforeStart?"ยังไม่ถึงเวลาเปิดรับ":afterEnd?"ปิดรับคะแนนแล้ว":"กำลังเปิดรับโหวต";
 if(endAt)endAt.textContent=end===null?"ไม่กำหนดเวลาปิด": "ปิดรับคะแนน: "+new Intl.DateTimeFormat("th-TH",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Bangkok"}).format(new Date(end));
 updateVotingAuthUI(doc,auth?.currentUser||null);
 if(button){
  button.disabled=beforeStart||afterEnd||options.length<3||hasVoted||notEligible;
  button.textContent=hasVoted?"ใช้สิทธิ์แล้ว":notEligible?"ไม่มีสิทธิ์ในหัวข้อนี้":beforeStart?"ยังไม่ถึงเวลาเปิดรับ":afterEnd?"ปิดรับคะแนนแล้ว":"ยืนยันการลงคะแนน";
  button.onclick=async()=>{
   if(!auth||!firebaseApp||!firebaseFunctions){if(message)message.textContent="ระบบยืนยันตัวตนหรือระบบลงคะแนนยังไม่พร้อมใช้งาน";return;}
   const selected=form?.querySelector<HTMLInputElement>('input[name="poll_theme"]:checked');
   if(!selected){if(message)message.textContent="กรุณาเลือกตัวเลือกก่อนยืนยัน";return;}
   const selectedOption=options[Number(selected.value)]||"ตัวเลือกที่เลือก";
   const confirmed=await showVotingModal(doc,{title:"ยืนยันการส่งคะแนน",message:"คุณเลือก: "+selectedOption+" — เมื่อยืนยันส่งคะแนนแล้ว จะไม่สามารถแก้ไขหรือเปลี่ยนคำตอบได้ ต้องการยืนยันหรือไม่?",confirmText:"ยืนยันส่งคะแนน",cancelText:"กลับไปตรวจสอบ"});
   if(!confirmed)return;
   let user=auth.currentUser;
   if(user&&(!user.emailVerified||!/^[^@/\s]+@yantakao\.ac\.th$/i.test(user.email||""))){
    showSchoolEmailRequiredModal(doc,user);
    if(message)message.textContent="ไม่สามารถส่งคะแนนได้ กรุณาเข้าสู่ระบบด้วยอีเมลโรงเรียนที่ยืนยันแล้ว";
    return;
   }
   button.disabled=true;button.textContent="กำลังบันทึกคะแนน...";
   try{
    if(!user)user=(await signInWithPopup(auth,googleProvider)).user;
    const email=(user.email||"").toLowerCase();
    if(!user.emailVerified||!/^[^@/\s]+@yantakao\.ac\.th$/i.test(email)){
     showSchoolEmailRequiredModal(doc,user);
     throw new Error("กรุณาใช้บัญชี Google ของโรงเรียนที่ยืนยันแล้ว (@yantakao.ac.th)");
    }
    if(!db)throw new Error("ระบบฐานข้อมูลยังไม่พร้อมใช้งาน");
    const optionIndex=Number(selected.value);
    const castVote=httpsCallable<{pollId:string;optionIndex:number},{ok:boolean}>(firebaseFunctions,"castVote");
    await castVote({pollId:poll.id,optionIndex});

    // Build the voter key after sign-in so first-time voters are tracked correctly.
    const successfulVoteKey=user.uid+":"+poll.id;
    votingState.__ypVotedPollKeys=Array.from(new Set([...(votingState.__ypVotedPollKeys||[]),successfulVoteKey]));
    voteStatusState.__ypVoteStatusChecked=Array.from(new Set([...(voteStatusState.__ypVoteStatusChecked||[]),successfulVoteKey]));
    voteStatusState.__ypVoteStatusPending=(voteStatusState.__ypVoteStatusPending||[]).filter(key=>key!==successfulVoteKey);

    // Refresh the aggregate poll counts immediately after the Firestore transaction succeeds.
    try {
     if(db){
      const refreshedPoll=await getDoc(firestoreDoc(db,"polls",poll.id));
      if(refreshedPoll.exists()){
       const updatedPoll={...poll,...refreshedPoll.data()} as PublicRow;
       const currentPolls=(doc as Document & {__ypVotingPolls?:PublicRow[]}).__ypVotingPolls||[];
       (doc as Document & {__ypVotingPolls?:PublicRow[]}).__ypVotingPolls=currentPolls.map(item=>item.id===poll.id?updatedPoll:item);
       renderActivePoll(doc,updatedPoll);
      }
     }
    } catch(refreshError) {
     console.warn("Could not refresh poll totals after successful vote:",refreshError);
    }

    if(message)message.textContent="บันทึกคะแนนเรียบร้อยแล้ว ขอบคุณที่ใช้สิทธิ์";
    button.disabled=true;button.textContent="ใช้สิทธิ์แล้ว";
    await showVotingModal(doc,{
     title:"ขอบคุณที่ร่วมลงคะแนน",
     message:"ระบบบันทึกคะแนนของคุณเรียบร้อยแล้ว สามารถตรวจสอบผลคะแนนรวมล่าสุดได้ด้านล่าง",
     confirmText:"ดูผลคะแนน",
    });
   }catch(error){
    const code=(error as {code?:string})?.code||"";
    if(code.includes("already-exists")){votingState.__ypVotedPollKeys=Array.from(new Set([...(votingState.__ypVotedPollKeys||[]),voteKey]));voteStatusState.__ypVoteStatusChecked=Array.from(new Set([...(voteStatusState.__ypVoteStatusChecked||[]),voteKey]));}if(code.includes("permission-denied")){voteStatusState.__ypVoteAccessDenied=Array.from(new Set([...(voteStatusState.__ypVoteAccessDenied||[]),voteKey]));}
    if(message)message.textContent=code.includes("already-exists")?"บัญชีนี้ใช้สิทธิ์ในหัวข้อนี้ไปแล้ว":error instanceof Error?error.message:"บันทึกคะแนนไม่สำเร็จ";
    button.disabled=code.includes("already-exists");button.textContent=code.includes("already-exists")?"ใช้สิทธิ์แล้ว":"ยืนยันการลงคะแนน";
   }
  };
 }
 if(message)message.textContent=hasVoted?"บัญชีนี้ใช้สิทธิ์ในหัวข้อนี้แล้ว":notEligible?"บัญชีนี้ไม่มีรายชื่อผู้มีสิทธิ์ในหัวข้อนี้":auth?.currentUser?"เลือกตัวเลือกที่ต้องการแล้วกดยืนยันคะแนน":"เข้าสู่ระบบด้วยอีเมลโรงเรียนก่อนลงคะแนน";
}

type PublicRow = { id:string; budget?:number|string; dueDate?:string; createdAt?:unknown; updatedAt?:unknown; type?:string; title?:string; question?:string; answer?:string; description?:string; summary?:string; content?:string; coverImage?:string; imageUrl?:string; driveUrl?:string; link?:string; evidenceUrl?:string; eventDate?:string; eventEndDate?:string; startTime?:string; endTime?:string; startAt?:string; endAt?:string; startAtTs?:unknown; endAtTs?:unknown; location?:string; academicYear?:string; academic_year?:string|number; year?:string|number; status?:string; progress?:number; owner?:string; department?:string; metric?:string; photoCount?:number; position?:string; fullName?:string; className?:string; visible?:boolean; options?:string[]; counts?:Record<string,number>; voteCount?:number; category?:string; contentType?:string; sortOrder?:number; };
const publicPageConfig: Record<string,{collection:string;selector:string}> = {
 "project-tracking":{collection:"projects",selector:"article.project-card"},
 "past-activities":{collection:"news",selector:"article"},
 gallery:{collection:"albums",selector:'article[data-component-id="card-gallery"]'},
 policies:{collection:"policies",selector:'article[data-component-id="card-policy"]'},
 achievements:{collection:"achievements",selector:'article[data-component-id="card-achievement"]'},
 calendar:{collection:"events",selector:"aside article"},
 faq:{collection:"faqs",selector:"details"},
};
function publicRowAcademicYear(row: PublicRow, fallback = "") {
 const value = row.academicYear ?? row.academic_year ?? row.year;
 return value === undefined || value === null || value === "" ? fallback : String(value);
}

function isPublicActivityRow(row: PublicRow) {
 const rawType = String(row.type ?? row.category ?? row.contentType ?? "").trim().toLocaleLowerCase("th-TH");
 if (["กิจกรรม", "activity", "activities", "event", "events"].includes(rawType)) return true;
 if (["ประกาศ", "announcement", "announcements", "news"].includes(rawType)) return false;
 return Boolean(row.eventDate || row.eventEndDate || row.startTime || row.endTime);
}

function renderPublicCards(doc:Document,pageKey:string,rows:PublicRow[],availableYears:string[] = [],activeAcademicYear = "") {
 const config=publicPageConfig[pageKey]; if(!config)return;
 const template=doc.querySelector<HTMLElement>(config.selector) || (pageKey==="past-activities" ? doc.querySelector<HTMLElement>("main > section:nth-of-type(2) article") : null); if(!template)return;
 const yearSelect=doc.querySelector<HTMLSelectElement>("#year-select, #past-year-select, [data-yp-year-select], main select[aria-label='เลือกปีการศึกษา']");
 const supportsAcademicYear=["policies","achievements","past-activities","gallery","project-tracking"].includes(pageKey);
 const yearEligibleRows=rows.filter(row=>{
  if(row.visible===false||!String(row.title||row.question||"").trim())return false;
  if(pageKey!=="past-activities")return true;
  if(!isPublicActivityRow(row)||!calendarDate(row.eventDate))return false;
  const status=String(row.status||"").trim().toLocaleLowerCase("th-TH");
  if(["draft","scheduled","upcoming","in-progress","active","กำลังดำเนินการ","ยังไม่เริ่ม","วางแผน"].includes(status))return false;
  const endDate=calendarDate(row.eventEndDate)||calendarDate(row.eventDate);
  return !!endDate&&activityBoundary(endDate,row.endTime,!row.endTime)<new Date();
 });
 const rowAcademicYear=(row:PublicRow)=>{
  const explicit=publicRowAcademicYear(row,"");
  if(/^25\d{2}$/.test(explicit))return explicit;
  if(pageKey==="past-activities"){
   const date=calendarDate(row.eventDate);
   if(date)return String(Number(date.slice(0,4))+543);
  }
  return "";
 };
 const years=supportsAcademicYear?Array.from(new Set(yearEligibleRows.map(rowAcademicYear).filter(year=>/^25\d{2}$/.test(year)))).sort((a,b)=>Number(b)-Number(a)):[];
 let selector=yearSelect;
 if(selector&&!years.length){selector.closest("[data-yp-past-year-wrap]")?.remove();selector.closest("label")?.remove();selector.remove();selector=null;}
 if(!selector&&years.length>0){const host=template.parentElement?.parentElement||template.parentElement;if(host){const wrap=doc.createElement("div");wrap.className="flex flex-wrap items-center justify-start gap-2";selector=doc.createElement("select");selector.dataset.ypYearSelect="true";selector.className="max-w-full rounded-xl border border-[#e7dce8] bg-white px-4 py-2 text-sm font-semibold text-[#211C8A]";wrap.appendChild(selector);host.insertBefore(wrap,template.parentElement);}}
 if(selector&&years.length){
  selector.style.appearance="auto";selector.style.webkitAppearance="menulist";selector.style.backgroundImage="none";selector.style.boxSizing="border-box";
  const current=selector.value,previousActiveYear=selector.dataset.ypActiveYear||"";
  selector.replaceChildren(...years.map(y=>{const option=doc.createElement("option");option.value=y;option.textContent="ปีการศึกษา "+y;return option;}));
  const followActiveYear=!!activeAcademicYear&&previousActiveYear!==activeAcademicYear;
  const preferredYear=followActiveYear?activeAcademicYear:(current||activeAcademicYear);
  selector.value=years.includes(preferredYear)?preferredYear:years[0];
  if(activeAcademicYear)selector.dataset.ypActiveYear=activeAcademicYear;
  selector.setAttribute("aria-label","เลือกปีการศึกษา");
  selector.className="max-w-full appearance-auto rounded-xl border border-[#e7dce8] bg-white px-4 py-2 text-sm font-semibold leading-6 text-[#211C8A]";
  selector.style.minWidth="190px";selector.style.height="42px";selector.style.paddingRight="2.5rem";
  if(!selector.dataset.ypYearBound){selector.dataset.ypYearBound="true";selector.addEventListener("change",()=>renderPublicCards(doc,pageKey,rows,availableYears,activeAcademicYear));}
 }
 if(pageKey==="past-activities"){
  doc.getElementById("past-archive-drawer")?.remove();
  doc.querySelector("[data-yp-year-archive]")?.closest("section")?.remove();
  const heading=doc.getElementById("past-title");
  const headerSection=heading?.closest("section");
  if(headerSection){
   headerSection.style.cssText="display:block;width:100%;height:auto;min-height:0;margin:0!important;padding:0!important;";
   const headingGroup=heading?.parentElement;
   if(headingGroup)headingGroup.style.cssText="display:block;width:100%;min-width:0;margin:0!important;padding:0!important;";
   if(heading)heading.style.cssText="display:block;margin:0!important;padding:0!important;line-height:1.15;";
  }
  if(headerSection&&selector&&years.length>0&&heading){
   let control=headerSection.querySelector<HTMLElement>("[data-yp-past-year-wrap]");
   if(!control){control=doc.createElement("div");control.dataset.ypPastYearWrap="true";}
   control.style.cssText="display:block;position:relative;z-index:10;width:fit-content;max-width:100%;height:auto;min-height:40px;margin:8px 0 0 0!important;padding:0!important;";
   // Keep the year picker directly below the main page title, without a separate label or spacer.
   heading.insertAdjacentElement("afterend",control);
   control.appendChild(selector);
   selector.className="block rounded-xl border border-[#DED3E2] bg-white text-sm font-semibold text-[#211C8A] shadow-sm focus:border-[#8B168F] focus:outline-none focus:ring-2 focus:ring-[#8B168F]/15";
   selector.style.cssText="display:block;visibility:visible;opacity:1;width:152px;max-width:100%;height:40px;box-sizing:border-box;padding:0 26px 0 12px;appearance:none;-webkit-appearance:none;background-color:#fff;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23211C8A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 8px center;background-size:14px 14px;";
  }else if(!years.length){
   headerSection?.querySelector("[data-yp-past-year-wrap]")?.remove();
  }
  const pageMain=doc.querySelector<HTMLElement>("main");if(pageMain){pageMain.style.rowGap="0";pageMain.style.gap="0";}
  const cardsParent=template.parentElement;
  const cardsSection=cardsParent?.closest<HTMLElement>("section");
  if(cardsParent){cardsParent.style.setProperty("margin-top","0","important");cardsParent.style.setProperty("padding-top","0","important");}
  if(cardsSection){cardsSection.style.setProperty("position","relative","important");cardsSection.style.setProperty("z-index","0","important");cardsSection.style.setProperty("margin-top","clamp(16px, 2vw, 32px)","important");cardsSection.style.setProperty("padding-top","0","important");}
  if(headerSection){headerSection.style.setProperty("margin-bottom","0","important");headerSection.style.setProperty("padding-bottom","0","important");}
  const headingGroup=heading?.parentElement;
  if(headingGroup){headingGroup.style.setProperty("gap","0","important");}
  if(heading){heading.style.setProperty("margin-bottom","0","important");}
  const yearWrap=headerSection?.querySelector<HTMLElement>("[data-yp-past-year-wrap]");
  if(yearWrap){yearWrap.style.setProperty("margin-top","4px","important");yearWrap.style.setProperty("margin-bottom","16px","important");}
 }
 if(pageKey==="policies"){
  const pageMain=doc.querySelector<HTMLElement>("main");
  if(pageMain){pageMain.style.setProperty("gap","0","important");pageMain.style.setProperty("row-gap","0","important");}
  const heading=doc.querySelector<HTMLElement>("main h1");
  if(heading&&selector&&years.length>0){
   let control=doc.querySelector<HTMLElement>("[data-yp-policies-year-wrap]");
   if(!control){control=doc.createElement("div");control.dataset.ypPoliciesYearWrap="true";}
   control.style.setProperty("display","block","important");
   control.style.setProperty("position","relative","important");
   control.style.setProperty("z-index","10","important");
   control.style.setProperty("width","fit-content","important");
   control.style.setProperty("max-width","100%","important");
   control.style.setProperty("height","auto","important");
   control.style.setProperty("min-height","40px","important");
   control.style.setProperty("margin","8px 0 12px 0","important");
   control.style.setProperty("padding","0","important");
   heading.insertAdjacentElement("afterend",control);
   control.appendChild(selector);
   selector.className="block rounded-xl border border-[#DED3E2] bg-white text-sm font-semibold text-[#211C8A] shadow-sm focus:border-[#8B168F] focus:outline-none focus:ring-2 focus:ring-[#8B168F]/15";
   const selectStyles={display:"block",visibility:"visible",opacity:"1",width:"136px",minWidth:"0",maxWidth:"100%",height:"40px",boxSizing:"border-box",padding:"0 20px 0 12px",appearance:"none","-webkit-appearance":"none",backgroundColor:"#fff",backgroundImage:"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23211C8A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",backgroundRepeat:"no-repeat",backgroundPosition:"right 6px center",backgroundSize:"14px 14px"};
   Object.entries(selectStyles).forEach(([key,value])=>selector!.style.setProperty(key.replace(/[A-Z]/g,m=>"-"+m.toLowerCase()),value,"important"));
  }
  const cardsSection=template.closest<HTMLElement>("section");
  if(cardsSection){cardsSection.style.setProperty("position","relative","important");cardsSection.style.setProperty("z-index","0","important");cardsSection.style.setProperty("margin-top","0","important");cardsSection.style.setProperty("padding-top","0","important");}
  const headingSection=heading?.closest<HTMLElement>("section");
  if(headingSection){headingSection.style.setProperty("margin-bottom","0","important");headingSection.style.setProperty("padding-bottom","0","important");}
 }
 if(pageKey==="achievements"){
  const heading=doc.querySelector<HTMLElement>("main h1");
  const headerSection=heading?.closest("section");
  if(headerSection&&selector&&years.length>0&&heading){
   let control=headerSection.querySelector<HTMLElement>("[data-yp-achievements-year-wrap]");
   if(!control){control=doc.createElement("div");control.dataset.ypAchievementsYearWrap="true";}
   control.style.cssText="display:block;position:relative;z-index:10;width:fit-content;max-width:100%;height:auto;min-height:40px;margin:8px 0 12px 0!important;padding:0!important;";
   heading.insertAdjacentElement("afterend",control);
   control.appendChild(selector);
   selector.className="block rounded-xl border border-[#DED3E2] bg-white text-sm font-semibold text-[#211C8A] shadow-sm focus:border-[#8B168F] focus:outline-none focus:ring-2 focus:ring-[#8B168F]/15";
   selector.style.setProperty("display","block","important");selector.style.setProperty("visibility","visible","important");selector.style.setProperty("opacity","1","important");selector.style.setProperty("width","128px","important");selector.style.setProperty("min-width","128px","important");selector.style.setProperty("max-width","128px","important");selector.style.setProperty("height","40px","important");selector.style.setProperty("box-sizing","border-box","important");selector.style.setProperty("padding","0 22px 0 12px","important");selector.style.setProperty("appearance","none","important");selector.style.setProperty("-webkit-appearance","none","important");selector.style.setProperty("background-color","#fff","important");selector.style.setProperty("background-image","url(\"data:image/svg+xml,%3Csvg xmlns=\u0027http://www.w3.org/2000/svg\u0027 width=\u002714\u0027 height=\u002714\u0027 viewBox=\u00270 0 24 24\u0027 fill=\u0027none\u0027 stroke=\u0027%23211C8A\u0027 stroke-width=\u00272\u0027 stroke-linecap=\u0027round\u0027 stroke-linejoin=\u0027round\u0027%3E%3Cpath d=\u0027m6 9 6 6 6-6\u0027/%3E%3C/svg%3E\")","important");selector.style.setProperty("background-repeat","no-repeat","important");selector.style.setProperty("background-position","right 6px center","important");selector.style.setProperty("background-size","14px 14px","important");;
  }else if(!years.length){
   headerSection?.querySelector("[data-yp-achievements-year-wrap]")?.remove();
  }
  const pageMain=doc.querySelector<HTMLElement>("main");
  if(pageMain){pageMain.style.setProperty("gap","0","important");pageMain.style.setProperty("row-gap","0","important");}
  const cardsSection=template.closest<HTMLElement>("section");
  if(cardsSection){cardsSection.style.setProperty("position","relative","important");cardsSection.style.setProperty("z-index","0","important");cardsSection.style.setProperty("margin-top","0","important");cardsSection.style.setProperty("padding-top","0","important");}
  if(headerSection){headerSection.style.setProperty("margin-bottom","0","important");headerSection.style.setProperty("padding-bottom","0","important");}
 }
 if(pageKey==="gallery"){
  const heading=doc.querySelector<HTMLElement>("main h1");
  const headerSection=heading?.closest("section");
  const description=headerSection?.querySelector("p");
  if(headerSection&&selector&&years.length>0&&heading){
   let control=headerSection.querySelector<HTMLElement>("[data-yp-gallery-year-wrap]");
   if(!control){control=doc.createElement("div");control.dataset.ypGalleryYearWrap="true";}
   control.style.cssText="display:block;position:relative;z-index:10;width:fit-content;max-width:100%;height:auto;min-height:40px;margin:8px 0 12px 0!important;padding:0!important;";
   heading.insertAdjacentElement("afterend",control);
   if(description){description.style.setProperty("margin-top","0","important");description.style.setProperty("margin-bottom","24px","important");}
   control.appendChild(selector);
   selector.className="block rounded-xl border border-[#DED3E2] bg-white text-sm font-semibold text-[#211C8A] shadow-sm focus:border-[#8B168F] focus:outline-none focus:ring-2 focus:ring-[#8B168F]/15";
   selector.style.cssText="display:block;visibility:visible;opacity:1;width:152px;max-width:100%;height:40px;box-sizing:border-box;padding:0 26px 0 12px;appearance:none;-webkit-appearance:none;background-color:#fff;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23211C8A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 8px center;background-size:14px 14px;";
  }else if(!years.length){
   headerSection?.querySelector("[data-yp-gallery-year-wrap]")?.remove();
  }
  const pageMain=doc.querySelector<HTMLElement>("main");
  if(pageMain){pageMain.style.rowGap="0";pageMain.style.gap="0";}
  if(headerSection){headerSection.style.setProperty("margin-bottom","0","important");headerSection.style.setProperty("padding-bottom","0","important");}
  const cardsSection=template.closest<HTMLElement>("section");
  if(cardsSection){cardsSection.style.setProperty("position","relative","important");cardsSection.style.setProperty("z-index","0","important");cardsSection.style.setProperty("margin-top","0","important");}
 }
 const year=selector?.value||(years.includes(activeAcademicYear)?activeAcademicYear:(years[0]||activeAcademicYear));
 const now=new Date();
 const yearRows=rows.filter(x=>{
  if(x.visible===false||!String(x.title||x.question||"").trim())return false;
  if(pageKey==="past-activities"){
   if(!isPublicActivityRow(x)||!calendarDate(x.eventDate))return false;
   const status=String(x.status||"").trim().toLocaleLowerCase("th-TH");
   if(["draft","scheduled","upcoming","in-progress","active","กำลังดำเนินการ","ยังไม่เริ่ม","วางแผน"].includes(status))return false;
   const endDate=calendarDate(x.eventEndDate)||calendarDate(x.eventDate);
   if(!endDate||activityBoundary(endDate,x.endTime,!x.endTime)>=now)return false;
  }
  const rowYear=rowAcademicYear(x)||publicRowAcademicYear(x,activeAcademicYear);
  return !year||(pageKey==="past-activities"?rowYear===year:!rowYear||rowYear===year);
 });
 const visible=yearRows
   .sort((a,b)=>pageKey==="faq"?(Number(a.sortOrder)||0)-(Number(b.sortOrder)||0):(b.eventDate||"").localeCompare(a.eventDate||"")).slice(0,pageKey==="faq"?30:pageKey==="past-activities"?Number.MAX_SAFE_INTEGER:12);
 if(pageKey==="past-activities"){const heading=doc.getElementById("past-title");if(heading)heading.textContent="กิจกรรมที่ผ่านมาของสภานักเรียน";}
 if(pageKey==="policies"){const heading=doc.querySelector<HTMLElement>("main h1");if(heading)heading.textContent="นโยบายและแผนงาน ปีการศึกษา "+(year||activeAcademicYear)+" และความคืบหน้าการดำเนินงาน";}
 if(pageKey==="project-tracking"){
  const allTab=Array.from(doc.querySelectorAll<HTMLButtonElement>(".filter-tab")).find(button=>/ทั้งหมด/.test(button.textContent||""));
  if(allTab)allTab.textContent="ทั้งหมด ("+yearRows.length+")";
 }
 const parent=template.parentElement; if(!parent)return;
 parent.querySelectorAll("[data-yp-public-row]").forEach(x=>x.remove());
 const originals=Array.from(parent.querySelectorAll<HTMLElement>(config.selector));
 originals.forEach((node,i)=>{if(i>0)node.remove();});
 template.style.display="none";
 if(!visible.length){
  let empty=parent.querySelector<HTMLElement>("[data-yp-public-empty]");
  if(!empty){empty=doc.createElement("p");empty.dataset.ypPublicEmpty="true";empty.className="rounded-xl border border-dashed p-6 text-center text-sm";parent.appendChild(empty);}
  empty.textContent="ยังไม่มีข้อมูลที่เผยแพร่ในขณะนี้";return;
 }
 parent.querySelector("[data-yp-public-empty]")?.remove();
 visible.forEach((row,index)=>{
  const card=template.cloneNode(true) as HTMLElement;card.removeAttribute("aria-hidden");card.dataset.ypPublicRow="true";card.style.display="";
  const title=row.title||row.question||"";
  const heading=card.querySelector<HTMLElement>("h2,h3,h4,summary");
  if(heading)heading.textContent=pageKey==="faq"?title:(title||heading.textContent||"");
  const p=card.querySelector<HTMLElement>("p");
  if(p)p.textContent=row.summary||row.description||row.answer||row.content||[row.location,row.startTime&&row.endTime?row.startTime+"–"+row.endTime:row.startTime].filter(Boolean).join(" • ")||"";
  const img=card.querySelector<HTMLImageElement>("img");
  const imageUrl=row.coverImage||row.imageUrl;
  const resolvedImageUrl=resolvePublicImageUrl(imageUrl,doc);
  if(img){if(resolvedImageUrl){img.src=resolvedImageUrl;img.loading="lazy";}else if(pageKey!=="project-tracking")img.remove();}
  const anchor=card.querySelector<HTMLAnchorElement>("a[href]");
  if(pageKey==="past-activities"){
   anchor?.remove();
  }
  const url=row.driveUrl||row.link||row.evidenceUrl;
  if(anchor){
   let safeUrl="";
   try{const parsed=new URL(String(url||""),doc.baseURI);if(parsed.protocol==="https:")safeUrl=parsed.href;}catch{}
   if(safeUrl){anchor.href=safeUrl;anchor.target="_blank";anchor.rel="noopener noreferrer";anchor.removeAttribute("aria-disabled");anchor.classList.remove("pointer-events-none","opacity-50");}
   else if(pageKey==="gallery"){anchor.removeAttribute("href");anchor.setAttribute("aria-disabled","true");anchor.classList.add("pointer-events-none","opacity-50");}
  }
  const date=card.querySelector<HTMLElement>(".font-mono, time");
  if(date&&row.eventDate){const startLabel=formatThaiDate(row.eventDate);const endLabel=row.eventEndDate?formatThaiDate(row.eventEndDate):"";date.textContent=pageKey==="calendar"&&endLabel&&row.eventEndDate!==row.eventDate?startLabel+" – "+endLabel:startLabel;}
  const badge=card.querySelector<HTMLElement>("[data-status],.badge-status");
  if(pageKey==="events"||pageKey==="calendar"){badge?.remove();}
   if(pageKey==="achievements"){badge?.remove();if(row.metric){const award=doc.createElement("span");award.className="inline-flex w-fit rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800";award.textContent=String(row.metric);const cardTitle=card.querySelector("h2,h3,h4");if(cardTitle)cardTitle.insertAdjacentElement("beforebegin",award);else card.prepend(award);}}
  else if(badge&&row.status)badge.textContent=row.status==="completed"||row.status==="done"?"เสร็จสิ้น":row.status==="in-progress"||row.status==="active"?"กำลังดำเนินการ":row.status;
  if(pageKey==="policies"){
   const status=String(row.status||"วางแผน");
   const palette:Record<string,{color:string;background:string}>={"วางแผน":{color:"#B45309",background:"#FEF3C7"},"กำลังดำเนินการ":{color:"#1D4ED8",background:"#DBEAFE"},"สำเร็จ":{color:"#15803D",background:"#DCFCE7"},"ระงับ":{color:"#B91C1C",background:"#FEE2E2"}};
   const colors=palette[status]||{color:"#6B6170",background:"#F3F0F4"};
   card.className="rounded-2xl border border-[#eaddea] bg-white p-6 md:p-8 shadow-sm flex flex-col gap-4";
   const top=card.firstElementChild as HTMLElement|null;
   if(top){top.className="flex flex-wrap items-center justify-between gap-3";top.replaceChildren();}
   if(row.owner&&top){const owner=doc.createElement("span");owner.className="text-sm font-semibold text-[#6c6070]";owner.textContent=String(row.owner);top.appendChild(owner);}
   const statusBadge=doc.createElement("span");statusBadge.className="inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-xs font-semibold";statusBadge.textContent=status;statusBadge.style.color=colors.color;statusBadge.style.borderColor=colors.color;statusBadge.style.backgroundColor=colors.background;
   if(top)top.appendChild(statusBadge);else card.insertBefore(statusBadge,card.firstChild);
   const policyHeading=card.querySelector<HTMLElement>("h2,h3,h4");if(policyHeading){policyHeading.textContent=title;policyHeading.style.fontSize="clamp(1.35rem, 2.4vw, 1.85rem)";policyHeading.style.lineHeight="1.4";policyHeading.style.fontWeight="700";policyHeading.style.color="#211C8A";}
   const description=card.querySelector<HTMLElement>("p");if(description){description.textContent=row.description||row.summary||row.content||"";description.style.fontSize="1rem";description.style.lineHeight="1.9";description.style.color="#65596a";}
   const policyImage=resolvedImageUrl?doc.createElement("img"):null;
   if(policyImage){policyImage.src=resolvedImageUrl!;policyImage.alt=title;policyImage.loading="lazy";policyImage.className="w-full max-h-[360px] rounded-xl object-cover";card.insertBefore(policyImage,top||card.firstChild);}
   const yearMeta=doc.createElement("span");yearMeta.className="text-xs text-[#8b7d90]";yearMeta.textContent=row.academicYear?"ปีการศึกษา "+row.academicYear:"";
   if(yearMeta.textContent)card.appendChild(yearMeta);
   const progress=Math.max(0,Math.min(100,Number(row.progress)||0));
   const progressWrap=doc.createElement("div");progressWrap.className="mt-2 grid gap-2";
   const progressLabel=doc.createElement("div");progressLabel.className="flex items-center justify-between text-xs font-semibold text-[#6c6070]";
   const progressTitle=doc.createElement("span");progressTitle.textContent="ความคืบหน้าการดำเนินงาน";
   const progressValue=doc.createElement("span");progressValue.textContent=progress+"%";progressValue.style.color="#94007D";progressLabel.append(progressTitle,progressValue);
   const progressTrack=doc.createElement("div");progressTrack.className="h-2.5 overflow-hidden rounded-full";progressTrack.style.backgroundColor="#f1eaf2";
   const progressBar=doc.createElement("div");progressBar.className="h-full rounded-full";progressBar.style.width=progress+"%";progressBar.style.backgroundColor="#94007D";progressTrack.appendChild(progressBar);
   progressWrap.append(progressLabel,progressTrack);card.appendChild(progressWrap);
  }
  if(pageKey==="project-tracking"){
   const progress=Math.max(0,Math.min(100,Number(row.progress)||0));
   const bar=card.querySelector<HTMLElement>(".h-full");if(bar)bar.style.width=progress+"%";
   const labels=Array.from(card.querySelectorAll<HTMLElement>("span")).find(x=>/\d+%/.test(x.textContent||""));if(labels)labels.textContent=progress+"%";
  }
  if(pageKey==="faq"){
   const answer=card.querySelector<HTMLElement>("p");if(answer)answer.textContent=row.answer||row.description||"";
   const span=card.querySelector<HTMLElement>("summary span");if(span)span.textContent=(index+1)+". "+title;
  }
  parent.appendChild(card);
 });
}
function renderOrganization(doc:Document,rows:PublicRow[],centralYears:string[]=[],activeAcademicYear=""){
 const state=doc as Document & {__ypOrgSelectedYear?:string;__ypOrgActiveYear?:string};
 const available=Array.from(new Set(centralYears.map(String))).filter(y=>ACADEMIC_YEAR_PATTERN.test(y)&&rows.some(x=>String(x.academicYear||"")===y)).sort((a,b)=>Number(b)-Number(a));
 if(activeAcademicYear&&state.__ypOrgActiveYear!==activeAcademicYear){state.__ypOrgSelectedYear=available.includes(activeAcademicYear)?activeAcademicYear:(available[0]||"");state.__ypOrgActiveYear=activeAcademicYear;}
 if(!available.includes(state.__ypOrgSelectedYear||""))state.__ypOrgSelectedYear=available.includes(activeAcademicYear)?activeAcademicYear:(available[0]||"");
 const year=state.__ypOrgSelectedYear||"";
 const current=rows.filter(x=>String(x.academicYear||"")===year&&x.visible!==false).sort((a,b)=>(Number(a.sortOrder)||999)-(Number(b.sortOrder)||999));
 const main=doc.querySelector("main");if(!main)return;
 const title=doc.getElementById("org-title")||main.querySelector("h1");if(title)title.textContent="โครงสร้างสภานักเรียน";
 doc.getElementById("org-subtitle")?.remove();
 doc.querySelector("#header-year-select")?.previousElementSibling?.remove();doc.querySelector("#header-year-select")?.remove();
 doc.querySelector("#archive-year-select")?.closest("div.inline-flex")?.remove();
 doc.querySelectorAll<HTMLElement>("button").forEach(button=>{if((button.textContent||"").includes("ทำเนียบทุกรุ่น"))button.remove();});
 doc.querySelector("#archive-drawer")?.remove();

 // Restore the organization chart as a live view of organizationMembers.
 const chartHeading=Array.from(main.querySelectorAll("h2")).find(x=>x.textContent?.includes("ผังโครงสร้างการบริหารงานคณะกรรมการสภานักเรียน"));
 const chart=(chartHeading?.closest("section") || Array.from(main.querySelectorAll<HTMLElement>(":scope > section")).find(section=>section.classList.contains("hidden")&&!!section.querySelector("article"))) as HTMLElement|null;
 if(chart){
  chart.classList.remove("hidden");chart.style.display="";chart.replaceChildren();
  chart.className="grid gap-5 rounded-2xl border border-[#eaddea] bg-white p-4 sm:p-6";
  const heading=doc.createElement("h2");heading.className="text-lg font-bold text-[#211C8A]";heading.textContent="ผังโครงสร้างการบริหารงานคณะกรรมการสภานักเรียน";chart.appendChild(heading);
  const yearPicker=doc.createElement("div");yearPicker.className="flex flex-wrap items-center gap-3";const yearLabel=doc.createElement("label");yearLabel.className="text-sm font-medium text-[#55465b]";yearLabel.textContent="เลือกปีการศึกษา";const yearSelect=doc.createElement("select");yearSelect.className="w-[150px] max-w-full rounded-xl border border-[#eaddea] bg-white px-3 py-2 text-sm font-semibold text-[#94007D]";yearSelect.setAttribute("aria-label","เลือกปีการศึกษาของแผนผัง");available.forEach(y=>{const option=doc.createElement("option");option.value=y;option.textContent="ปีการศึกษา "+y;yearSelect.appendChild(option);});yearSelect.value=year;yearSelect.addEventListener("change",()=>{state.__ypOrgSelectedYear=yearSelect.value;renderOrganization(doc,rows,centralYears,activeAcademicYear);});yearPicker.append(yearLabel,yearSelect);chart.appendChild(yearPicker);
  const ensureProfileStyles=()=>{
   if(doc.getElementById("yp-org-profile-motion"))return;
   const style=doc.createElement("style");style.id="yp-org-profile-motion";
   style.textContent=`
    @keyframes ypOrgOverlayIn{from{opacity:0}to{opacity:1}}
    @keyframes ypOrgProfileIn{from{opacity:0;transform:translateY(22px) scale(.82)}to{opacity:1;transform:translateY(0) scale(1)}}
    #yp-org-profile-overlay{animation:ypOrgOverlayIn .22s ease both}
    #yp-org-profile-panel{animation:ypOrgProfileIn .38s cubic-bezier(.2,.8,.2,1) both}
    @media(prefers-reduced-motion:reduce){#yp-org-profile-overlay,#yp-org-profile-panel{animation:none!important}}
   `;
   doc.head.appendChild(style);
  };
  const openProfile=(member:PublicRow)=>{
   ensureProfileStyles();doc.getElementById("yp-org-profile-overlay")?.remove();
   const overlay=doc.createElement("div");overlay.id="yp-org-profile-overlay";
   overlay.className="fixed inset-0 z-[2147483000] flex items-center justify-center bg-[#171126]/65 p-3 backdrop-blur-sm sm:p-6";
   const panel=doc.createElement("section");panel.id="yp-org-profile-panel";
   panel.className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col items-center gap-6 overflow-y-auto rounded-3xl border border-white/70 bg-[#fffafd] p-6 text-center shadow-2xl sm:flex-row sm:items-center sm:gap-10 sm:p-10 sm:text-left";
   panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");
   panel.setAttribute("aria-label","รายละเอียดสมาชิก "+String(member.fullName||member.position||"สภานักเรียน"));
   const close=doc.createElement("button");close.type="button";close.textContent="×";
   close.className="absolute right-4 top-3 z-10 grid size-11 place-items-center rounded-full bg-[#fbedf7] text-3xl leading-none text-[#94007D]";
   close.setAttribute("aria-label","ปิดรายละเอียดสมาชิก");
   const closeProfile=()=>{overlay.remove();doc.removeEventListener("keydown",onKeyDown);};
   const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")closeProfile();};
   close.addEventListener("click",closeProfile);
   overlay.addEventListener("click",event=>{if(event.target===overlay)closeProfile();});
   const photoWrap=doc.createElement("div");photoWrap.className="flex w-full shrink-0 justify-center sm:w-[42%]";
   const url=resolvePublicImageUrl(String(member.imageUrl||""),doc);
   let visual:HTMLElement;
   if(url){const photo=doc.createElement("img");photo.src=url;photo.alt=String(member.fullName||"สมาชิกสภานักเรียน");photo.className="aspect-square w-40 rounded-2xl object-cover shadow-lg sm:w-full sm:max-w-[360px]";visual=photo;}
   else{const fallback=doc.createElement("div");fallback.className="grid aspect-square w-40 place-items-center rounded-2xl bg-[#FFECF5] text-6xl font-bold text-[#94007D] shadow-lg sm:w-full sm:max-w-[360px]";fallback.textContent=String(member.fullName||member.position||"ส").slice(0,1);visual=fallback;}
   visual.style.transition="transform 180ms ease-out";
   visual.style.transform="perspective(900px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg)";
   photoWrap.appendChild(visual);
   photoWrap.addEventListener("pointermove",event=>{
    if(event.pointerType!=="mouse")return;
    const rect=photoWrap.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width-.5;
    const y=(event.clientY-rect.top)/rect.height-.5;
    visual.style.transform="perspective(900px) translate3d("+(-x*12)+"px,"+(-y*12)+"px,10px) rotateX("+(-y*7)+"deg) rotateY("+(x*7)+"deg)";
   });
   photoWrap.addEventListener("pointerleave",()=>{visual.style.transform="perspective(900px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg)";});
   const info=doc.createElement("div");info.className="flex min-w-0 flex-1 flex-col items-center gap-4 sm:items-start sm:pr-8";
   const position=doc.createElement("p");position.className="text-xl font-semibold text-[#94007D] sm:text-2xl";position.textContent=String(member.position||"สมาชิกสภานักเรียน");
   const name=doc.createElement("h2");name.className="break-words text-3xl font-bold leading-tight text-[#211C8A] sm:text-5xl lg:text-6xl";name.textContent=String(member.fullName||"ยังไม่ระบุชื่อ");
   const classroom=doc.createElement("p");classroom.className="text-xl text-[#817584] sm:text-2xl";const classValue=String(member.className||"").trim().replace(/^มัธยมศึกษาปีที่\\s*/,"").replace(/^ม\\.\\s*/,"");classroom.textContent=classValue?"นักเรียนชั้นมัธยมศึกษาปีที่ "+classValue:"";
   info.append(position,name,classroom);panel.append(close,photoWrap,info);overlay.appendChild(panel);doc.body.appendChild(overlay);
   doc.addEventListener("keydown",onKeyDown);close.focus();
  };
  const makeCard=(member:PublicRow)=>{
   const card=doc.createElement("article");card.className="flex min-w-0 items-center gap-3 rounded-2xl border border-[#eaddea] bg-[#fffafd] p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:p-4";
   card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-haspopup","dialog");
   const open=()=>openProfile(member);
   card.addEventListener("click",open);
   card.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});
   const url=resolvePublicImageUrl(String(member.imageUrl||""),doc);
   if(url){const photo=doc.createElement("img");photo.src=url;photo.alt=String(member.fullName||member.position||"สมาชิกสภานักเรียน");photo.loading="lazy";photo.className="size-14 shrink-0 rounded-xl object-cover sm:size-16";card.appendChild(photo);}
   else{const fallback=doc.createElement("div");fallback.className="grid size-14 shrink-0 place-items-center rounded-xl bg-[#FFECF5] text-xl font-bold text-[#94007D] sm:size-16";fallback.textContent=String(member.fullName||member.position||"ส").slice(0,1);card.appendChild(fallback);}
   const info=doc.createElement("div");info.className="min-w-0";const position=doc.createElement("p");position.className="text-xs font-semibold text-[#94007D]";position.textContent=String(member.position||"สมาชิกสภานักเรียน");const name=doc.createElement("h3");name.className="mt-1 break-words font-semibold text-[#211C8A]";name.textContent=String(member.fullName||"ยังไม่ระบุชื่อ");const classroom=doc.createElement("p");classroom.className="mt-1 text-xs text-[#817584]";classroom.textContent=String(member.className||"");info.append(position,name,classroom);card.appendChild(info);return card;
  };
  const addConnector=()=>{const line=doc.createElement("div");line.className="mx-auto h-6 w-px bg-[#c9b7ca]";chart.appendChild(line);};
  const addGroup=(members:PublicRow[],layout="grid")=>{
   if(!members.length)return;
   const group=doc.createElement("section");group.className="grid gap-3";
   // Department and position labels are displayed only inside each member card.
   const grid=doc.createElement("div");grid.className=layout==="grid"?"grid gap-3 sm:grid-cols-2 xl:grid-cols-3":"mx-auto grid w-full max-w-md gap-3";
   members.forEach(member=>grid.appendChild(makeCard(member)));group.appendChild(grid);chart.appendChild(group);
  };
  if(!current.length){const empty=doc.createElement("p");empty.className="rounded-xl border border-dashed border-[#eaddea] p-6 text-center text-sm text-[#817584]";empty.textContent="ยังไม่มีข้อมูลตำแหน่งที่เผยแพร่ในปีการศึกษานี้";chart.appendChild(empty);}
  else{
   const byDepartment=(department:string)=>current.filter(x=>String(x.department||"")===department);
   const makeLine=(className:string)=>{const line=doc.createElement("div");line.className=className;line.setAttribute("aria-hidden","true");return line;};
   const center=doc.createElement("div");center.className="mx-auto flex w-full max-w-5xl flex-col items-center";
   const president=byDepartment("ตำแหน่งสูงสุด");
   president.forEach(member=>center.appendChild(makeCard(member)));
   center.appendChild(makeLine("h-7 w-px bg-[#b65a9b]"));
   const sideRow=doc.createElement("div");sideRow.className="relative grid w-full grid-cols-[minmax(0,1fr)_64px_minmax(0,1fr)] items-stretch gap-0";
   const advisors=doc.createElement("section");advisors.className="relative z-10 grid w-full max-w-[280px] justify-self-end min-w-0 content-center gap-2 rounded-xl border border-[#eaddea] bg-white p-3 sm:p-4";
   const advisorTitle=doc.createElement("h3");advisorTitle.className="text-xs font-bold text-[#94007D]";advisorTitle.textContent="คณะที่ปรึกษาและระดับชั้น";advisors.appendChild(advisorTitle);
   const advisorPositions=["ผู้บริหารสถานศึกษา","ครูที่ปรึกษาสภานักเรียน","คณะกรรมการที่ปรึกษาสภานักเรียน","คณะกรรมการระดับชั้น"];
   const advisorList=doc.createElement("ul");advisorList.className="grid gap-2 text-xs leading-relaxed text-[#55465b] sm:text-sm";
   advisorPositions.forEach(position=>{const item=doc.createElement("li");item.className="flex min-w-0 items-start gap-2";const dot=doc.createElement("span");dot.className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#94007D]";const label=doc.createElement("span");label.textContent=position;item.append(dot,label);advisorList.appendChild(item);});
   advisors.appendChild(advisorList);
   const middle=doc.createElement("div");middle.className="relative z-10 flex h-full w-16 self-stretch items-stretch justify-center";
   const spine=makeLine("h-full min-h-24 w-0.5 bg-[#b65a9b]");
   middle.appendChild(spine);
   middle.appendChild(makeLine("absolute left-0 right-1/2 top-1/2 z-0 -translate-y-1/2 border-t-2 border-dashed border-[#b65a9b]"));
   middle.appendChild(makeLine("absolute left-1/2 right-0 top-[24%] z-0 h-0.5 bg-[#b65a9b]"));
   const secretaryRows=byDepartment("ฝ่ายเลขานุการ");
   const secretary=secretaryRows.find(x=>/เลขานุการ/.test(String(x.position||""))&&!/ผู้ช่วย/.test(String(x.position||"")));
   const assistantSecretary=secretaryRows.find(x=>/ผู้ช่วย.*เลขานุการ/.test(String(x.position||"")));
   const secretaryStack=doc.createElement("div");secretaryStack.className="relative z-10 flex min-w-0 flex-col items-stretch justify-center gap-0";
   const compactSecretaryCard=(member:PublicRow)=>{
     const card=makeCard(member);
     card.className="flex min-w-0 items-center gap-2 rounded-lg border border-[#eaddea] bg-[#fffafd] p-2 text-left";
     card.querySelector("img, div.size-14")?.classList.remove("size-14","sm:size-16","rounded-xl");
     const photo=card.querySelector("img, div");
     if(photo)photo.className="size-10 shrink-0 rounded-lg object-cover";
     const position=card.querySelector("p");
     if(position)position.className="text-[11px] font-semibold leading-snug text-[#94007D]";
     const name=card.querySelector("h3");
     if(name)name.className="mt-0.5 break-words text-sm font-semibold leading-snug text-[#211C8A]";
     const classroom=card.querySelectorAll("p")[1];
     if(classroom)classroom.className="mt-0.5 text-[10px] leading-snug text-[#817584]";
     return card;
   };
   if(secretary)secretaryStack.appendChild(compactSecretaryCard(secretary));
   if(assistantSecretary){
     secretaryStack.appendChild(makeLine("mx-auto h-5 w-px bg-[#b65a9b]"));
     secretaryStack.appendChild(compactSecretaryCard(assistantSecretary));
   }
   sideRow.append(advisors,middle,secretaryStack);
   center.appendChild(sideRow);
   const stem=makeLine("h-8 w-px bg-[#b65a9b]");center.appendChild(stem);
   const divisions=["ฝ่ายบริหารวิชาการ","ฝ่ายบริหารกิจการนักเรียน","ฝ่ายบริหารงบประมาณ","ฝ่ายบริหารทั่วไป"];
   // Four compact columns always fit the available screen width.
   const divisionGrid=doc.createElement("div");
   divisionGrid.className="relative grid w-full min-w-0 grid-cols-4 gap-1 sm:gap-2 pt-4 sm:pt-5";
   const branchBar=makeLine("absolute left-[12.5%] right-[12.5%] top-0 h-px bg-[#60a5fa]");
   divisionGrid.appendChild(branchBar);
   divisions.forEach(department=>{
     const members=byDepartment(department);
     if(!members.length){const emptyColumn=doc.createElement("section");emptyColumn.className="min-w-0";divisionGrid.appendChild(emptyColumn);return;}
     const section=doc.createElement("section");section.className="relative grid min-w-0 content-start justify-items-center gap-1 sm:gap-2";
     const branch=makeLine("absolute left-1/2 top-[-16px] sm:top-[-20px] h-4 sm:h-5 w-px bg-[#60a5fa]");
     section.appendChild(branch);
     const heading=doc.createElement("h3");heading.className="w-full min-w-0 rounded-md sm:rounded-xl bg-[#eaf4ff] px-0.5 sm:px-2 py-1 sm:py-2 text-center text-[9px] sm:text-sm font-bold leading-tight sm:leading-relaxed text-[#1763a6] break-words";heading.textContent=department;section.appendChild(heading);
     const viceIndex=members.findIndex(member=>/รองประธาน/.test(String(member.position||"")));
     const ordered=viceIndex>0?[members[viceIndex],...members.filter((_,index)=>index!==viceIndex)]:members;
     ordered.forEach((member,index)=>{
       if(index>0)section.appendChild(makeLine("h-2 sm:h-3 w-px bg-[#60a5fa]"));
       const card=makeCard(member);
       card.className="flex min-w-0 w-full flex-col items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-[#bfdbfe] bg-[#f4f9ff] p-1 sm:p-2 text-center transition hover:-translate-y-0.5 hover:shadow-md";
       const photo=card.querySelector("img, div.size-14");
       if(photo)photo.className="size-6 sm:size-10 shrink-0 rounded-md sm:rounded-lg object-cover";
       const info=card.querySelector("div.min-w-0");
       if(info)info.className="min-w-0 w-full";
       const position=card.querySelector("p");
       if(position)position.className="text-[8px] sm:text-[10px] font-semibold leading-tight text-[#1763a6] break-words";
       const name=card.querySelector("h3");
       if(name)name.className="mt-0.5 sm:mt-1 break-words text-[9px] sm:text-xs font-semibold leading-tight sm:leading-snug text-[#1e3a8a]";
       const classroom=card.querySelectorAll("p")[1];
       if(classroom)classroom.className="mt-0.5 sm:mt-1 text-[8px] sm:text-[10px] leading-tight text-[#64748b]";
       section.appendChild(card);
     });
     divisionGrid.appendChild(section);
   });
   center.appendChild(divisionGrid);
   chart.appendChild(center);
  }
 }
 // The public organization page displays only the live position chart.
 doc.querySelectorAll<HTMLElement>("[data-yp-org-archive]").forEach(section=>section.remove());
}

type CalendarHoliday = { date: string; title: string };
type CalendarDocument = Document & {
  __ypCalendarMonth?: string;
  __ypCalendarRows?: PublicRow[];
  __ypCalendarHolidays?: CalendarHoliday[];
  __ypCalendarAutomaticHolidays?: CalendarHoliday[];
  __ypCalendarBound?: boolean;
  __ypCalendarSelectedDate?: string;
  __ypHolidayLoadStarted?: boolean;
};

function mergeCalendarEventRows(calendarRows: PublicRow[], activityRows: PublicRow[]) {
  const unique = new Map<string, PublicRow>();
  [...calendarRows, ...activityRows].forEach((row) => {
    const date = calendarDate(row.eventDate);
    const title = String(row.title || "").trim();
    if (!date || !title) return;
    const normalizedTitle = title.normalize("NFKC").toLocaleLowerCase("th-TH").replace(/[^ก-๙a-z0-9]/gi, "");
    const key = date + "|" + normalizedTitle;
    unique.set(key, { ...(unique.get(key) || {}), ...row });
  });
  return Array.from(unique.values());
}

function mergeCalendarHolidays(...groups: CalendarHoliday[][]) {
  const unique = new Map<string, CalendarHoliday>();
  groups.flat().forEach((item) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !item.title.trim()) return;
    const normalizedTitle = item.title.normalize("NFKC").toLocaleLowerCase("th-TH").replace(/[^ก-๙a-z0-9]/gi, "");
    if (!normalizedTitle) return;
    const key = item.date + "|" + normalizedTitle;
    if (!unique.has(key)) unique.set(key, { date: item.date, title: item.title.trim() });
  });
  return Array.from(unique.values()).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

function calendarDate(value?: string) {
  if (!value) return "";
  const normalized = normalizeStoredDate(String(value).slice(0, 10));
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : "";
}

function calendarThaiDate(value: string, includeYear = true) {
  const parts = value.split("-").map(Number);
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])));
}

function calendarEventColor(id: string) {
  const palette = ["#94007D", "#211C8A", "#0F766E", "#B45309", "#6D28D9", "#BE185D"];
  const hash = Array.from(id || "event").reduce((total, char) => total + char.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

function renderCalendar(doc: Document, rows: PublicRow[], holidays: CalendarHoliday[]) {
  const state = doc as CalendarDocument;
  state.__ypCalendarRows = rows;
  state.__ypCalendarHolidays = holidays;
  if (!state.__ypCalendarMonth) {
    const now = new Date();
    state.__ypCalendarMonth = String(now.getFullYear()) + "-" + String(now.getMonth() + 1).padStart(2, "0");
  }
  const monthValue = state.__ypCalendarMonth;
  const parts = monthValue.split("-").map(Number);
  const year = parts[0], month = parts[1];
  if (!year || !month) return;
  const monthDate = new Date(Date.UTC(year, month - 1, 1));
  const monthLabel = new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthDate);
  const title = doc.querySelector<HTMLElement>("[data-calendar-title]");
  if (title) title.textContent = "ปฏิทินวันสำคัญและกิจกรรมสภานักเรียน " + monthLabel;
  doc.querySelectorAll<HTMLElement>("[data-calendar-month]").forEach((node) => { node.textContent = monthLabel; });
  doc.querySelectorAll<HTMLElement>("[data-calendar-schedule-title]").forEach((node) => { node.textContent = "รายการใน" + monthLabel; });

  const monthStart = year + "-" + String(month).padStart(2, "0") + "-01";
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = monthDate.getUTCDay();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const monthEnd = year + "-" + String(month).padStart(2, "0") + "-" + String(daysInMonth).padStart(2, "0");
  const events = rows.filter((row) => row.visible !== false && !!row.title).map((row) => {
    const start = calendarDate(row.eventDate);
    const end = calendarDate(row.eventEndDate) || start;
    return { row, start, end };
  }).filter((item) => item.start && item.end && item.end >= item.start && item.end >= monthStart && item.start <= monthEnd);
  const monthHolidays = holidays.filter((item) => item.date >= monthStart && item.date <= monthEnd);
  const today = new Date();
  const todayKey = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");

  doc.querySelectorAll<HTMLElement>("[data-calendar-grid]").forEach((grid) => {
    grid.replaceChildren();
    for (let index = 0; index < cellCount; index += 1) {
      const date = new Date(Date.UTC(year, month - 1, index - firstWeekday + 1));
      const key = date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0") + "-" + String(date.getUTCDate()).padStart(2, "0");
      const inMonth = date.getUTCMonth() === month - 1;
      const cellEvents = inMonth ? events.filter((item) => item.start <= key && item.end >= key) : [];
      const cellHolidays = inMonth ? monthHolidays.filter((item) => item.date === key) : [];
      const cell = doc.createElement("button");
      cell.type = "button";
      cell.setAttribute("aria-label", calendarThaiDate(key) + " ดูกิจกรรมวันนี้");
      cell.className = "text-left min-h-[76px] sm:min-h-[92px] min-w-0 rounded-lg border p-1.5 flex flex-col gap-1 " +
        (inMonth ? "border-[#eee6ef] bg-white " : "border-transparent bg-[#faf7fc] text-[#b8aeba] ") +
        (key === todayKey ? "ring-2 ring-[#94007D] ring-inset " : "") + (state.__ypCalendarSelectedDate===key ? "border-[#94007D] bg-[#fff0fa] ring-2 ring-[#94007D]" : "hover:border-[#c78bc2]");
      const number = doc.createElement("span");
      number.className = "text-xs sm:text-sm font-semibold tabular-nums " + (inMonth ? "text-[#34283a]" : "text-[#b8aeba]");
      number.textContent = String(date.getUTCDate());
      cell.appendChild(number);
      const markers = cellHolidays.map((holiday) => ({ title: holiday.title, kind: "holiday", color: "#211C8A" }))
        .concat(cellEvents.map((item) => ({ title: item.row.title || "กิจกรรม", kind: "event", color: calendarEventColor(item.row.id) })));
      markers.slice(0, 3).forEach((marker) => {
        const chip = doc.createElement("span");
        chip.className = "block truncate rounded px-1 py-0.5 text-[9px] leading-3 sm:text-[10px]";
        chip.style.backgroundColor = marker.kind === "holiday" ? "#211C8A1A" : marker.color + "1A";
        chip.style.color = marker.kind === "holiday" ? "#211C8A" : marker.color;
        chip.textContent = marker.title;
        chip.title = marker.title;
        cell.appendChild(chip);
      });
      if (markers.length > 3) {
        const more = doc.createElement("span");
        more.className = "text-[9px] text-[#756879]";
        more.textContent = "+" + (markers.length - 3) + " รายการ";
        cell.appendChild(more);
      }
      cell.addEventListener("click",()=>{state.__ypCalendarSelectedDate=key;renderCalendar(doc,state.__ypCalendarRows||[],state.__ypCalendarHolidays||[]);});
      grid.appendChild(cell);
    }
  });

  const scheduleItems = events.map((item) => ({
    date: item.start < monthStart ? monthStart : item.start,
    title: item.row.title || "กิจกรรม",
    detail: [
      item.start !== item.end ? calendarThaiDate(item.start) + " – " + calendarThaiDate(item.end) : calendarThaiDate(item.start),
      item.row.startTime && item.row.endTime ? item.row.startTime + "–" + item.row.endTime + " น." : item.row.startTime ? item.row.startTime + " น." : "",
      item.row.location || "",
      item.row.description || "",
    ].filter(Boolean).join(" · "),
    kind: "event",
    color: calendarEventColor(item.row.id),
  })).concat(monthHolidays.map((holiday) => ({
    date: holiday.date, title: holiday.title, detail: calendarThaiDate(holiday.date), kind: "holiday", color: "#211C8A",
  }))).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

  doc.querySelectorAll<HTMLElement>("[data-calendar-schedule]").forEach((list) => {
    list.replaceChildren();
    const selectedDate=state.__ypCalendarSelectedDate;
    const shownItems=selectedDate?scheduleItems.filter(item=>item.date===selectedDate || (item.kind==="event" && events.some(event=>event.row.title===item.title && event.start<=selectedDate && event.end>=selectedDate))):scheduleItems;
    const toolbar=doc.querySelector<HTMLElement>("[data-calendar-schedule-title]");
    if(toolbar){toolbar.textContent=selectedDate?"รายการวันที่ "+calendarThaiDate(selectedDate):"กำหนดการสำคัญใน"+monthLabel;let reset=doc.querySelector<HTMLButtonElement>("[data-calendar-reset]");if(!reset){reset=doc.createElement("button");reset.type="button";reset.dataset.calendarReset="true";reset.className="ml-3 rounded-full border border-[#e7dce8] px-3 py-1 text-xs font-semibold text-[#94007D]";toolbar.insertAdjacentElement("afterend",reset);}reset.textContent=selectedDate?"ดูทั้งเดือน":"ดูทั้งเดือน";reset.style.display=selectedDate?"inline-flex":"none";reset.onclick=()=>{state.__ypCalendarSelectedDate="";renderCalendar(doc,state.__ypCalendarRows||[],state.__ypCalendarHolidays||[]);};}
    if (!shownItems.length) {
      const empty = doc.createElement("p");
      empty.className = "rounded-xl border border-dashed border-[#dfd0e1] p-5 text-center text-sm text-[#817584]";
      empty.textContent = "ไม่มีรายการในเดือนนี้";
      list.appendChild(empty);
      return;
    }
    shownItems.forEach((item) => {
      const card = doc.createElement("article");
      card.className = "rounded-xl border border-[#eee6ef] bg-[#faf7fc] p-3 flex items-start gap-3";
      const dateBox = doc.createElement("div");
      dateBox.className = "w-14 shrink-0 rounded-lg px-2 py-2 text-center text-white";
      dateBox.style.backgroundColor = item.color;
      const day = doc.createElement("span");
      day.className = "block text-xl font-bold leading-none tabular-nums";
      day.textContent = String(Number(item.date.slice(8, 10)));
      const monthText = doc.createElement("span");
      monthText.className = "mt-1 block text-[11px]";
      monthText.textContent = new Intl.DateTimeFormat("th-TH", { month: "short", timeZone: "UTC" }).format(new Date(item.date + "T00:00:00Z"));
      dateBox.append(day, monthText);
      const content = doc.createElement("div");
      content.className = "min-w-0 flex-1";
      const heading = doc.createElement("h3");
      heading.className = "text-sm font-semibold text-[#211C8A]";
      heading.textContent = item.title;
      const detail = doc.createElement("p");
      detail.className = "mt-1 text-xs leading-5 text-[#756879]";
      detail.textContent = item.detail;
      content.append(heading, detail);
      card.append(dateBox, content);
      list.appendChild(card);
    });
  });

  if (!state.__ypCalendarBound) {
    state.__ypCalendarBound = true;
    const changeMonth = (amount: number) => {
      const current = (state.__ypCalendarMonth || monthValue).split("-").map(Number);
      const next = new Date(Date.UTC(current[0], current[1] - 1 + amount, 1));
      state.__ypCalendarMonth = String(next.getUTCFullYear()) + "-" + String(next.getUTCMonth() + 1).padStart(2, "0");
      renderCalendar(doc, state.__ypCalendarRows || [], state.__ypCalendarHolidays || []);
    };
    doc.querySelectorAll<HTMLElement>("[data-calendar-prev]").forEach((button) => button.addEventListener("click", () => changeMonth(-1)));
    doc.querySelectorAll<HTMLElement>("[data-calendar-next]").forEach((button) => button.addEventListener("click", () => changeMonth(1)));
  }
}

function hidePublicExamples(doc: Document, pageKey: string) {
  // Stitch HTML supplies structure only. Its example records must stay hidden
  // until a real Firestore snapshot replaces the template with published data.
  const selectors: Record<string, string[]> = {
    "project-tracking": ["article.project-card"],
    "past-activities": ["main > section:nth-of-type(2) article"],
    gallery: ['article[data-component-id="card-gallery"]'],
    policies: ['article[data-component-id="card-policy"]', "article.project-card", "main > section:nth-of-type(2) article"],
    achievements: ['article[data-component-id="card-achievement"]'],
    calendar: ["aside article"],
    faq: ["main details"],
  };
  (selectors[pageKey] || []).forEach((selector) => {
    doc.querySelectorAll<HTMLElement>(selector).forEach((element) => {
      element.style.display = "none";
      element.setAttribute("aria-hidden", "true");
    });
  });

  if (pageKey === "contact") {
    doc.querySelectorAll<HTMLElement>("main article").forEach((card) => {
      card.style.display = "none";
      card.setAttribute("aria-hidden", "true");
    });
  }

  if (pageKey === "online-voting") {
    doc.querySelectorAll<HTMLElement>("#vote-form label.vote-option, #vote-results-list > *").forEach((element) => {
      element.remove();
    });
  }

  if (pageKey === "home") {
    const hero = doc.querySelector<HTMLElement>("#hero-slides");
    if (hero) { hero.style.visibility = "hidden"; hero.style.display = "none"; }
    doc.querySelectorAll<HTMLElement>("section#activities article, section#projects article").forEach((card) => {
      card.style.display = "none";
      card.setAttribute("aria-hidden", "true");
    });
    const mobileHero = doc.querySelector<HTMLElement>("main#top > section[aria-label='แบนเนอร์ประชาสัมพันธ์'] img");
    if (mobileHero) {
      mobileHero.style.display = "none";
      const imageWrapper = mobileHero.parentElement;
      if (imageWrapper && Array.from(imageWrapper.children).every((child) => child === mobileHero)) {
        imageWrapper.style.display = "none";
        imageWrapper.style.height = "0";
        imageWrapper.style.minHeight = "0";
      }
    }
  }

}


function installMobileLayout(doc: Document, pageKey: string) {
  if (!doc.head || doc.getElementById("yp-mobile-responsive-overrides")) return;
  const style = doc.createElement("style");
  style.id = "yp-mobile-responsive-overrides";
  style.textContent = `
    *, *::before, *::after { box-sizing: border-box; }
    html { width: 100%; max-width: 100%; -webkit-text-size-adjust: 100%; scroll-padding-top: 76px; }
    body { width: 100%; min-width: 320px; max-width: 100%; margin: 0; overflow-x: hidden; }
    body > div { width: 100% !important; max-width: 100% !important; min-height: 100dvh !important; }
    main, section, article, header, footer, nav, form, aside { min-width: 0; }
    img, video, canvas, svg { max-width: 100%; }
    table { width: 100%; max-width: 100%; }
    button, a, input, select, textarea { max-width: 100%; touch-action: manipulation; }
    input, select, textarea { font-size: 16px !important; }
    [role="dialog"], [role="alertdialog"] {
      width: min( calc(100vw - 24px), 560px );
      max-width: calc(100vw - 24px);
      max-height: calc(100dvh - 24px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    .overflow-x-auto, [data-scroll-x], .table-scroll {
      max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch;
    }
    @media (max-width: 767px) {
      header { width: 100%; }
      header > div { width: 100% !important; max-width: 100% !important; min-height: 64px; height: auto !important; padding: 10px 14px !important; gap: 10px; }
      header > div > a:first-child { min-width: 0; flex: 1 1 auto; }
      header > div > a:first-child img { width: 36px; height: 36px; flex: 0 0 36px; }
      header > div > a:first-child span { overflow-wrap: anywhere; }
      header > div > div:last-child { gap: 6px; }
      header > div > div:last-child > a { padding: 8px 10px !important; font-size: 12px !important; }
      main { width: 100% !important; max-width: 100% !important; padding-left: 14px !important; padding-right: 14px !important; }
      main > section { width: 100%; max-width: 100%; }
      main > section[aria-label="แบนเนอร์ประชาสัมพันธ์"] { padding-left: 0 !important; padding-right: 0 !important; }
      main > section[aria-label="แบนเนอร์ประชาสัมพันธ์"]::before { display: none; }
      main > section[aria-label="แบนเนอร์ประชาสัมพันธ์"] > div { border-radius: 18px; }
      main > section[aria-label="แบนเนอร์ประชาสัมพันธ์"] img { width: 100%; height: auto; object-fit: cover; }
      [class*="max-w-[1200px]"], [class*="max-w-[1160px]"], [class*="max-w-[1100px]"] { max-width: 100% !important; }
      [class*="px-gutter-lg"], [class*="px-8"], [class*="px-10"] { padding-left: 14px !important; padding-right: 14px !important; }
      [class*="py-section-sm"], [class*="py-section-lg"] { padding-top: 28px !important; padding-bottom: 28px !important; }
      [class*="gap-gutter-xl"] { gap: 22px !important; }
      .grid-cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
      .grid-cols-3 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
      .text-display-lg { font-size: clamp(30px, 8vw, 42px) !important; line-height: 1.2 !important; }
      .text-headline-lg { font-size: clamp(24px, 6.5vw, 32px) !important; line-height: 1.28 !important; }
      .text-title-lg { overflow-wrap: anywhere; }
      .flex-row { flex-wrap: wrap; }
      .flex-row > * { min-width: 0; }
      button, a { min-height: 42px; }
      #yp-shared-footer > div { padding-left: 14px !important; padding-right: 14px !important; }
    }
    @media (max-width: 420px) {
      .grid-cols-2 { grid-template-columns: repeat(1, minmax(0, 1fr)) !important; }
      main { padding-left: 12px !important; padding-right: 12px !important; }
      header > div { padding-left: 12px !important; padding-right: 12px !important; }
    }
  `;
  doc.head.appendChild(style);

  // Replace the desktop-only navigation with one consistent mobile menu.
  const header = doc.querySelector<HTMLElement>("body > div > header, body > header, header");
  const headerInner = header?.firstElementChild as HTMLElement | null;
  if (header && headerInner && !doc.getElementById("yp-mobile-menu-toggle")) {
    const oldNav = headerInner.querySelector("nav");
    if (oldNav) oldNav.style.display = "none";
    const actions = headerInner.lastElementChild as HTMLElement | null;
    if (actions) {
      const toggle = doc.createElement("button");
      toggle.id = "yp-mobile-menu-toggle";
      toggle.type = "button";
      toggle.setAttribute("aria-label", "เปิดเมนู");
      toggle.setAttribute("aria-expanded", "false");
      toggle.textContent = "☰";
      toggle.style.cssText = "display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border:1px solid #ead7e7;border-radius:50%;background:#fff;color:#94007D;font-size:22px;flex:0 0 42px";
      actions.appendChild(toggle);
      const menu = doc.createElement("nav");
      menu.id = "yp-mobile-main-menu";
      menu.setAttribute("aria-label", "เมนูหลักบนมือถือ");
      menu.style.cssText = "display:none;position:sticky;top:0;z-index:39;padding:12px 14px 16px;background:#fff;border-bottom:1px solid #ead7e7;box-shadow:0 10px 24px rgba(40,10,50,.08);grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
      const links = [
        ["/", "หน้าหลัก"], ["/activities", "กิจกรรม"],
        ["/organization", "โครงสร้างสภาฯ"], ["/calendar", "ปฏิทินกิจกรรม"],
        ["/past-activities", "กิจกรรมที่ผ่านมา"], ["/gallery", "คลังภาพ"],
        ["/policies", "นโยบายและแผนงาน"], ["/achievements", "ผลงานสภาฯ"],
        ["/feedback", "เสนอความคิดเห็น"], ["/online-voting", "โหวตออนไลน์"],
        ["/faq", "คำถามที่พบบ่อย"], ["/contact", "ช่องทางติดต่อ"]
      ];
      links.forEach(([href, label]) => {
        const link = doc.createElement("a");
        link.href = href;
        link.textContent = label;
        link.style.cssText = "display:flex;align-items:center;min-height:44px;padding:9px 12px;border-radius:12px;background:#faf5fa;color:#33203a;text-decoration:none;font:600 13px/1.4 'Noto Sans Thai',sans-serif";
        menu.appendChild(link);
      });
      header.insertAdjacentElement("afterend", menu);
      toggle.addEventListener("click", () => {
        const open = menu.style.display !== "grid";
        menu.style.display = open ? "grid" : "none";
        toggle.setAttribute("aria-expanded", String(open));
        toggle.textContent = open ? "×" : "☰";
      });
    }
  }
  if (pageKey === "home") {
    doc.querySelectorAll<HTMLElement>('main#top > section[aria-label="แบนเนอร์ประชาสัมพันธ์"] img').forEach((image) => {
      if (image.style.display === "none" || image.hidden) {
        const wrapper = image.parentElement;
        if (wrapper && Array.from(wrapper.children).every((child) => child === image)) wrapper.style.display = "none";
      }
    });
  }
}

type Props = { desktopSrc: string; mobileSrc: string; title: string; pageKey: string };

export default function StitchFrame({ desktopSrc, mobileSrc, title, pageKey }: Props) {
  const desktopRef = useRef<HTMLIFrameElement>(null);
  const mobileRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frames = [desktopRef.current, mobileRef.current].filter(Boolean) as HTMLIFrameElement[];
    // Match the same device-capability media queries used by globals.css.
    // A width-only check can attach Firebase listeners to the hidden iframe on
    // touch tablets or narrow desktop windows, leaving the visible page empty.
    const desktopMediaQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const activeFrame = () => desktopMediaQuery.matches ? desktopRef.current : mobileRef.current;
    const frameCleanups = new Map<HTMLIFrameElement, (() => void)[]>();
    const detach = (frame: HTMLIFrameElement) => {
      frameCleanups.get(frame)?.forEach((cleanup) => cleanup());
      frameCleanups.delete(frame);
      attachedDocuments.delete(frame);
    };

    const attachedDocuments = new Map<HTMLIFrameElement, Document>();
    const attach = (frame: HTMLIFrameElement) => {
      if (frame !== activeFrame()) return;
      const frameDoc = frame.contentDocument;
      if (!frameDoc) return;
      // pageshow, visibilitychange and iframe load can fire close together.
      // Reattaching the same document would tear down and recreate every live
      // Firestore subscription, causing flicker and brief empty states.
      if (attachedDocuments.get(frame) === frameDoc && frameCleanups.has(frame)) return;
      detach(frame);
      attachedDocuments.set(frame, frameDoc);
      const localCleanups: (() => void)[] = [];
      // Normalize the visible header immediately; do not wait for Firebase listeners.
      normalizeCouncilHeader(frameDoc);
      // Dedicated Stitch mobile screens already contain their own responsive layout and menu.
      // Keep the generic mobile patch only as a fallback when no mobile screen is supplied.
      if (frame === mobileRef.current && !mobileSrc) installMobileLayout(frameDoc, pageKey);
      hidePublicExamples(frameDoc, pageKey);
      if (pageKey === "policies") {
        const heading = frameDoc.querySelector<HTMLElement>("main h1");
        if (heading) heading.textContent = "นโยบายและแผนงาน";
        frameDoc.querySelector("[data-yp-project-list]")?.closest("section")?.remove();
      }
      // Keep the main homepage banner visible on both desktop and mobile.
      // Only hide static demo project cards; live content is rendered from Firestore.
      if (pageKey === "home") {
        frameDoc.querySelectorAll<HTMLElement>("section#projects article").forEach((card) => { card.style.display = "none"; });
      }
      if (pageKey === "project-tracking") {
        frameDoc.querySelectorAll<HTMLElement>("article.project-card").forEach((card) => { card.style.display = "none"; });
        frameDoc.querySelectorAll<HTMLElement>(".filter-tab").forEach((button) => {
          button.textContent = (button.textContent || "").replace(/\s*\(\d+\)/, "");
        });
      }
      if (pageKey === "achievements") frameDoc.querySelectorAll<HTMLElement>('article[data-component-id="card-achievement"]').forEach(card => { card.style.display = "none"; });
      if (pageKey === "past-activities") frameDoc.querySelectorAll<HTMLElement>('article[data-component-id="card-past"]').forEach(card => { card.style.display = "none"; });
      connectNavigation(frame, pageKey, frame === mobileRef.current);
      const firestore = db;
      if (!firestore) {
        console.error(
          "[SCYP] Firebase is not configured. Check .env.local and the NEXT_PUBLIC_FIREBASE_* values, then restart the Next.js dev server."
        );
        if (process.env.NODE_ENV !== "production" && frameDoc.body && !frameDoc.getElementById("yp-firebase-setup-notice")) {
          const notice = frameDoc.createElement("div");
          notice.id = "yp-firebase-setup-notice";
          notice.setAttribute("role", "status");
          notice.textContent = "ระบบยังเชื่อมต่อ Firebase ไม่ได้ กรุณาตรวจสอบไฟล์ .env.local และค่า NEXT_PUBLIC_FIREBASE_* แล้วรีสตาร์ตเซิร์ฟเวอร์";
          notice.style.cssText = "position:relative;z-index:50;margin:12px auto;max-width:900px;padding:12px 16px;border:1px solid #e8b4cc;border-radius:12px;background:#fff4f8;color:#7a174f;font:500 13px/1.65 'Noto Sans Thai',sans-serif";
          frameDoc.body.prepend(notice);
        }
        frameCleanups.set(frame, localCleanups);
        return;
      }
      let activeAcademicYear = "";
      let homeNewsItems: HomeNews[] = [];
      let votingItems: PublicRow[] = [];
      const stopBranding = onSnapshot(doc(firestore, "settings", "global"), (snapshot) => {
        applyBranding(frameDoc, snapshot.data()?.branding as Branding | undefined);
      });
      const stopContact = pageKey === "contact" ? onSnapshot(doc(firestore, "settings", "global"), (snapshot) => {
        applyContactSettings(frameDoc, snapshot.data()?.contact as ContactSettings | undefined);
      }) : () => {};
      const overridesQuery = query(collection(firestore, "uiTextOverrides"), where("pageKey", "==", pageKey));
      const stopHomeNews = pageKey === "home" ? onSnapshot(query(collection(firestore, "news"), or(where("status", "==", "published"), where("visible", "==", true))), (snapshot) => {
        const items = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as HomeNews))
          .filter((item) => item.visible !== false && (item.status === "published" || item.visible === true));
        homeNewsItems = items;
        renderHomeAnnouncement(frameDoc, items, activeAcademicYear);
        renderHomeNews(frameDoc, items, activeAcademicYear);
      }) : () => {};
      let homePolicyItems: PublicRow[] = [];
      let homePoliciesReady = false;
      const renderHomePolicyActivities = () => {
        if (pageKey === "home" && homePoliciesReady) {
          renderHomeAnnualActivities(frameDoc, homePolicyItems, activeAcademicYear);
        }
      };
      const stopHomePolicies = pageKey === "home" ? onSnapshot(query(collection(firestore, "policies"), or(where("status", "==", "published"), where("visible", "==", true))), (snapshot) => {
        homePolicyItems = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as PublicRow));
        homePoliciesReady = true;
        renderHomePolicyActivities();
      }, (error) => console.error("Homepage policy subscription failed:", error)) : () => {};
      const pageConfig = publicPageConfig[pageKey];
      let publicRows:PublicRow[]=[];let publicYears:string[]=[];let faqCategories:FaqCategoryRow[]=[];
      const renderPageRows=()=>{
        if(pageKey==="faq")renderFaq(frameDoc,publicRows,faqCategories);else if(pageKey!=="calendar"&&pageConfig)renderPublicCards(frameDoc,pageKey,publicRows,publicYears,activeAcademicYear);
        if(pageKey==="organization")renderOrganization(frameDoc,publicRows,publicYears,activeAcademicYear);
      };
      const stopActiveAcademicYear = onSnapshot(doc(firestore,"settings","global"),snapshot=>{
        const configuredYear=String(snapshot.data()?.activeAcademicYear||"");
        activeAcademicYear=ACADEMIC_YEAR_PATTERN.test(configuredYear)?configuredYear:"";
        frameDoc.documentElement.dataset.ypAcademicYear=activeAcademicYear;
        applyCouncilIdentity(frameDoc,activeAcademicYear);
        if(pageKey==="policies"){
          const pageHeading=frameDoc.querySelector<HTMLElement>("main h1");
          const headingText="นโยบายและแผนงาน ปีการศึกษา "+activeAcademicYear;
          if(pageHeading) pageHeading.textContent=headingText;
        }
        if(pageKey==="home"){
          if(homeNewsItems.length){
            renderHomeAnnouncement(frameDoc,homeNewsItems,activeAcademicYear);
            renderHomeNews(frameDoc,homeNewsItems,activeAcademicYear);
          }
          renderHomePolicyActivities();
        }
        if(pageKey==="online-voting") renderVotingHub(frameDoc,votingItems,activeAcademicYear);
        renderPageRows();
      });
      const stopAcademicYears=onSnapshot(collection(firestore,"academicYears"),snapshot=>{publicYears=snapshot.docs.map(item=>String(item.id||item.data().year||item.data().academicYear||"")).filter(year=>/^25\d{2}$/.test(year));renderPageRows();});
      let calendarBaseRows: PublicRow[] = [];
      let calendarActivityRows: PublicRow[] = [];
      const renderCombinedCalendar = () => {
        if (pageKey !== "calendar") return;
        const calendarDoc = frameDoc as CalendarDocument;
        renderCalendar(
          frameDoc,
          mergeCalendarEventRows(calendarBaseRows, calendarActivityRows),
          mergeCalendarHolidays(calendarDoc.__ypCalendarAutomaticHolidays || []),
        );
      };
      const publicSource = pageConfig ? (pageKey === "policies" ? query(collection(firestore, pageConfig.collection), or(where("status", "==", "published"), where("visible", "==", true))) : pageKey === "past-activities" ? query(collection(firestore, pageConfig.collection), or(where("status", "==", "published"), where("visible", "==", true))) : query(collection(firestore, pageConfig.collection), where("visible", "==", true))) : null;
      const stopPublicCollection = publicSource ? onSnapshot(publicSource, (snapshot) => {
        const rows=snapshot.docs.map(item=>({id:item.id,...item.data()} as PublicRow));publicRows=pageKey==="past-activities"?rows.filter(row=>row.status==="published"||row.visible===true||(row.visible===undefined&&!row.status)).map(row=>({...row,visible:true})):rows;
        frameDoc.querySelector("[data-yp-public-load-error]")?.remove();
        if (pageKey === "calendar") {
          calendarBaseRows = rows;
          const errorNode = frameDoc.querySelector<HTMLElement>("[data-calendar-error]");
          if (errorNode) errorNode.textContent = "";
          renderCombinedCalendar();
        } else {
          renderPageRows();
        }
      }, (error) => {
        if (pageKey === "calendar") {
          const errorNode = frameDoc.querySelector<HTMLElement>("[data-calendar-error]");
          if (errorNode) errorNode.textContent = "โหลดกิจกรรมไม่สำเร็จ: " + error.message;
        } else {
          console.error("Public content subscription failed:", pageKey, error);
          let errorNode = frameDoc.querySelector<HTMLElement>("[data-yp-public-load-error]");
          if (!errorNode) {
            errorNode = frameDoc.createElement("p");
            errorNode.dataset.ypPublicLoadError = "true";
            errorNode.setAttribute("role", "alert");
            errorNode.className = "my-5 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700";
            frameDoc.querySelector("main")?.appendChild(errorNode);
          }
          errorNode.textContent = "โหลดข้อมูลหน้านี้ไม่สำเร็จ กรุณารีเฟรชหรือติดต่อผู้ดูแลระบบ";
        }
      }) : () => {};
      const stopCalendarActivities = pageKey === "calendar" ? onSnapshot(
        // Published activities are saved with visible=true by AdminNewsManager.
        // Query this public visibility field directly so Firestore rules can
        // authorize the listener consistently (the previous OR query could
        // fail when the status branch was not permitted by the rules).
        query(collection(firestore, "news"), where("visible", "==", true)),
        (snapshot) => {
          calendarActivityRows = snapshot.docs
            .map(item => ({ id: item.id, ...item.data() } as PublicRow))
            .filter(row => {
              const rawType = String(row.type ?? row.category ?? row.contentType ?? "").trim().toLocaleLowerCase("th-TH");
              const isActivity = ["กิจกรรม", "activity", "activities", "event", "events"].includes(rawType);
              const hasDate = !!calendarDate(row.eventDate);
              return isActivity && hasDate && row.visible === true && row.status !== "draft";
            })
            .map(row => ({
              ...row,
              eventDate: calendarDate(row.eventDate),
              eventEndDate: calendarDate(row.eventEndDate) || calendarDate(row.eventDate),
              visible: true,
            }));
          const errorNode = frameDoc.querySelector<HTMLElement>("[data-calendar-error]");
          if (errorNode) errorNode.textContent = "";
          renderCombinedCalendar();
        },
        (error) => {
          const errorNode = frameDoc.querySelector<HTMLElement>("[data-calendar-error]");
          if (errorNode) errorNode.textContent = "โหลดกิจกรรมจากหน้ากิจกรรมไม่สำเร็จ: " + error.message;
          console.error("Calendar activity subscription failed:", error);
        },
      ) : () => {};
      if (pageKey === "calendar") {
        const calendarDoc = frameDoc as CalendarDocument;
        const controller = new AbortController();
        fetch("/api/calendar/holidays", { cache: "no-store", signal: controller.signal })
          .then(async (response) => {
            if (!response.ok) throw new Error("โหลดวันสำคัญอัตโนมัติไม่สำเร็จ (" + response.status + ")");
            return response.json() as Promise<{ holidays?: CalendarHoliday[] }>;
          })
          .then((result) => {
            calendarDoc.__ypCalendarAutomaticHolidays = mergeCalendarHolidays(Array.isArray(result.holidays) ? result.holidays : []);
            calendarDoc.__ypCalendarHolidays = calendarDoc.__ypCalendarAutomaticHolidays;
            renderCombinedCalendar();
          })
          .catch((error: unknown) => {
            if (error instanceof Error && error.name === "AbortError") return;
            const errorNode = frameDoc.querySelector<HTMLElement>("[data-calendar-error]");
            if (errorNode) errorNode.textContent = "โหลดวันสำคัญอัตโนมัติไม่สำเร็จ: " + (error instanceof Error ? error.message : "เกิดข้อผิดพลาด");
          });
        localCleanups.push(() => controller.abort());
      }
      const stopOrganization = pageKey==="organization" ? onSnapshot(query(collection(firestore,"organizationMembers"),where("visible","==",true)),snapshot=>{
        const rows=snapshot.docs.map(item=>({id:item.id,...item.data()} as PublicRow));
        renderOrganization(frameDoc,rows,publicYears,activeAcademicYear);
      }) : () => {};
      const stopFaqCategories = pageKey === "faq" ? onSnapshot(
        query(collection(firestore, "faqCategories"), where("visible", "==", true)),
        snapshot => {
          faqCategories = snapshot.docs
            .map(item => ({ id: item.id, title: String(item.data().title || ""), sortOrder: Number(item.data().sortOrder) || 0 }))
            .filter(item => item.title)
            .sort((a,b) => a.sortOrder - b.sortOrder);
          renderFaq(frameDoc, publicRows, faqCategories);
        },
      ) : () => {};
      const stopPoll = pageKey==="online-voting" ? onSnapshot(query(collection(firestore,"polls"),where("status","==","open")),snapshot=>{
        const polls=snapshot.docs.map(item=>({id:item.id,...item.data()} as PublicRow)).filter(p=>p.visible!==false);
        votingItems=polls;
        renderVotingHub(frameDoc,polls,activeAcademicYear);
      },error=>{
        console.error("[SCYP] Public voting polls could not be loaded:",error);
        let notice=frameDoc.getElementById("yp-voting-load-error");
        if(!notice){notice=frameDoc.createElement("p");notice.id="yp-voting-load-error";notice.setAttribute("role","alert");notice.className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700";const main=frameDoc.querySelector("main");main?.prepend(notice);}
        notice.textContent="โหลดหัวข้อโหวตไม่สำเร็จ กรุณาลองใหม่อีกครั้งหรือติดต่อผู้ดูแลระบบ";
      }) : () => {};
      const stopVotingAuth = pageKey==="online-voting" && auth ? onAuthStateChanged(auth,user=>{updateVotingAuthUI(frameDoc,user);if(user)showSchoolEmailRequiredModal(frameDoc,user);else{const state=frameDoc as Document & {__ypSchoolEmailModal?:HTMLElement;__ypSchoolEmailLoginPending?:boolean};if(!state.__ypSchoolEmailLoginPending){state.__ypSchoolEmailModal?.remove();state.__ypSchoolEmailModal=undefined;}}const state=frameDoc as Document & {__ypVotingPolls?:PublicRow[];__ypSelectedPollId?:string};renderActivePoll(frameDoc,(state.__ypVotingPolls||[]).find(p=>p.id===state.__ypSelectedPollId));}) : () => {};
      const stopText = onSnapshot(overridesQuery, (snapshot) => {
        const overrides = snapshot.docs.map((item) => item.data()).filter((item) =>
          typeof item.originalText === "string" && typeof item.replacementText === "string"
        ) as TextOverride[];
        applyTextOverrides(frameDoc, overrides);
      });
      localCleanups.push(stopBranding, stopActiveAcademicYear, stopText, stopContact, stopHomeNews, stopHomePolicies, stopAcademicYears, stopPublicCollection, stopCalendarActivities, stopOrganization, stopPoll, stopFaqCategories, stopVotingAuth);
      frameCleanups.set(frame, localCleanups);
    };

    const listeners = frames.map((frame) => {
      const handler = () => {
        if (frame === activeFrame()) attach(frame);
      };
      frame.addEventListener("load", handler);
      return () => frame.removeEventListener("load", handler);
    });

    const syncActiveFrame = () => {
      const active = activeFrame();
      frames.forEach((frame) => {
        if (frame === active) {
          if (frame.contentDocument?.readyState === "complete") attach(frame);
        } else {
          detach(frame);
        }
      });
    };

    const handlePageShow = () => syncActiveFrame();
    const handlePopState = () => syncActiveFrame();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") syncActiveFrame();
    };

    desktopMediaQuery.addEventListener("change", syncActiveFrame);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    syncActiveFrame();

    return () => {
      listeners.forEach((cleanup) => cleanup());
      desktopMediaQuery.removeEventListener("change", syncActiveFrame);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      frames.forEach(detach);
    };
  }, [pageKey, mobileSrc]);

  return (
    <main className="min-h-screen w-full overflow-x-auto overflow-y-hidden bg-white">
      <iframe ref={desktopRef} title={title + " — Desktop"} src={desktopSrc} className="scyp-frame-desktop hidden h-[100dvh] w-full border-0 opacity-100 transition-opacity duration-700 lg:block" />
      <iframe ref={mobileRef} title={title + " — Mobile"} src={mobileSrc || desktopSrc} className="scyp-frame-mobile block h-[100dvh] w-full border-0 opacity-100 transition-opacity duration-700 lg:hidden" />
    </main>
  );
}
