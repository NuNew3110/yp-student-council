# Architecture and Technical Plan

## Public website
1. Home
2. Activities
3. Student Council Organization
4. Contact
5. Calendar
6. Past Activities
7. Gallery
8. Policies and Plans
9. Achievements
10. Feedback
11. Online Voting
12. FAQ
13. Project Tracking

## Admin dashboard
Support 4–5 administrators with role-based access. Admins manage public content, academic-year archives, polls, feedback, projects, and optional LINE announcements.

## Suggested stack
- Next.js App Router
- Tailwind CSS
- Motion for React
- Firebase Authentication
- Cloud Firestore
- Hosting selected after checking current pricing and project requirements

## Academic-year data
Keep records grouped by academic year (for example 2568, 2569, 2570). Changing the active year must not delete previous years' members, policies, activities, achievements, or images.

## Voting security requirements
- Restrict voting to verified school accounts.
- Enforce one ballot per account per poll on the server.
- Do not permit clients to write vote totals or ballot records directly.
- Use a server-side transaction to record the ballot and update aggregate totals.
- Do not store the selected option alongside an identifiable account record if anonymous voting is promised.
- Review privacy, abuse resistance, and security rules before launch.

## Secrets and privacy
Never commit API keys, LINE access tokens, passwords, or private student information. Store secrets server-side. Limit admin access and back up data regularly.

## Operational cautions
Free-tier quotas and pricing can change. Set budget alerts and verify current provider terms before enabling paid services or production functions. Treat the Stitch HTML files as design references, not a connected production application.
