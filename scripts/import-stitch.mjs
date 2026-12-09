import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const zipPath = path.resolve(process.argv[2] || "stitch_y.p._student_council_platform.zip");
if (!fs.existsSync(zipPath)) {
  console.error("ไม่พบ ZIP:", zipPath);
  console.error("วางไฟล์ stitch_y.p._student_council_platform.zip ไว้ที่ root ของโปรเจกต์ แล้วรันคำสั่งนี้อีกครั้ง");
  process.exit(1);
}
const root = process.cwd();
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "yp-stitch-"));
execFileSync("unzip", ["-q", zipPath, "-d", temp]);
const sourceRoot = path.join(temp, "stitch_y.p._student_council_platform");
if (!fs.existsSync(sourceRoot)) throw new Error("โครงสร้าง ZIP ไม่ตรงกับไฟล์ต้นฉบับ Stitch ที่คาดไว้");

const pages = {
  "home": ["y.p._student_council_desktop", "y.p._student_council_mobile"],
  "online-voting": ["online_voting", "mobile_online_voting"],
  "project-tracking": ["project_tracking", "mobile_project_tracking"],
  "organization": ["organization", "mobile_organization"],
  "contact": ["contact", "mobile_contact"],
  "calendar": ["calendar", "mobile_calendar"],
  "past-activities": ["past_activities", "mobile_past_activities"],
  "gallery": ["gallery_google_drive", "mobile_gallery"],
  "policies": ["policies_plans", "mobile_policies"],
  "achievements": ["achievements", "mobile_achievements"],
  "faq": ["faq", "mobile_faq"],
  "admin-dashboard": ["admin_dashboard", "mobile_admin_dashboard"],
  "admin-news": ["admin_news", "mobile_admin_news"],
  "admin-projects": ["admin_projects", "mobile_admin_projects"],
  "admin-voting": ["admin_voting", "mobile_admin_voting"],
  "admin-organization": ["admin_organization", "mobile_admin_organization"],
  "admin-pages": ["faq_admin_pages", "mobile_faq_admin_pages"],
  "admin-feedback": ["admin_feedback", "mobile_admin_feedback"],
  "admin-archive": ["admin_archive", "mobile_admin_archive"]
};

const hrefMap = {
  "HomepageMobile.html": "/", "OnlineVotingMobile.html": "/online-voting",
  "ProjectTrackingMobile.html": "/project-tracking", "OrganizationMobile.html": "/organization",
  "ContactMobile.html": "/contact", "CalendarMobile.html": "/calendar",
  "PastActivitiesMobile.html": "/past-activities", "GalleryMobile.html": "/gallery",
  "PoliciesMobile.html": "/policies", "AchievementsMobile.html": "/achievements", "FAQMobile.html": "/faq",
  "AdminDashboard.html": "/admin/dashboard", "AdminDashboardMobile.html": "/admin/dashboard",
  "AdminNews.html": "/admin/news", "AdminNewsMobile.html": "/admin/news",
  "AdminProjects.html": "/admin/projects", "AdminProjectsMobile.html": "/admin/projects",
  "AdminVoting.html": "/admin/voting", "AdminVotingMobile.html": "/admin/voting",
  "AdminOrganization.html": "/admin/organization", "AdminOrganizationMobile.html": "/admin/organization",
  "AdminPages.html": "/admin/pages", "AdminPagesMobile.html": "/admin/pages",
  "AdminFeedback.html": "/admin/feedback", "AdminFeedbackMobile.html": "/admin/feedback",
  "AdminArchive.html": "/admin/archive", "AdminArchiveMobile.html": "/admin/archive"
};
const originalRoot = path.join(root, "design-source", "stitch");
const publicRoot = path.join(root, "public", "stitch");
fs.mkdirSync(originalRoot, { recursive: true }); fs.mkdirSync(publicRoot, { recursive: true });
let imported = 0;
for (const [slug, folders] of Object.entries(pages)) {
  for (const [index, device] of ["desktop", "mobile"].entries()) {
    const folder = folders[index];
    const sourceFile = path.join(sourceRoot, folder, "code.html");
    if (!fs.existsSync(sourceFile)) throw new Error("ไม่พบต้นแบบ: " + folder + "/code.html");
    const original = fs.readFileSync(sourceFile, "utf8");
    const originalDir = path.join(originalRoot, folder);
    fs.mkdirSync(originalDir, { recursive: true });
    fs.copyFileSync(sourceFile, path.join(originalDir, "code.html"));
    const rewritten = original.replace(/href=(["\'])(\.\.\/[^"\']+\.html)\1/g, (full, quote, href) => {
      const target = hrefMap[path.basename(href)];
      return target ? "href=" + quote + target + quote : full;
    });
    const outputDir = path.join(publicRoot, slug);
    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(path.join(outputDir, device + ".html"), rewritten);
    imported++;
  }
}
const docsDir = path.join(root, "docs"); fs.mkdirSync(docsDir, { recursive: true });
for (const doc of ["y.p._student_council_design_system.md", "architecture_tech_stack.md"]) {
  const source = path.join(sourceRoot, doc);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(docsDir, doc));
}
console.log("นำเข้าต้นแบบ Stitch สำเร็จ " + imported + " หน้าจอ (Desktop/Mobile)");
console.log("ต้นฉบับที่ไม่แก้ไข: design-source/stitch/");
console.log("ไฟล์สำหรับแสดงผลพร้อมปรับลิงก์: public/stitch/");