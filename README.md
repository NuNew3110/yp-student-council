# Y.P. Student Council Website

เว็บไซต์สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์

## Current status
- [x] Create private GitHub repository
- [x] Add project documentation and design direction
- [x] Add initial Next.js App Router foundation
- [ ] Import and preserve the complete Stitch source package
- [ ] Convert remaining Stitch screens into reusable React pages
- [ ] Connect Firebase Authentication and Firestore
- [ ] Build and security-test the admin dashboard and voting workflow
- [ ] Deploy after school review

The current home page is an initial responsive implementation. It is not yet connected to a database, authentication, live content, or voting.

## Run locally
Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Design direction
- Minimal editorial layout with generous whitespace
- Brand colors inspired by the official council crest: Magenta Pink, Deep Navy Purple, Soft Pink, and White
- Responsive desktop and mobile layouts
- Subtle motion and reduced-motion support

## Planned public sections
Home, Activities, Organization, Contact, Calendar, Past Activities, Gallery, Policies & Plans, Achievements, Feedback, Online Voting, FAQ, and Project Tracking.

## Planned stack
Next.js App Router, Tailwind CSS, Firebase Authentication, Cloud Firestore, and hosting selected after checking current pricing and requirements.

## Security and privacy
- Never commit API keys, access tokens, passwords, or private student information.
- Keep this repository private while it contains internal school materials.
- Enforce authorization on the server and in database security rules.
- Never allow clients to directly edit vote totals.
- Review privacy, access control, backups, and voting integrity before launch.
- Free-tier quotas and provider pricing may change; verify current terms before production use.
