# Reviewer demo walkthrough

Use the isolated local reviewer database. From PowerShell:

```powershell
npm ci
npm run db:generate
npm run db:seed
$env:DATABASE_URL = "file:./demo.db"
$env:SMTP_URL = "smtp://127.0.0.1:2525"
$env:EMAIL_FROM = "EVENTRA Sandbox <events@eventra.test>"
```

In one terminal, start the loopback email capture service:

```powershell
npm run email:sandbox
```

In a second terminal, run the app using the same database and email values:

```powershell
$env:DATABASE_URL = "file:./demo.db"
$env:SMTP_URL = "smtp://127.0.0.1:2525"
$env:EMAIL_FROM = "EVENTRA Sandbox <events@eventra.test>"
npm run dev
```

Sign in at `http://localhost:3000` with `reviewer@eventra.demo` / `Eventra-Demo-Only-2026!`.

1. Review dashboard metrics, organization settings and the published Northstar Design Weekend.
2. In the builder, switch among distinct templates and desktop/tablet/mobile previews. Edit the structured schedule, speakers, sponsor, FAQ and venue sections; adjust an image gallery, captions/alt text/layout, and the promotional video URL/thumbnail.
3. Review the registration form. Add a supported field and a custom rule; use preview validation, then save and publish.
4. Open `/event/northstar-design-weekend-demo`, register, inspect confirmation, then download the PDF. Show the independent QR verifier and the accessible cancellation/validity state.
5. Open event analytics; change the date range and use “View chart data.” Inspect ticket distribution, remaining seats and event-timezone counts.
6. Open Participants, inspect historical answer snapshots, and export CSV. Show the `.eml` file captured by the loopback SMTP service.
7. Sign out and sign in as `second@eventra.demo` with the same demo-only password. Open its separate City Table and demonstrate organization isolation.

## Suggested 3–5 minute recording order

- 0:00–0:25 — Marketing identity and responsive page; explain the product in one sentence.
- 0:25–1:40 — Dashboard, builder canvas, switch templates/device previews, structured section, gallery and video controls.
- 1:40–2:15 — Dynamic form field and validation rule; save/publish.
- 2:15–3:00 — Public registration, confirmation and ticket PDF/QR verification.
- 3:00–3:35 — Analytics with accessible table and attendee export.
- 3:35–4:00 — Mention tenant separation, local email sandbox, and production/deployment limits.

The captioned, silent 3m27s screen recording generated from the local production build is [`demo/eventra-demo-v6.webm`](demo/eventra-demo-v6.webm). Its sample ticket is under `outputs/eventra-demo-v6/`. The recording uses fictional data in a unique isolated database and does not represent a hosted deployment. Add spoken narration if the evaluator expects it. SMTP captures messages locally and does not deliver externally. Gallery uploads in production require configured Cloudinary credentials.
