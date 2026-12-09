# Y.P. Student Council Website

เว็บไซต์สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์

## Current status
- [x] Private GitHub repository connected to Vercel
- [x] Initial Next.js public homepage deployed
- [x] Public navigation directory for all 13 sitemap categories (home + 12 sections)
- [x] Static section pages for activities, organization, contact, calendar, past activities, gallery, policies, achievements, feedback, voting, FAQ, and project tracking
- [ ] Import and preserve all Stitch source screens and approved visual assets
- [ ] Convert each Stitch screen into its final responsive React implementation
- [ ] Connect Firebase Authentication and Cloud Firestore
- [ ] Build and security-test the admin dashboard and voting workflow
- [ ] Connect LINE Official Account notifications after quota and privacy review
- [ ] Run production build, accessibility, responsive, and security tests before launch approval

The public section pages currently provide navigation and content structure. They intentionally show setup notices where live data or secure functionality is not connected. Feedback submission, online voting, admin access, project updates, and calendar data are **not active** yet.

## Run locally
Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
``

Open http://localhost:3000.

## Design direction
- Editorial minimalism with generous whitespace
- Official council palette: Magenta Pink (#94007D), Deep Navy Purple (#211C8A / #13087D), Soft Pink (#FFECF5 / #FCE4FF), and White
- Responsive desktop and mobile layouts
- Subtle motion and reduced-motion support

## Public sitemap
1. Home — /
2. Activities — /activities
3. Organization — /organization
4. Contact — /contact
5. Calendar — /calendar
6. Past Activities — /past-activities
7. Gallery — /gallery
8. Policies & Plans — /policies
9. Achievements — /achievements
10. Feedback — /feedback
11. Online Voting — /voting
12. FAQ — /faq
13. Project Tracking — /projects

## Planned stack
Next.js App Router, Tailwind CSS, Firebase Authentication, Cloud Firestore, and Vercel hosting.

## Security and privacy
- Never commit API keys, access tokens, passwords, or private student information.
- Keep this repository private while it contains internal school materials.
- Enforce authorization on the server and in database security rules.
- Never allow clients to directly edit vote totals.
- For anonymous ballots, store eligibility/participation separately from the selected option; use a trusted server-side transaction to update aggregate counts.
- Review privacy, access control, backups, and provider quotas before production use.
- Do not collect unnecessary personal data from students.
## Import original Stitch screens

The original ZIP is intentionally not flattened into a redesigned template. Keep the ZIP `stitch_y.p._student_council_platform.zip` at the repository root, then run:

```bash
node scripts/import-stitch.mjs
```

This imports all 38 Desktop/Mobile HTML screens, preserves untouched originals under `design-source/stitch/`, and creates navigation-adjusted preview copies under `public/stitch/`. This is a source-preservation step; it does not activate backend features or replace the later React/Firebase implementation.
