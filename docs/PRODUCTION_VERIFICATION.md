# Hosted verification

On 12 December 2026 the Vercel production domain [eventra-event-techfest-2027.vercel.app](https://eventra-event-techfest-2027.vercel.app/) resolved to a ready deployment at main revision `da4e1cf9c688cea1028b2edf05cb6f3f6eb7e1ed`. This test exercised the existing live application. The creative-performance branch has a separate release process.

## Isolated live exercise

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

## Environment boundaries

The production project had the database, direct connection, auth, canonical URL, proxy, cron and Blob settings. No secret values are included. Preview had the Blob integration but lacked isolated auth and database settings at inspection time. Keep preview traffic away from production data.

For real confirmation email, configure a verified sender in EMAIL_FROM and either RESEND_API_KEY or SMTP_URL in Vercel Production. Redeploy, send only to an authorized test inbox and verify provider acceptance separately from inbox delivery. Avoid replaying the whole production mail queue for a test. Local smoke used a loopback SMTP sandbox.
