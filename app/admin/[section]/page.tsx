import { notFound } from "next/navigation";
import AdminWorkspace from "@/components/AdminWorkspace";

const adminSections = [
  "dashboard",
  "news",
  "projects",
  "voting",
  "organization",
  "pages",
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
  if (!adminSections.includes(section as AdminSection)) notFound();

  return <AdminWorkspace section={section as AdminSection} />;
}
