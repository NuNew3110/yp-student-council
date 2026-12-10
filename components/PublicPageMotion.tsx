"use client";

import { useEffect } from "react";

export default function PublicPageMotion() {
  useEffect(() => {
    const body = document.body;
    const styleId = "scyp-public-page-motion";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        main > section,
        main article,
        main [class*="rounded-3xl"],
        main details {
          opacity: 0;
          transform: translate3d(0, 18px, 0);
          transition: opacity .68s cubic-bezier(.22, 1, .36, 1), transform .68s cubic-bezier(.22, 1, .36, 1);
        }
        main > section.scyp-revealed,
        main article.scyp-revealed,
        main [class*="rounded-3xl"].scyp-revealed,
        main details.scyp-revealed {
          opacity: 1;
          transform: translate3d(0, 0, 0);
        }
        @media (prefers-reduced-motion: reduce) {
          main > section, main article, main [class*="rounded-3xl"], main details {
            opacity: 1 !important;
            transform: none !important;
            transition: none !important;
          }
        }
      `;
      document.head.appendChild(style);
    }

    const previousOpacity = body.style.opacity;
    const previousTransition = body.style.transition;
    body.style.opacity = "0";
    body.style.transition = "opacity 720ms cubic-bezier(.22, 1, .36, 1)";

    const imagesReady = Promise.all(Array.from(document.images).filter((image) => image.loading !== "lazy").map((image) => {
      if (image.complete) return typeof image.decode === "function" ? image.decode().catch(() => undefined) : Promise.resolve();
      return new Promise<void>((resolve) => {
        const finish = () => resolve();
        image.addEventListener("load", finish, { once: true });
        image.addEventListener("error", finish, { once: true });
      }).then(() => typeof image.decode === "function" ? image.decode().catch(() => undefined) : undefined);
    }));
    let disposed = false;
    void Promise.all([imagesReady, document.fonts?.ready ?? Promise.resolve()]).then(() => {
      if (disposed) return;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!disposed) body.style.opacity = "1";
      }));
    });

    const targets = Array.from(document.querySelectorAll<HTMLElement>(
      "main > section, main article, main [class*='rounded-3xl'], main details"
    ));
    const reveal = (element: HTMLElement) => {
      const imagePromises = Array.from(element.querySelectorAll<HTMLImageElement>("img")).map((image) => {
        if (image.complete) return typeof image.decode === "function" ? image.decode().catch(() => undefined) : Promise.resolve();
        return new Promise<void>((resolve) => {
          const finish = () => resolve();
          image.addEventListener("load", finish, { once: true });
          image.addEventListener("error", finish, { once: true });
        }).then(() => typeof image.decode === "function" ? image.decode().catch(() => undefined) : undefined);
      });
      void Promise.all([Promise.all(imagePromises), document.fonts?.ready ?? Promise.resolve()]).then(() => {
        if (!disposed && element.isConnected) requestAnimationFrame(() => element.classList.add("scyp-revealed"));
      });
    };

    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          reveal(entry.target as HTMLElement);
        }), { rootMargin: "0px 0px 72px 0px", threshold: 0.06 })
      : null;

    const observeNewTargets = (root: ParentNode) => {
      const candidates = Array.from(root.querySelectorAll<HTMLElement>(
        "main > section, main article, main [class*='rounded-3xl'], main details"
      ));
      candidates.forEach((element) => {
        if (element.dataset.scypMotionObserved === "true") return;
        element.dataset.scypMotionObserved = "true";
        if (observer) observer.observe(element);
        else reveal(element);
      });
    };
    observeNewTargets(document);
    const mutationObserver = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) observeNewTargets(node);
      }));
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      disposed = true;
      observer?.disconnect();
      mutationObserver.disconnect();
      body.style.opacity = previousOpacity;
      body.style.transition = previousTransition;
    };
  }, []);

  return null;
}
