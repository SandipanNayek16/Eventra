# EVENTRA demo recording and reviewer walkthrough

## Final recording

The complete, captioned browser walkthrough is [`demo/eventra-final-demo.webm`](demo/eventra-final-demo.webm). The WebM was inspected in Chromium: 1920×1080, 3:04.56, one video track and no audio track (35,099,722 bytes). The captions are on-screen; the narration below is prepared text and has not been recorded.

The workflow creates the organization, event, page, form and registration through the visible browser UI. The recorder makes a read-only request for the saved event slug after publishing so it can open the public route. It uses a unique SQLite database and a loopback-only SMTP capture sandbox, with fictional attendee data. It is not a hosted deployment or external email test.

| Approx. time | On-screen step |
|---|---|
| 00:00 | EVENTRA marketing page and scroll story |
| 00:17 | Organization signup |
| 00:25 | Workspace dashboard |
| 00:34 | Event details |
| 00:39 | Banner and logo uploads |
| 00:48 | Page template, typography, copy and section order |
| 00:59 | Registration field and live validation |
| 01:09 | Ticket categories and event capacity |
| 01:16 | Saved draft |
| 01:21 | Visible publish action |
| 01:30 | Public event page after organizer sign-out |
| 01:43 | Attendee registration |
| 01:52 | Private confirmation and separate QR credential |
| 02:01 | Captured local confirmation email; private URL redacted |
| 02:08 | Downloaded PDF ticket, rendered for visual review |
| 02:23 | Public QR validity check |
| 02:24 | Organizer sign-in |
| 02:28 | Dashboard with registration activity |
| 02:35 | Participant search, ticket filter and saved answer |
| 02:43 | CSV export |
| 02:49 | Registration analytics and accessible data table |
| 02:58–03:04.56 | Close |

The current file is silent. Do not describe it as voice-over or claim audio was recorded.

## Prepared narration (not recorded)

- **00:00–00:17 — Marketing:** “EVENTRA helps event teams shape a public experience, manage registration and understand attendance in one place. The marketing page introduces the event journey with an editorial visual system and a scroll-led story.”
- **00:17–00:34 — Workspace:** “I’ll create a new organization through the signup page. The workspace dashboard is the home for event operations and registration activity.”
- **00:34–00:48 — Event setup:** “I’m adding the event’s date, venue and organizer details, then uploading its banner and mark through the event editor.”
- **00:48–00:59 — Page builder:** “The builder lets the organizer choose a page direction, tune typography, edit the event story and reorder sections. The public page and preview share the same renderer.”
- **00:59–01:21 — Form, tickets and publish:** “The registration form keeps the attendee identity fields and adds a required dietary question with a live minimum-length rule. Event and ticket capacities are configured before publishing. The draft is saved, reviewed and published from the organizer screen.”
- **01:21–01:52 — Public event and registration:** “I sign out before opening the public event page, so this view is unauthenticated. Maya chooses a Community pass, completes the required fields and receives a private confirmation. The printed registration reference and public QR are separate from the private confirmation and PDF download credentials.”
- **01:52–02:23 — Email and ticket:** “The email shown here was accepted by the local SMTP sandbox; it was not sent to an external provider. The downloadable PDF uses the saved attendee and event details. The QR check returns ticket validity without exposing private registration details.”
- **02:23–02:58 — Organizer operations:** “Back in the workspace, the organizer searches and filters attendees, inspects the saved response and downloads a CSV. Analytics show registrations over time, ticket mix and capacity with a data table.”
- **02:58–03:04.56 — Close:** “This is a local SQLite demonstration with a local email sandbox. PostgreSQL, hosted infrastructure and external media or email services have not been verified.”

## Reviewer walkthrough

For the separate seeded reviewer database, use PowerShell:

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

In a second terminal:

```powershell
$env:DATABASE_URL = "file:./demo.db"
$env:SMTP_URL = "smtp://127.0.0.1:2525"
$env:EMAIL_FROM = "EVENTRA Sandbox <events@eventra.test>"
npm run dev
```

Sign in at `http://localhost:3000` with `reviewer@eventra.demo` / `Eventra-Demo-Only-2026!`.

1. Review the dashboard, organization settings and published Northstar Design Weekend.
2. In the builder, switch templates and desktop/tablet/mobile previews. Edit the schedule, speakers, sponsor, FAQ and venue sections; inspect gallery and promotional video controls.
3. Review the registration form, add a supported field and a validation rule, then save and publish.
4. Open `/event/northstar-design-weekend-demo`, register, inspect confirmation and download the PDF. Check the independent QR verifier and cancellation/validity presentation.
5. Open analytics, change the date range and inspect the accessible chart data, ticket distribution and remaining capacity.
6. Open Participants, inspect historical answer snapshots, export CSV and view the `.eml` captured by the loopback SMTP service.
7. Sign out and sign in as `second@eventra.demo` with the same demo-only password. Open its separate City Table event to inspect tenant isolation.

These fictional credentials are for local review only. Do not reuse them in production. The local SMTP sandbox captures messages without external delivery. Production media uploads require Cloudinary credentials. SQLite local operation has been tested; PostgreSQL and hosted production infrastructure have not.

To recreate the final recording, run `npm run demo:record`. The script uses a unique isolated SQLite file, starts and stops its own local server and SMTP sandbox, and saves the video at `docs/demo/eventra-final-demo.webm`. It requires Chromium from Playwright and Poppler's `pdftoppm` command for the in-video PDF preview. Generated intermediate captures and reviewer email files are ignored by Git.
