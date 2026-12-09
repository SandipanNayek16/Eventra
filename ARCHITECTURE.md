# Architecture

## Stack

Next.js App Router, React, strict TypeScript, Tailwind CSS 4, Prisma ORM, SQLite for zero-service local setup, Zod, bcryptjs, jose, and Lucide icons. SQLite keeps setup reproducible for the assignment; Prisma models are intentionally relational and can migrate to PostgreSQL for deployment.

## Boundaries

- Server components render read-only dashboard/public data.
- Route Handlers validate input, resolve the signed session, enforce tenant ownership, and invoke Prisma.
- Prisma models organizations, events, ticket categories, registrations, and registration answers. Landing-page sections and registration-field definitions are stored in the event's JSON configuration; each registration keeps a form snapshot and submitted field labels/values.
- Public registration is atomic: validate current published/open state, check both event and category limits, create registration and answers, and increment sold quantity in one transaction.
- A signed, HttpOnly, SameSite=Lax cookie identifies the organization. Every owner route filters by the session organization ID; public reads only return published events.

## API outline

`POST /api/auth/register`, `/api/auth/login`; `POST /api/auth/logout`; `GET /api/session`; `GET /api/dashboard`; `GET|POST /api/events`; `GET|PATCH|DELETE /api/events/:id`; `POST /api/events/:id/publish`; `GET /api/public/events/:slug`; `POST /api/public/events/:slug/register`; `GET /api/events/:id/registrations`; `GET /api/events/:id/export`.

See `docs/API.md` and `docs/SECURITY.md`.
