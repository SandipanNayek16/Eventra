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

## Suggested 3–5 minute recording order for a future complete walkthrough

- 0:00–0:25 — Marketing identity and responsive page; explain the product in one sentence.
- 0:25–1:40 — Dashboard, builder canvas, switch templates/device previews, structured section, gallery and video controls.
- 1:40–2:15 — Dynamic form field and validation rule; save/publish.
- 2:15–3:00 — Public registration, confirmation and ticket PDF/QR verification.
- 3:00–3:35 — Analytics with accessible table and attendee export.
- 3:35–4:00 — Mention tenant separation, local email sandbox, and production/deployment limits.

## Narration script for the existing V6 recording

The existing file is a captioned, **silent** 3m27s local capture. This is a prepared voice-over script only; it has not been recorded or muxed into the video. Timing is approximate and follows the visible recording sequence.

- **0:00–0:17 — Marketing:** “EVENTRA gives event teams one place to shape an event page, collect registrations, and understand attendance. The public experience is designed to carry the event’s identity from the first impression through registration.”
- **0:17–0:34 — Workspace:** “Inside the workspace, the dashboard brings event activity and registration performance together. For this walkthrough, the review account and event were prepared in an isolated local database.”
- **0:34–1:34 — Page builder:** “The page builder brings the event story and its structure into a responsive canvas. I can inspect the schedule, switch the device preview, and add gallery and video sections. The editor preview and published page use the same renderer.”
- **1:34–1:46 — Form builder:** “Registration fields can be configured with validation constraints and readable feedback, so the public form collects the information the event team needs.”
- **1:46–2:10 — Public page and registration:** “The published event page presents the event details and registration form together. Submitting the form reserves a place against the event’s available capacity.”
- **2:10–2:40 — Confirmation and ticket:** “After registration, the attendee sees a private confirmation and can download a ticket generated from the saved registration details. The printed reference, confirmation link, PDF download and QR verification each serve a separate purpose.”
- **2:40–3:05 — Analytics:** “The analytics view reports registrations, ticket mix and capacity. The chart also provides a data table so the same values are available without relying on the visualization.”
- **3:05–3:20 — Participants:** “The participant view preserves submitted answers and supports a CSV export for event operations.”
- **3:20–3:27 — Close:** “This capture runs locally with SQLite and a local email sandbox. It is not a hosted deployment, and external email or media services are not being demonstrated.”

**Coverage limitation:** the recording script creates the organization account, event, published page and initial registration by API before video capture begins. The visible recording therefore does not demonstrate organization signup, event creation or the publishing action, even though the app and local tests cover them. Do not present this recording as complete visual evidence of the full mandatory assignment workflow. A complete submission video needs those steps recorded in the browser.

The recording is [`demo/eventra-demo-v6.webm`](demo/eventra-demo-v6.webm); its sample ticket is under `outputs/eventra-demo-v6/`. It uses fictional data in a unique isolated database and does not represent a hosted deployment. SMTP captures messages locally and does not deliver externally. Gallery uploads in production require configured Cloudinary credentials.
