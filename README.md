# PlateRelay 🍲

### Connecting surplus food with people who need it.

PlateRelay is a full-stack MERN platform for food redistribution. Donors publish surplus food with an expiry time, receivers claim it exclusively, and the donor confirms the handover with a six-digit pickup code. The platform reduces food waste, and every step is recorded in an audit trail.

## 🌐 Live Application

- **Frontend:** https://platerelay-seven.vercel.app
- **Backend API:** https://platerelay-api-3cm3.onrender.com
- **Health check:** https://platerelay-api-3cm3.onrender.com/api/health?
- **Repository:** https://github.com/SakshiKolhe-3095/platerelay-mern

> **First load can take about a minute.** The backend runs on a free hosting tier that sleeps when idle. If the first request is slow, wait and retry.

## 🔑 Demo Accounts

| Role | Email | Password |
|---|---|---|
| Donor | `donor1@demo.platerelay.test` | `Demo@12345` |
| Receiver | `receiver1@demo.platerelay.test` | `Demo@12345` |

Also available: `donor2@…` and `receiver2@…` (same password). The login page has one-click **Demo donor** and **Demo receiver** buttons.

> If the demo listings have expired, publish a new one as the demo donor.

**Try this in two browser profiles:** sign in as the receiver, claim a listing and open its pickup code. As the donor, open the same listing and enter the code to complete the donation. Enter a wrong code to see the attempt limit.

## ✨ Features

### Authentication and roles
- Registration and login for **donors** and **receivers**; roles are limited to these two.
- JWT authentication (HS256, 2-hour expiry) and bcrypt password hashing.
- Protected routes on the client and role and ownership checks on the server.

### Donors
- Publish, edit and cancel food listings (title, description, category, dietary type, quantity and unit, pickup address, expiry up to 48 hours ahead, optional location).
- Dashboard with status tabs, summary cards and pagination.
- Verify a pickup by entering the receiver's code; see the receiver's contact details after a claim.

### Receivers
- Browse available food: title search, category and dietary filters, **Urgent only** (under 2 hours to expiry), sort by expiring soonest or newest, pagination.
- Live countdown on every card and an **Urgent** badge.
- Claim, release, and view the pickup code; **My claims** with status tabs and personal impact statistics.

### Claim and pickup workflow
- A claim is exclusive: two receivers can never hold the same listing.
- The six-digit pickup code is derived from a server secret and is never stored.
- Only the donor can verify; five wrong attempts lock the claim.
- Releasing and re-claiming resets the counter and invalidates the old code.

### Audit trail and impact
- Every important action is recorded: created, edited, claimed, released, wrong verification (attempt number only), completed, cancelled.
- Donors see the full history; receivers see only events they took part in.
- Public impact statistics (completed donations, servings redistributed, listings available) and personal dashboards.

## 🧠 Design Decisions

| Problem | Decision | Why |
|---|---|---|
| Two receivers claim the same listing | One conditional `findOneAndUpdate` (status `available` and `expiresAt` in the future) | The check and the write are one atomic database operation, so only one request can match. Covered by a six-way concurrent-claim test. |
| Pickup code storage | The code is derived with HMAC from a server secret, the listing id and the claim time. It is never stored. | The receiver can view it again; a new claim changes the claim time, so the old code stops working. |
| Guessing the pickup code | Wrong attempts are counted with a guarded atomic `$inc`; after 5, verification is locked for that claim. Comparison is constant-time. | Concurrent wrong attempts cannot exceed the limit. The service returns first and throws after the transaction commits, so a failed attempt is still recorded. |
| Expiry on a sleeping host | Expiry is part of every query and of the claim filter. No background job is needed for correctness. | A free host may be asleep, so timers cannot be trusted. |
| Audit consistency | Events are written in the same transaction as the state change when supported, with a sequential fallback. The model blocks updates and deletes. | History stays consistent with listing state. |
| Privacy | Contact details are shown only to the donor and the claimant. Public browse responses omit claim and verification fields. | Privacy by default. |
| Input safety | Strict Zod schemas on every route reject unknown fields; the client cannot set `status`, `donor` or `claimedBy`. Search input is regex-escaped. | Prevents mass assignment and operator injection. |

### Listing states

| From | To | Triggered by |
|---|---|---|
| (new) | available | Donor publishes |
| available | claimed | Receiver claims (atomic) |
| claimed | available | Receiver releases |
| claimed | completed | Donor verifies the pickup code |
| available | cancelled | Donor cancels |
| available, claimed | expired | Expiry time passes (checked in every query) |
```

## 🏗️ Architecture

```text
React (Vite) → Axios → Express route → middleware → controller → service → Mongoose model → MongoDB Atlas
```

**Backend layers:** routes map URLs; middleware handles authentication, role checks, validation, rate limiting and errors; controllers handle HTTP only; **services hold all business rules and database logic**; models define schemas and indexes. `app.js` builds the Express app and `server.js` starts it, so Supertest can test the app without opening a port.

**Frontend:** pages for each screen, reusable components, an auth context, a shared Axios client that attaches the token and signs the user out on an invalid session, and hooks for data loading, debouncing and live countdowns.

### Data model

| Collection | Purpose | Indexes |
|---|---|---|
| `users` | Donor and receiver accounts | unique `email` |
| `listings` | Food listings, claim state, verification attempts | `{status, expiresAt}`, `{donor, createdAt}`, `{claimedBy, status}`, optional `2dsphere` on `location` |
| `auditevents` | Append-only activity history | `{listing, createdAt}` |

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, Lucide, react-hot-toast |
| Backend | Node.js, Express 5, Mongoose, Zod |
| Auth and security | JWT, bcryptjs, Helmet, CORS, express-rate-limit |
| Database | MongoDB Atlas |
| Testing | Jest, Supertest |
| Deployment | Vercel (client), Render (API), Atlas |

## 📁 Project Structure

```text
PlateRelay/
├── client/
│   └── src/ api, components, context, hooks, pages, routes, utils
├── server/
│   ├── scripts/ seed.js
│   └── src/ config, controllers, middleware, models, routes,
│            services, validators, utils, testUtils, __tests__
├── docs/
│   ├── CODE0_USAGE_LOG.md
│   └── code0/            Code0 screenshots and plan output
├── screenshots/
└── README.md
```

## ⚙️ Local Setup

**Prerequisites:** Node.js 20+, npm, a MongoDB Atlas (or local) database, Git.

```bash
git clone https://github.com/SakshiKolhe-3095/platerelay-mern.git
cd platerelay-mern
```

**Backend**
```bash
cd server
npm install
```
Create `server/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=your_mongodb_connection_string_with_a_database_name
MONGODB_TEST_URI=your_separate_test_database_connection_string
JWT_SECRET=a_random_secret_of_at_least_32_characters
JWT_EXPIRES_IN=2h
PICKUP_CODE_SECRET=a_different_random_secret_of_at_least_32_characters
CLIENT_ORIGIN=http://localhost:5173
```
```bash
npm run dev
```
API: `http://localhost:5000`, health check at `/api/health`.

**Frontend** (second terminal)
```bash
cd client
npm install
```
Create `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```
```bash
npm run dev
```
App: `http://localhost:5173`.

**Demo data (optional)**
```bash
npm --prefix server run seed
```
Writes to the database named in `MONGODB_URI`. It replaces only the demo users (`@demo.platerelay.test`) and their listings, and refuses to run with `NODE_ENV=production`.

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `PORT`, `NODE_ENV` | server | Port and environment |
| `MONGODB_URI` | server | Main database |
| `MONGODB_TEST_URI` | server | Separate test database (its name must contain `test`) |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | server | Token signing and lifetime |
| `PICKUP_CODE_SECRET` | server | Pickup code derivation (separate from the JWT secret) |
| `CLIENT_ORIGIN` | server | Allowed frontend origin (CORS) |
| `VITE_API_URL` | client | Backend API base URL |

Never commit real credentials. Only `.env.example` files are in the repository.

## 🔌 API Overview

All endpoints use the `/api` prefix. Errors share one format: `{ success: false, error: { code, message, details? } }`.

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/api/health` | public | Liveness check |
| POST | `/api/auth/register` | public | Register |
| POST | `/api/auth/login` | public | Sign in |
| GET | `/api/auth/me` | any | Current user |
| GET | `/api/listings` | any | Browse (search, filters, sort, pagination) |
| POST | `/api/listings` | donor | Create a listing |
| GET | `/api/listings/mine` | any | Donor's listings, or receiver's claims |
| GET | `/api/listings/:id` | any | Details (contact data only for involved parties) |
| PATCH | `/api/listings/:id` | donor (owner) | Edit while available |
| POST | `/api/listings/:id/cancel` | donor (owner) | Cancel (record is kept) |
| POST | `/api/listings/:id/claim` | receiver | Claim |
| POST | `/api/listings/:id/release` | receiver (claimant) | Release a claim |
| GET | `/api/listings/:id/pickup-code` | receiver (claimant) | View the pickup code |
| POST | `/api/listings/:id/verify` | donor (owner) | Verify the code and complete |
| GET | `/api/listings/:id/events` | involved parties | Audit timeline |
| GET | `/api/stats/public` | public | Impact statistics |
| GET | `/api/stats/me` | any | Personal statistics |

## 🧪 Testing

The backend has **8 test suites with 126 passing tests** (Jest and Supertest, against a separate test database).

```bash
npm --prefix server test -- --runInBand
```

Covered: registration and login, token tampering and expiry, role and ownership checks, listing validation, browse filters and regex-safe search, **six concurrent claims with exactly one winner**, release and re-claim code invalidation, **wrong-code lockout including ten simultaneous attempts**, double-completion, expiry, audit events, statistics and models.

The test setup refuses to run unless the test database name differs from the main database and contains `test`. The frontend has no automated tests yet; it was verified manually in two browser profiles, including the full claim and verify journey on the deployed site.

## 🚀 Deployment

- **Frontend:** Vercel, root directory `client`, `VITE_API_URL` set to the API URL, SPA rewrites in `client/vercel.json`.
- **Backend:** Render web service, root directory `server`, start command `npm start`, environment variables set in the dashboard.
- **Database:** MongoDB Atlas, with a separate production database.
- Both services currently build from the `dev` branch, which is identical to `main`.

## 🔒 Security

- Passwords hashed with bcrypt; JWT verified on every request and the user reloaded from the database, so deactivation takes effect immediately.
- Role and ownership enforced on the server; the role is never taken from the token or request body.
- Login returns one generic error for unknown email and wrong password.
- Strict Zod validation, a 10 KB body limit, Helmet headers, a CORS allowlist, and rate limiting on login and register.
- Pickup codes are never stored, logged, cached (`Cache-Control: no-store`) or included in audit events.
- Stack traces are never returned to clients.

## 🤖 AI Development Experience (Code0)

Code0 (CodeZero) was used as a planning and review tool. Its output was treated as input to be checked, not accepted automatically. Other general-purpose AI chat assistants were also used as pair-programming and review aids; I ran and tested the code and can explain every part of it.

### Activity 1: Architecture planning (read-only)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero, "asks first" mode |
| Prompt | Fixed design decisions plus a request for folder structure, schemas, indexes, API, claim flow, tests and risks (`docs/code0/02-architecture-prompt.png`) |
| AI assistance | Inspected the repository read-only, then proposed the structure, schemas, indexes, REST API, auth flow and claim design. No files were edited. |
| What I verified | Compared the plan with my design and requirements before writing any backend code |
| Changes made | Rejected free-form audit `metadata` (it could hold secrets; I used a structured `meta`); rejected an optional TTL index on `expiresAt` (it would delete history); changed `quantity` minimum 1 to any amount above 0 (fractional kg); moved the pickup-code route under `/listings/:id`. Kept the layering, atomic claim filter, expiry-in-query and derived-code ideas. |
| Outcome | Used as a planning reference. The implementation is covered by 126 tests. |
| Evidence | `docs/code0/`, `docs/CODE0_USAGE_LOG.md` |

### Activity 2: Security review of the claim logic (read-only)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero, "asks first" mode |
| Prompt | Review `claim.service.js` and `pickupCode.js` for race conditions, authorization gaps and security flaws; no edits, no commands |
| AI assistance | Read the files and their dependencies and reported three findings: a claim race without transactions, an authorization gap on claim, and a hardcoded pickup secret |
| What I verified | Checked each finding against the code and my concurrency tests |
| Outcome | **All three findings were rejected as incorrect.** A single-document `findOneAndUpdate` is atomic with or without a transaction, and my six-way concurrent claim test confirms it. Any receiver may claim by design, and the route requires the receiver role. The pickup secret is read from an environment variable. The one valid point, that the audit event is not transactional when the database lacks transactions, was already a documented fallback. No code changed. |
| Evidence | `docs/code0/activity-2-security-review.md`, `docs/code0/activity-2-review.png` |

### Activity 3: Tracing the claim flow (read-only)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero |
| Prompt | Trace a receiver clicking "Claim this listing" from the React component to the database and audit event; no edits |
| AI assistance | Listed the full path: `ListingDetail.jsx`, the API client and interceptor, the route, `authenticate`, `requireRole`, the controller, `withTransaction`, `claimListing`, `Listing.activeFilter` and `recordEvent` |
| What I verified | Opened every file it named and followed the call order |
| Outcome | The trace was accurate and matched my implementation. I used it to rehearse explaining the request flow end to end. No code changed. |
| Evidence | `docs/code0/activity-3-claim-trace.md`, `docs/code0/activity-3-trace.png` |

### Activity 4: Unit-test proposal for date helpers (rejected)

| Field | Details |
|---|---|
| Provider / model / agent | OpenRouter, Auto (free), Code-Zero |
| Prompt | Propose Vitest tests for `timeLeft`, `isUrgent` and `effectiveStatus`, including boundary cases; propose only |
| AI assistance | Proposed three groups of tests |
| What I verified | Read the proposal against `client/src/utils/format.js` |
| Outcome | **Not used.** It passed durations to `timeLeft`, which expects an expiry timestamp, so most assertions would be wrong. Imports were missing, and its boundary tests depended on a clock captured once. No tests were added, and the frontend remains untested as stated in Known Limitations. |
| Evidence | `docs/code0/activity-4-test-proposal.md`, `docs/code0/activity-4-test-proposal.png` |

## ⚠️ Known Limitations

- **Cold starts:** the free backend sleeps when idle, so the first request can take about a minute.
- **Database access:** MongoDB Atlas allows all IP addresses because the free host has no fixed outbound IP. Credentials still protect the database.
- **Sessions:** the login token is stored in `localStorage` and expires after 2 hours. There are no refresh tokens.
- **Audit log:** events are append-only at the application level, not enforced by the database.
- **Tests:** automated tests cover the backend only.
- **Not built:** nearby search and maps, email notifications, image uploads, an admin console, receiver verification and CO₂ estimates.

## 📌 Future Improvements

- Nearby search (listings already accept coordinates) and a map view.
- Notifications for new listings, claims and approaching expiry.
- Receiver verification by an administrator.
- Frontend automated tests and accessibility testing.
- Refresh tokens and httpOnly cookie sessions.

## 👩‍💻 Author

**Sakshi Kolhe**, B.Tech Computer Science and Engineering (AI/ML)

- GitHub: [SakshiKolhe-3095](https://github.com/SakshiKolhe-3095)
- LinkedIn: [Sakshi Kolhe](https://www.linkedin.com/in/sakshikolhe309/)