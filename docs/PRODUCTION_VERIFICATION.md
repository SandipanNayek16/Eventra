# Hosted verification

## Workspace release on 14 December 2026

GitHub `main` advanced to `69b974df1ca01eb5fb0cb2cf0b4516703e621685`. Vercel confirmed the corresponding production deployment as Ready, and the canonical public landing page returned HTTP 200. Before the main update, the matching protected Preview used its own Neon branch/database and passed hosted authentication, workspace API, private Vercel Blob upload/read, event publish, public registration, confirmation page, PDF ticket and QR verification checks. Synthetic event data stayed in Preview; production data was not modified for this workspace release.

The protected Preview has no email provider by design, and its synthetic confirmation correctly displayed that email could not be sent. After the workspace deployment, a separate authorized synthetic production workspace exercised signup, event creation/publication, registration, confirmation, PDF and QR. Gmail SMTP accepted the confirmation, and its exact subject appeared in the authorized Gmail inbox on 14 December. The test event was unpublished immediately afterward; synthetic organization/event/registration records remain in production. This validates one same-account test delivery, not bulk or third-party mailbox delivery.

## Gmail SMTP in production on 13 December 2026

Deployment eventra-na293rmhq-sandys-projects-bdc061d3.vercel.app serves main a7dbffa. Production now uses authenticated Gmail SMTP with the matching sender. SMTP takes precedence over the retained Resend settings. The SMTP URL and sender are sensitive production variables.

The organizer retried only the previously rejected registration. The endpoint returned 200 and accepted. Its database record showed two attempts in total, no last error, no pending retry and the event still unpublished. An exact subject search confirmed arrival in the Gmail inbox. Sender and recipient were the same Gmail account for this check. Delivery to a separate mailbox and bulk sending were not measured. Gmail sending limits apply.

## Earlier Resend delivery verification on 13 December 2026

Production redeployment eventra-dl7h45j97-sandys-projects-bdc061d3.vercel.app served main a7dbffa after the sender setting changed. The previous Gmail sender was rejected with HTTP 403 because the domain was unverified. With the approved Resend test sender, a fresh registration in the isolated workspace returned 201. The database recorded accepted on the first attempt with no error or scheduled retry. The Resend dashboard separately showed Delivered for the matching subject. This confirms receiving-server acceptance for the Resend account address only. Inbox placement and delivery to other attendees remain unverified.

Analytics showed one registration and no remaining seats. CSV, confirmation, PDF and QR verification returned 200. The PDF signature and QR were valid. The test event was unpublished and the public endpoint then returned 404. The test records remain private. No bulk recovery was triggered.

Before public sending, verify a domain you control in Resend, configure EMAIL_FROM on that domain in Vercel Production, redeploy and test with a consented external recipient. Review pending recovery jobs before enabling general delivery.

## Earlier V4 verification on 13 December 2026

The [production domain](https://eventra-event-techfest-2027.vercel.app/) resolved to READY deployment eventra-by5m37soi-sandys-projects-bdc061d3.vercel.app from [main commit a7dbffa5de97bc02b31c94a1959c82ba53d5cd65](https://github.com/SandipanNayek16/Eventra/commit/a7dbffa5de97bc02b31c94a1959c82ba53d5cd65). The isolated [preview](https://eventra-gcyrzjxeq-sandys-projects-bdc061d3.vercel.app/) passed homepage, login and signup HTTP 200 content checks before promotion. The same three routes passed on production. Preview did not use production authentication or data.

### Follow-up on the same deployment

One additional authorized synthetic workspace completed the live registration test. Its encrypted local test seed let the runner reuse the workspace and stable per-request idempotency keys. A transport error during the private media check recovered on retry. Both concurrent registration responses arrived on the first attempt.

| Check | Observed result |
| --- | --- |
| Authentication and upload | Signup 201, login 200, Blob upload 201, owner WebP 200 and anonymous 404 |
| Publication | One-seat draft 201, detail 200, publish 200, anonymous WebP 200 and public API 200 |
| HTML response | Pass chooser, Open Graph title, structured data and matching canonical URL present |
| Final seat | Two simultaneous submissions returned 201 and 409. Analytics showed one registration and zero remaining seats. Repeating the successful submission returned 200 with the same private confirmation token. |
| Export and ticket | CSV 200 with header and one data row, confirmation 200, PDF 200 with PDF signature and QR verification 200 with valid true |
| Cleanup | Unpublish 200. Anonymous event API and image both returned 404. The private workspace, upload, event and registration remain. |
| Email | The live registration reported failed. Vercel Production lacked EMAIL_FROM, RESEND_API_KEY and SMTP_URL. The recipient used a reserved test domain. No external delivery was attempted or verified. The separate local production smoke passed with loopback SMTP. |

This exercised one race on the hosted database. It does not measure load capacity. For external mail verification use a fresh registration with a consented recipient after deploying provider settings. Do not resend the synthetic registration or replay the production queue.

### Earlier V4 attempts

Two authorized synthetic workspaces produced signup 201, sign-in 200 and private Blob upload 201. Each owner received a WebP image with HTTP 200. Guest access returned 404.

The first event creation returned 201 and detail returned 200. The publish request ended without an HTTP status. Cleanup confirmed unpublished state with 200 and both public event and image requests returned 404. The single authorized retry encountered ECONNRESET during event creation before a publish request. Creation of a draft on that attempt is uncertain. Both synthetic accounts and uploads and the first unpublished event remain. No registration requests were issued.

Those two attempts provided no fresh confirmation of published SSR and metadata, publication access, simultaneous registrations, confirmation, PDF, QR, CSV or analytics. The older checks below apply only to the earlier revision. No provider or sender was configured for production email and no authorized inbox was supplied. Local SMTP acceptance does not establish delivery. No existing records were targeted or email queue replayed.

## Historical verification on 12 December 2026

On 12 December 2026 the Vercel production domain [eventra-event-techfest-2027.vercel.app](https://eventra-event-techfest-2027.vercel.app/) resolved to a ready deployment at main revision `da4e1cf9c688cea1028b2edf05cb6f3f6eb7e1ed`. This test exercised the existing live application. The creative-performance branch has a separate release process.

### Isolated live exercise

The owner authorized one synthetic workspace with a private image, a single-seat event and a registration. The runner created its own account and used no existing participant records. The event was unpublished at the end. The account, event, registration and uploaded file remain as agreed. No credentials, ticket codes, participant records or signed URLs are stored here.

| Check | Observed result |
| --- | --- |
| Neon | Initial PostgreSQL migration applied. Eight public tables observed. |
| Authentication | Signup 201 and login 200 |
| Private Vercel Blob | Upload 201. Owner received WebP 200. Guest received 404. |
| Publish | Event and public image requests both returned 200 |
| Capacity | Two simultaneous attempts for the final seat returned 201 and 409. Analytics counted one registration with zero seats left. |
| Attendee | Confirmation 200, PDF 200 with PDF signature and QR check 200 with valid result |
| Cleanup | Unpublish 200. Guest event API and image both returned 404. |
| Outbound email | Registration reported failed delivery. No production mail provider or sender configured. |

A single two-request race only checks this case. It does not establish load capacity or failover behavior. The selected media backend was private Blob. Cloudinary was not tested.

### Environment boundaries

The production project had the database, direct connection, auth, canonical URL, proxy, cron and Blob settings. No secret values are included. Preview had the Blob integration but lacked isolated auth and database settings at inspection time. Keep preview traffic away from production data.

For real confirmation email, configure a verified sender in EMAIL_FROM and either RESEND_API_KEY or SMTP_URL in Vercel Production. Redeploy, send only to an authorized test inbox and verify provider acceptance separately from inbox delivery. Avoid replaying the whole production mail queue for a test. Local smoke used a loopback SMTP sandbox.
