---
name: "Y.P. Student Council — Design System"
description: "Apple Store-inspired minimalist design system for Y.P. Student Council (สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์), anchored in the official crest's Magenta Pink, Deep Navy Purple, Soft Pink, and crisp White."
---

## Overview

The **Y.P. Student Council** design system balances institutional trust with modern student-led energy. Inspired by the Apple Store's editorial minimalism, it pairs generous white space, large typographic hierarchy, and full-bleed photography with a disciplined palette extracted directly from the official crest of สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์.

- **Brand Personality:** Approachable, transparent, organized, and forward-looking.
- **Audience:** Students, teachers, parents, and school administrators accessing public news, activities, project tracking, and secure online voting, plus 4–5 student council admins managing content across academic years.
- **Design Style:** **Editorial Minimalism** — crisp `#FFFFFF` primary canvases, restrained surface tiers, large focal hero imagery, and clear category-driven navigation without visual clutter.

## Colors

The color system is derived directly from the official Y.P. Student Council crest without altering its emblem or proportions:

- **Primary (Magenta Pink):** `#94007D` for accessible primary actions and `#B81D9C` (`primary-container`) for vibrant brand moments, paired with `#FFFFFF` text.
- **Secondary (Deep Navy Purple):** `#211C8A` (with `#13087D` as `brand-navy`) drawn from the crest's hexagonal frame and Thai numeral ๙, used for institutional headers, secondary actions, and high-trust badges.
- **Soft Pink Surface:** `#FFECF5` (`surface-variant`) and `#FCE4FF` (`brand-pink-soft`) used sparingly for announcement banners, featured highlights, and gentle section contrast.
- **White Canvas:** `#FFFFFF` (`background` and `surface`) as the dominant light-mode canvas, keeping the interface airy and readable.
- **Semantic Status:** Green (`#15803D`) for completed projects ("ดำเนินกิจกรรมแล้ว"), Amber (`#B45309`) for upcoming ("เร็ว ๆ นี้"), and Magenta/Indigo for active ("กำลังดำเนินกิจกรรม").

```yaml
colors:
  brand-magenta: "#D936D9"
  brand-navy: "#13087D"
  brand-pink-soft: "#FCE4FF"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#94007D"
    on-primary: "#FFFFFF"
    primary-container: "#B81D9C"
    on-primary-container: "#FFDDF0"
    secondary: "#211C8A"
    on-secondary: "#FFFFFF"
    secondary-container: "#E2DFFF"
    on-secondary-container: "#0B006B"
    tertiary: "#6E3C73"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFD6FD"
    on-tertiary-container: "#34043B"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFFFFF"
    on-background: "#1C1B22"
    surface: "#FFFFFF"
    surface-dim: "#E6E0EB"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FAF7FC"
    surface-container: "#F4EFF8"
    surface-container-high: "#ECE6F2"
    surface-container-highest: "#E6E0EB"
    on-surface: "#1C1B22"
    surface-variant: "#FFECF5"
    on-surface-variant: "#55414D"
    outline: "#88717E"
    outline-variant: "#E6DCE4"
    inverse-surface: "#1C1B22"
    inverse-on-surface: "#F4EFF9"
    inverse-primary: "#FFADE3"
  dark:
    primary: "#FFADE3"
    on-primary: "#5F004F"
    primary-container: "#B81D9C"
    on-primary-container: "#FFDDF0"
    secondary: "#C1C1FF"
    on-secondary: "#0B006B"
    secondary-container: "#3938A1"
    on-secondary-container: "#E2DFFF"
    tertiary: "#F0B2F1"
    on-tertiary: "#4C1D52"
    tertiary-container: "#65346A"
    on-tertiary-container: "#FFD6FD"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#14121A"
    on-background: "#E6E0EB"
    surface: "#14121A"
    surface-dim: "#14121A"
    surface-bright: "#3A3840"
    surface-container-lowest: "#0F0D14"
    surface-container-low: "#1C1B22"
    surface-container: "#201F26"
    surface-container-high: "#2B2931"
    surface-container-highest: "#36343C"
    on-surface: "#E6E0EB"
    surface-variant: "#3D2B36"
    on-surface-variant: "#DABFCE"
    outline: "#A28A98"
    outline-variant: "#55414D"
    inverse-surface: "#E6E0EB"
    inverse-on-surface: "#312F37"
    inverse-primary: "#AD0C93"
```

## Typography

A clean Thai-first superfamily pairing **Noto Sans Thai** for both display headlines and body copy (ensuring seamless Thai + Latin kerning and Apple-like geometric clarity) with **Spline Sans Mono** for academic year tags, vote counts, and project IDs.

- Every level above `32px` defines a `-mobile` counterpart for `390px` viewports.
- Body copy stays within `45–75` characters (`max-w-prose`) with `1.6` line-height for comfortable Thai reading.

```yaml
typography:
  display-lg:
    fontFamily: "Noto Sans Thai"
    fontSize: 52px
    fontWeight: 700
    lineHeight: 62px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Noto Sans Thai"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Noto Sans Thai"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Noto Sans Thai"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Noto Sans Thai"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Noto Sans Thai"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Noto Sans Thai"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Noto Sans Thai"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Noto Sans Thai"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Noto Sans Thai"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Noto Sans Thai"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop uses a **Fixed-Max-Width Grid** (`max-w-[1200px]` centered, 12-column grid with `24px` gutters and generous `64px`–`80px` vertical section rhythm). Mobile uses a **Fluid Grid** with `20px` horizontal page margins and single-column stacking.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 80px
  page-margin: 20px
```

## Elevation & Depth

**Tonal layering with hairline borders.** Inspired by Apple's product pages, cards sit on `#FAF7FC` (`surface-container-low`) or `#FFFFFF` (`surface`) separated by subtle `1px` `outline-variant` borders and generous whitespace rather than heavy drop shadows. Modals and sticky navigation bars use crisp surface contrast with minimal ambient shadow.

## Shapes

Smooth, friendly geometric radii: pill-shaped (`9999px`) primary buttons and status chips, `24px` (`xl`) for hero banners and featured showcase cards, `16px` (`lg`) for standard content cards, and `12px` (`md`) for inputs and thumbnails.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Smooth, restrained motion using only `transform` and `opacity` (honoring `prefers-reduced-motion: reduce`). Hero slides crossfade smoothly, cards lift subtly (`translateY(-2px)`) on hover, and scroll-reveal sections enter with a gentle `fade-up` deceleration.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  slide-transition:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, welcoming, respectful, and student-friendly Thai (e.g., "เสียงของคุณ คือพลังของพวกเรา", "ดูรายละเอียดกิจกรรม", "ยืนยันการลงคะแนน").
- **Academic Year Context:** Always display the active academic year clearly (e.g., `ปีการศึกษา 2569`) with a clean selector for historical archives (`2568`, `2569`, `2570`).
- **Action Labels:** Use clear Thai verb phrases ("ลงคะแนนเลย", "เพิ่มเพื่อน LINE OA", "ติดตามความคืบหน้า") rather than generic labels.
- **Privacy & Trust:** Voting screens must clearly state anonymity ("ระบบไม่เปิดเผยตัวตนและคำตอบรายบุคคล") and school-email eligibility.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
