# Reviewer demo walkthrough

The walkthrough below uses the local demo database. From PowerShell:

```powershell
npm ci
npm run db:generate
npm run db:seed
$env:DATABASE_URL = "file:./demo.db"
$env:SMTP_URL = "smtp://127.0.0.1:2525"
$env:EMAIL_FROM = "EVENTRA Sandbox <events@eventra.test>"
```

In the first terminal, start the local capture service:

```powershell
npm run email:sandbox
```

In a second terminal, use the same environment and start the app:

```powershell
$env:DATABASE_URL = "file:./demo.db"
$env:SMTP_URL = "smtp://127.0.0.1:2525"
$env:EMAIL_FROM = "EVENTRA Sandbox <events@eventra.test>"
npm run dev
```

Sign in at `http://localhost:3000` with `reviewer@eventra.demo` / `Eventra-Demo-Only-2026!`.

1. Open the dashboard and review event totals and recent activity.
2. Open the published Northstar Design Weekend; inspect its template, tickets, form and public event page.
3. Use the public URL `/event/northstar-design-weekend-demo` and submit a registration.
4. Open Participants, review the answer snapshot, then export CSV.
5. Inspect the past Listening Room event and the unpublished Draft Edition in the builder.
6. Sign out and sign in as `second@eventra.demo` with the same demo-only password to view its separate City Table and verify tenant boundaries.

For a 3–5 minute recording, show signup, dashboard, event creation, image upload, template/typography changes, form field setup, ticket capacity, publishing, public registration, confirmation, the captured `.eml`, participant answers, search/filter and CSV export. The SMTP sandbox captures messages locally and does not deliver externally. Typed schedule/speaker/sponsor/FAQ editors, QR downloads, analytics charts, gallery/video and platform-admin features are not included. No video is claimed as recorded.
