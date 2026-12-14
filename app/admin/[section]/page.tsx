import { notFound, redirect } from "next/navigation";
import AdminWorkspace from "@/components/AdminWorkspace";
import AdminGate from "@/components/AdminGate";

const adminSections = [
  "dashboard",
  "news",
  "voting",
  "organization",
  "pages",
  "text-editor",
  "branding",
  "contact",
  "feedback",
  "archive",
] as const;

type AdminSection = (typeof adminSections)[number];

export function generateStaticParams() {
  return adminSections.map((section) => ({ section }));
}

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (section === "projects") redirect("/admin/pages?tab=policies");
  if (!adminSections.includes(section as AdminSection)) notFound();

  return (
    <AdminGate>
      <AdminWorkspace section={section as AdminSection} />
    </AdminGate>
  );
}
