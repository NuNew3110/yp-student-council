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
        main:not(.admin-content) > section,
        main:not(.admin-content) article,
        main:not(.admin-content) [class*="rounded-3xl"],
        main:not(.admin-content) details {
          opacity: 0;
          transform: translate3d(0, 18px, 0);
          transition: opacity .68s cubic-bezier(.22, 1, .36, 1), transform .68s cubic-bezier(.22, 1, .36, 1);
        }
        main:not(.admin-content) > section.scyp-revealed,
        main:not(.admin-content) article.scyp-revealed,
        main:not(.admin-content) [class*="rounded-3xl"].scyp-revealed,
        main:not(.admin-content) details.scyp-revealed {
          opacity: 1;
          transform: translate3d(0, 0, 0);
        }
        @media (prefers-reduced-motion: reduce) {
          main:not(.admin-content) > section, main:not(.admin-content) article, main:not(.admin-content) [class*="rounded-3xl"], main:not(.admin-content) details {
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

    let disposed = false;
    const revealPage = () => {
      if (disposed) return;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!disposed) body.style.opacity = "1";
      }));
    };
    // Do not let slow or unreachable images keep the page hidden.
    void (document.fonts?.ready ?? Promise.resolve()).then(revealPage);
    window.setTimeout(revealPage, 1200);

    const reveal = (element: HTMLElement) => {
      // Visibility must not depend on a remote font request resolving.
      requestAnimationFrame(() => {
        if (!disposed && element.isConnected) element.classList.add("scyp-revealed");
      });
    };

    const deferOffscreenImages = (root: ParentNode) => {
      const images: HTMLImageElement[] = [];
      if (root instanceof HTMLImageElement) images.push(root);
      images.push(...Array.from(root.querySelectorAll<HTMLImageElement>("img:not([loading])")));
      images.forEach((image) => {
        if (image.getBoundingClientRect().top > window.innerHeight + 400) image.loading = "lazy";
        image.decoding = "async";
      });
    };
    deferOffscreenImages(document);

    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer?.unobserve(entry.target);
          reveal(entry.target as HTMLElement);
        }), { rootMargin: "0px 0px 72px 0px", threshold: 0.06 })
      : null;

    const observeNewTargets = (root: ParentNode) => {
      const candidates = Array.from(root.querySelectorAll<HTMLElement>(
        "main:not(.admin-content) > section, main:not(.admin-content) article, main:not(.admin-content) [class*='rounded-3xl'], main:not(.admin-content) details"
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
        if (node instanceof HTMLElement) {
          observeNewTargets(node);
          deferOffscreenImages(node);
        }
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
