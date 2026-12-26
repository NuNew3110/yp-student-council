"use client";

import { usePathname } from "next/navigation";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import PublicSiteFooter from "@/components/PublicSiteFooter";

export default function PublicSiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  if (isAdmin) return <>{children}</>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PublicSiteHeader />
      <div className="w-full flex-1">{children}</div>
      <PublicSiteFooter />
    </div>
  );
}
