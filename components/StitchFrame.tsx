"use client";

const routeByAnchor: Record<string, string> = {
  activities: "/activities",
  all: "/activities",
  projects: "/project-tracking",
  voting: "/online-voting",
  organization: "/organization",
  contact: "/contact",
  calendar: "/calendar",
  "past-activities": "/past-activities",
  gallery: "/gallery",
  policies: "/policies",
  achievements: "/achievements",
  faq: "/faq",
  feedback: "/feedback",
  admin: "/admin/dashboard"
};

function connectNavigation(frame: HTMLIFrameElement) {
  const doc = frame.contentDocument;
  if (!doc) return;

  doc.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((anchor) => {
    if (anchor.dataset.ypNavigationBound === "true") return;

    const href = anchor.getAttribute("href") || "";
    const isHashLink = href.startsWith("#");
    const isInternalRoute = href.startsWith("/") && !href.startsWith("//");
    if (!isHashLink && !isInternalRoute) return;

    anchor.dataset.ypNavigationBound = "true";
    anchor.addEventListener("click", (event) => {
      if (isHashLink) {
        const key = href.slice(1);
        const destination = routeByAnchor[key];
        if (!destination) return;
        event.preventDefault();
        window.location.assign(destination);
        return;
      }

      event.preventDefault();
      window.location.assign(href);
    });
  });
}

type Props = {
  desktopSrc: string;
  mobileSrc: string;
  title: string;
};

export default function StitchFrame({ desktopSrc, mobileSrc, title }: Props) {
  return (
    <main className="min-h-screen w-full overflow-hidden bg-white">
      <iframe
        title={title + " — Desktop"}
        src={desktopSrc}
        onLoad={(event) => connectNavigation(event.currentTarget)}
        className="hidden h-[100dvh] w-full border-0 md:block"
      />
      <iframe
        title={title + " — Mobile"}
        src={mobileSrc}
        onLoad={(event) => connectNavigation(event.currentTarget)}
        className="block h-[100dvh] w-full border-0 md:hidden"
      />
    </main>
  );
}
