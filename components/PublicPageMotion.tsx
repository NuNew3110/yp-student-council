"use client";

// Public content must never depend on an animation, font download, timer, or
// IntersectionObserver before it becomes visible. The previous entrance
// animation set the entire body and major sections to opacity: 0, which could
// leave a route looking blank when browser lifecycle events interrupted it.
// Keep this component as a compatibility boundary; visual transitions belong
// on individual elements and must always have a visible default state.
export default function PublicPageMotion() {
  return null;
}
