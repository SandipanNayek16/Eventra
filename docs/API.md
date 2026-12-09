# API

All JSON request bodies are validated with Zod. Owner endpoints require an authenticated organization session and scope lookups by that organization. Errors use `{ error: string }` and appropriate HTTP status codes.

| Method and path                          | Purpose                                      |
| ---------------------------------------- | -------------------------------------------- |
| `POST /api/auth/register`                | Create organization and session              |
| `POST /api/auth/login`                   | Authenticate organization                    |
| `POST /api/auth/logout`                  | Clear session                                |
| `GET /api/session`                       | Return current organization summary          |
| `GET /api/dashboard`                     | Owner scoped metrics and recent activity     |
| `GET /api/events`                        | List owner's events                          |
| `POST /api/events`                       | Create an event and starter configuration    |
| `GET/PATCH/DELETE /api/events/:id`       | Read/update/delete owned event               |
| `POST /api/events/:id/publish`           | Publish, unpublish or close registration     |
| `GET /api/public/events/:slug`           | Read published public event                  |
| `POST /api/public/events/:slug/register` | Validate and register participant atomically |
| `GET /api/events/:id/registrations`      | Search/filter participants                   |
| `GET /api/events/:id/export`             | Export owned participant data as CSV         |
