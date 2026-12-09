"use client";

import { useEffect, useRef } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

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

function connectHomeNavigation(doc: Document) {
  doc.querySelectorAll<HTMLImageElement>('img[alt*="ตราสภานักเรียน"]').forEach((logo) => {
    const target = logo.closest("a") ?? logo.parentElement;
    if (!target || target.getAttribute("data-yp-home-bound") === "true") return;
    target.setAttribute("data-yp-home-bound", "true");
    target.setAttribute("aria-label", "กลับสู่หน้าแรก Y.P. Student Council");
    target.setAttribute("title", "กลับสู่หน้าแรก");
    (target as HTMLElement).style.cursor = "pointer";
    target.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      window.location.assign("/");
    }, true);
  });
}

function addHomeButton(doc: Document) {
  if (doc.getElementById("yp-return-home")) return;
  const button = doc.createElement("button");
  button.id = "yp-return-home";
  button.type = "button";
  button.textContent = "⌂  กลับหน้าแรก";
  button.setAttribute("aria-label", "กลับสู่หน้าแรก Y.P. Student Council");
  button.style.cssText = [
    "position:fixed", "right:18px", "bottom:18px", "z-index:2147483000",
    "border:1px solid #e8c9e3", "border-radius:999px", "background:#ffffff",
    "color:#4b155b", "padding:10px 16px",
    "font:600 13px/1.2 'Noto Sans Thai',sans-serif",
    "box-shadow:0 4px 18px rgba(35,15,55,.14)", "cursor:pointer"
  ].join(";");
  button.addEventListener("click", () => window.location.assign("/"));
  doc.body.appendChild(button);
}

function connectNavigation(frame: HTMLIFrameElement) {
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
          window.location.assign(destination);
          return;
        }
        event.preventDefault();
        window.location.assign(href);
      });
    });
  };
  const connectAll = () => {
    connectHomeNavigation(doc);
    bindLinks();
    addHomeButton(doc);
  };
  connectAll();
  if (doc.body && !doc.body.dataset.ypObserverBound) {
    doc.body.dataset.ypObserverBound = "true";
    const observer = new MutationObserver(connectAll);
    observer.observe(doc.body, { childList: true, subtree: true });
  }
}

type TextOverride = { originalText: string; replacementText: string };

function applyTextOverrides(doc: Document, overrides: TextOverride[]) {
  if (!doc.body || overrides.length === 0) return;
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (!parent || parent.closest("script,style,noscript,textarea, input, select, option")) continue;
    textNodes.push(node);
  }
  for (const node of textNodes) {
    let value = node.nodeValue || "";
    for (const item of overrides) {
      if (item.originalText && value.includes(item.originalText)) {
        value = value.split(item.originalText).join(item.replacementText);
      }
    }
    if (value !== node.nodeValue) node.nodeValue = value;
  }
}

type Props = {
  desktopSrc: string;
  mobileSrc: string;
  title: string;
  pageKey: string;
};

export default function StitchFrame({ desktopSrc, mobileSrc, title, pageKey }: Props) {
  const desktopRef = useRef<HTMLIFrameElement>(null);
  const mobileRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!db) return;
    const frames = [desktopRef.current, mobileRef.current].filter(Boolean) as HTMLIFrameElement[];
    const cleanups: (() => void)[] = [];

    const bindFrame = (frame: HTMLIFrameElement) => {
      connectNavigation(frame);
      const frameDoc = frame.contentDocument;
      if (!frameDoc) return;
      const overridesQuery = query(
        collection(db, "uiTextOverrides"),
        where("pageKey", "==", pageKey),
        where("visible", "==", true)
      );
      const unsubscribe = onSnapshot(overridesQuery, (snapshot) => {
        const overrides = snapshot.docs.map((item) => item.data()).filter((item) =>
          typeof item.originalText === "string" && typeof item.replacementText === "string"
        ) as TextOverride[];
        applyTextOverrides(frameDoc, overrides);
      });
      cleanups.push(unsubscribe);
    };

    const listeners = frames.map((frame) => {
      const handler = () => bindFrame(frame);
      frame.addEventListener("load", handler);
      if (frame.contentDocument?.readyState === "complete") handler();
      return () => frame.removeEventListener("load", handler);
    });

    return () => {
      listeners.forEach((cleanup) => cleanup());
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [pageKey]);

  return (
    <main className="min-h-screen w-full overflow-hidden bg-white">
      <iframe ref={desktopRef} title={title + " — Desktop"} src={desktopSrc} className="hidden h-[100dvh] w-full border-0 md:block" />
      <iframe ref={mobileRef} title={title + " — Mobile"} src={mobileSrc} className="block h-[100dvh] w-full border-0 md:hidden" />
    </main>
  );
}
