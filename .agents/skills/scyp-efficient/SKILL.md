---
name: scyp-efficient
description: Maintain, debug, review, and test the SCYP Student Council Next.js website efficiently, without wasting context or changing production.
---

# SCYP Efficient Development

Repository: NuNew3110/yp-student-council. Work from the current authorized branch; never assume an old commit is current.

1. Check git status and latest relevant diff first. Preserve uncommitted work. Use targeted searches and read only relevant files plus their direct dependencies. Avoid scanning the whole repository or repeating large outputs.
2. Prefer existing components, helpers, tests and schemas. Fix the smallest complete set of changes; do not rewrite working features or introduce unnecessary dependencies.
3. Run focused tests immediately after each fix; use a full lint, typecheck, build and relevant security tests before declaring the overall work finished. Report actual results and any test blocked by credentials or environment access. For local development, reuse port 3000.
4. Preserve project constraints: Firebase Spark (no paid Cloud Functions); school voting requires a verified @yantakao.ac.th account and one vote per poll without retaining the user's choice. Keep Drive credentials on the server; prefer Service Account + Shared Drive for server-side media access, and never expose secrets to the browser. Preserve existing data, visual identity and mobile usability.
5. Keep work on a safe branch. Do not merge to main, deploy production, change billing, transfer accounts or delete live data without explicit approval.
6. Give short Thai progress updates only after meaningful progress: what changed, what passed, and what remains blocked. Do not repeat unchanged results. Use standard/low reasoning for routine checks; raise effort only for complex failures when supported. Never trade correctness for token savings.
