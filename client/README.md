# SafeKeep — client

An advanced, editorial white front end for SafeKeep, the personal document vault.
React 19 + Vite, plain CSS, no UI framework.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
```

The dev server proxies `/api` to `http://localhost:4000` (see `vite.config.js`).
Point that at your Express server, or serve `dist/` behind the same origin as the API.

## Backend contract

The client is unchanged in what it asks the server for. Every request carries
`Authorization: Bearer <token>` from `localStorage.token`.

| Method | Path | Body / notes |
| --- | --- | --- |
| GET | `/api/contact` | `{ enabled, phone }` |
| POST | `/api/register` | `{ name, email, password, country, phone }` → `{ token }` |
| POST | `/api/login` | `{ email, password }` → `{ token }` |
| GET | `/api/me` | user + `files[]`, `used`, `limit`, `pro_mb`, `plan`, `role` |
| GET | `/api/files/:id` | file blob |
| POST | `/api/files` | multipart, field `files` (repeatable) |
| DELETE | `/api/files/:id` | |
| GET | `/api/pay` | `{ price, methods[], number, last }` |
| POST | `/api/pay` | `{ method, phone }` or `{ txn }` → `{ url? }` |
| POST | `/api/pay/:id/check` | `{ status }` |
| GET | `/api/admin` | `{ users[], settings }` |
| PUT | `/api/admin/users/:id` | `{ plan?, upgrade_requested?, custom_mb?, blocked? }` |
| DELETE | `/api/admin/users/:id` | |
| PUT | `/api/admin/settings` | `{ free_mb, pro_mb }` |
| PUT | `/api/admin/price` | `{ price }` |
| PUT | `/api/admin/gateway/:name` | provider keys + `live`, or `{ remove: true }` |
| GET | `/api/admin/pay` | `{ price, saved[], number }` |
| PUT | `/api/admin/system` | `{ enabled }` |
| PUT | `/api/admin/account` | `{ email, current, password }` → `{ token }` |
| PUT | `/api/admin/contact` | `{ phone }` |

## Demo mode

If the API cannot be reached, the client switches to a local demo backend
(`src/lib/demo.js`) so every screen stays explorable with sample data. A red bar
at the top says so, and **Exit demo** returns to the real API.

Demo accounts: `admin@safekeep.rw` / `admin1234` (admin console) — or sign in with
any email and password as a regular user.

## Structure

```
src/
  App.jsx                 routing, session, toasts
  lib/                    api client, demo backend, formatting, file types
  components/             header, footer, modal, toast, meter, preview, actions
  pages/                  Landing, Contact, Auth, Dashboard, Pay, Admin
  styles/                 tokens, base, components, landing, dashboard, admin
```

## Design

Editorial direction: paper-white surfaces, hairline rules, Playfair Display for
display type, Instrument Sans for UI, and a single deep-red seal accent. Light is
the default; the moon button in the masthead switches to a dark variant.
