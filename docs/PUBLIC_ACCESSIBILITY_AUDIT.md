# Public accessibility and performance audit

On 19 December 2026, two read-only Chromium passes examined the production homepage, login and signup at desktop and emulated mobile sizes. Keyboard Tab focus was visible on each route. Axe found no violations on login or signup. The homepage scan identified low-contrast text on light sections and mismatched accessible names on event cards. The follow-up changes darken the affected text and allow the cards’ visible text to supply their accessible names.

The new homepage axe regression test passed locally. Lint, type checking, the 90 unit tests and the production build also passed.

## Monitoring

Run `npm run audit:public` to repeat the read-only browser check. It writes results to `outputs/public-audit.json`. Set `AUDIT_ORIGIN` to test a local or preview deployment. The script collects LCP, CLS, long-task counts and keyboard focus alongside axe findings. It does not create accounts or submit forms.

The production samples varied substantially. One desktop homepage run recorded LCP of 4,512 ms and another 612 ms. A signup sample reached 19,796 ms. These single browser observations are sensitive to network and scheduling conditions. They cannot establish field percentiles. Existing production telemetry reports anonymous web vitals and runtime signals through `/api/metrics`. Vercel’s recent 30-minute log sample contained 44 info entries and no other reported log levels. The audit itself generated some of those entries.

After deployment of `005c6edc2c2d0c25e2525e7851ee735cbaf0cd9e`, the repeated production scan reported zero axe violations across all six route and viewport combinations. Homepage LCP was 2,044 ms on desktop and 816 ms on emulated mobile in that pass. The dashboard focus test was subsequently made resilient to hydration timing after one CI run failed; five local repetitions passed.

Physical GPU and mobile measurements, and screen-reader testing with NVDA, VoiceOver or TalkBack, remain outstanding. Automated axe checks and emulation cannot certify those experiences.
