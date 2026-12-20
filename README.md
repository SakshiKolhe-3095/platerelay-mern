# PlateRelay 🍲

### Connecting surplus food with people who need it.

PlateRelay is a full-stack food redistribution platform built using the MERN stack. It enables food donors to publish surplus food listings and allows receivers to discover, claim, and collect available food through a secure pickup verification workflow.

The platform aims to reduce food waste, encourage responsible food sharing, and make food redistribution more transparent and accountable.

## 🌐 Live Application

- **Frontend:** https://platerelay-seven.vercel.app
- **Backend API:** https://platerelay-api-3cm3.onrender.com
- **Health Check:** https://platerelay-api-3cm3.onrender.com/api/health
- **GitHub Repository:** https://github.com/SakshiKolhe-3095/platerelay-mern

## ✨ Key Features

### 1. Role-Based Authentication
- Separate donor and receiver accounts.
- Secure password hashing.
- JWT-based authentication.
- Protected routes and role-based authorization.

### 2. Food Listing Management
- Donors can create, edit, and cancel their own food listings.
- Listings include food title, description, category, dietary information, quantity, pickup address, and expiry time.
- Expired listings are excluded from active browsing and claiming.

### 3. Food Discovery
- Receivers can browse available food listings.
- Search listings by title.
- Filter by category and dietary preference.
- Discover urgent listings approaching expiry.
- Paginated listing results.

### 4. Claim and Pickup Workflow
- Receivers can claim available listings.
- A receiver can release an active claim.
- Pickup codes are generated securely and are not stored in the database.
- Donors verify pickup codes to confirm successful handovers.
- Verification is limited to five incorrect attempts per claim.
- Releasing and claiming again resets the verification attempt limit and generates a new pickup code.

### 5. Audit Trail
- Important listing and claim activities are recorded.
- Donors and receivers can view relevant activity history.
- Audit events preserve a record of listing creation, updates, claims, releases, verification failures, cancellations, and completed donations.
- Pickup codes are not included in audit history.

### 6. Dashboards and Impact Statistics
- Separate dashboards for donors and receivers.
- Listing and claim status summaries.
- Completed donation statistics.
- Public impact statistics without exposing personal user information.

## 📸 Application Screenshots

### Landing Page
![PlateRelay Landing Page](screenshots/landing-page.png)

### Authentication
![PlateRelay Authentication](screenshots/authentication.png)

### Donor Dashboard
![PlateRelay Donor Dashboard](screenshots/donor-dashboard.png)

### Receiver Dashboard
![PlateRelay Receiver Dashboard](screenshots/receiver-dashboard.png)

### Listing Details
![PlateRelay Listing Details](screenshots/listing-details.png)

### Secure Pickup Verification
![PlateRelay Pickup Verification](screenshots/pickup-verification.png)

### Completed Donation
![PlateRelay Completed Donation](screenshots/completed-donation.png)

### Audit Timeline
![PlateRelay Audit Timeline](screenshots/audit-timeline.png)

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS 4 |
| Routing | React Router |
| API Communication | Axios |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Validation | Zod |
| Security | Helmet, CORS, express-rate-limit |
| Testing | Jest, Supertest |
| Deployment | Vercel, Render |
| Database Hosting | MongoDB Atlas |

## 🏗️ Project Structure

```text
PlateRelay/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── routes/
│   │   └── utils/
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   ├── utils/
│   │   └── __tests__/
│   └── package.json
│
├── screenshots/
│   ├── landing-page.png
│   ├── authentication.png
│   ├── donor-dashboard.png
│   ├── receiver-dashboard.png
│   ├── listing-details.png
│   ├── pickup-verification.png
│   ├── completed-donation.png
│   └── audit-timeline.png
│
└── README.md
```

## ⚙️ Local Installation and Setup

### Prerequisites

- Node.js 20 or later
- npm
- MongoDB database
- Git

### 1. Clone the repository

```bash
git clone https://github.com/SakshiKolhe-3095/platerelay-mern.git
cd platerelay-mern
```

### 2. Configure the backend

```bash
cd server
npm install
```

Create a `.env` file inside the `server` directory:

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string
MONGODB_TEST_URI=your_separate_test_database_connection_string

JWT_SECRET=your_32_character_or_longer_jwt_secret
JWT_EXPIRES_IN=2h

PICKUP_CODE_SECRET=your_different_32_character_or_longer_secret

CLIENT_ORIGIN=http://localhost:5173
```

Use separate secrets for JWT authentication and pickup-code generation. Keep `.env` out of version control.

### 3. Start the backend

From the `server` directory:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### 4. Configure the frontend

Open a second terminal:

```bash
cd client
npm install
```

Create a `.env` file inside the `client` directory:

```env
VITE_API_URL=http://localhost:5000/api
```

### 5. Start the frontend

From the `client` directory:

```bash
npm run dev
```

Open the local URL displayed by Vite, normally:

```text
http://localhost:5173
```

## 🔐 Environment Variables

### Backend

| Variable | Purpose |
|---|---|
| `PORT` | Backend server port |
| `NODE_ENV` | Application environment |
| `MONGODB_URI` | Main MongoDB connection |
| `MONGODB_TEST_URI` | Separate test database connection |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | JWT expiration duration |
| `PICKUP_CODE_SECRET` | Pickup-code generation secret |
| `CLIENT_ORIGIN` | Allowed frontend origin |

### Frontend

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend API base URL |

Never commit real credentials, database connection strings, tokens, or secrets.

## 🔌 API Overview

All application endpoints use the `/api` prefix.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register an account |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Get authenticated user |
| GET | `/api/listings` | Browse available listings |
| POST | `/api/listings` | Create a food listing |
| GET | `/api/listings/mine` | Get user's listings or claims |
| GET | `/api/listings/:id` | Get listing details |
| PATCH | `/api/listings/:id` | Update a listing |
| POST | `/api/listings/:id/cancel` | Cancel a listing |
| POST | `/api/listings/:id/claim` | Claim a listing |
| POST | `/api/listings/:id/release` | Release a claim |
| GET | `/api/listings/:id/pickup-code` | Retrieve claimant's pickup code |
| POST | `/api/listings/:id/verify` | Verify a pickup code |
| GET | `/api/listings/:id/events` | Get listing activity history |
| GET | `/api/stats/public` | Get public impact statistics |
| GET | `/api/stats/me` | Get personal dashboard statistics |

Protected endpoints require a valid JWT bearer token. Donor and receiver permissions are enforced by the backend.

## 🧪 Testing

The backend uses Jest and Supertest for API and integration testing.

Run the complete backend test suite from the project root:

```bash
npm --prefix server test -- --runInBand
```

Make sure the backend `.env` contains a separate `MONGODB_TEST_URI`. The test setup should use a separate test database rather than the main application database.

### Current Test Results

- **Test suites:** 8 passed
- **Tests:** 126 passed
- **Failed tests:** 0

The test coverage includes authentication, listing management, browsing, role-based authorization, claims, pickup verification, statistics, audit history, and model behaviour.

## 🚀 Deployment

### Frontend — Vercel

- Project: `platerelay`
- Root directory: `client`
- Production branch: `dev`
- Environment variable: `VITE_API_URL`

### Backend — Render

- Service: PlateRelay API
- Production environment: `NODE_ENV=production`
- Database: MongoDB Atlas
- Configure the backend environment variables in the Render dashboard.
- Set `CLIENT_ORIGIN` to the deployed frontend origin.

### Database — MongoDB Atlas

MongoDB Atlas stores user accounts, food listings, and audit events.

## 🔒 Security Considerations

- Passwords are hashed before storage.
- JWT authentication protects private endpoints.
- Backend middleware enforces donor and receiver permissions.
- Input validation is performed using Zod.
- Security headers are configured using Helmet.
- Authentication endpoints use rate limiting.
- Pickup verification has a maximum of five incorrect attempts per claim.
- Public browsing responses exclude private claimant and verification fields.
- Audit history does not expose pickup codes.

## 🔑 Demo Accounts

Use these to explore the live app without registering.

| Role | Email | Password |
|---|---|---|
| Donor | `donor1@demo.platerelay.test` | `Demo@12345` |
| Receiver | `receiver1@demo.platerelay.test` | `Demo@12345` |

The login page also has one-click **Demo donor** and **Demo receiver** buttons.

> **First load can take about a minute.** The backend runs on a free hosting tier that sleeps when idle. If the first request is slow or fails, wait a moment and retry.
> If the demo listings have expired, publish a new one as the demo donor.

## 🧠 Design Decisions

| Problem | Decision | Why |
|---|---|---|
| Two receivers claim the same listing | One conditional `findOneAndUpdate` (status `available` and `expiresAt` in the future) | The check and the write are one atomic database operation, so only one request can match. Covered by a concurrent-claim test. |
| Pickup code storage | The 6-digit code is derived with HMAC from a server secret, the listing id and the claim time. It is never stored. | The receiver can view it again, and releasing then re-claiming changes the claim time, so the old code stops working. |
| Guessing the pickup code | Wrong attempts are counted with a guarded atomic `$inc`. After 5, verification is locked for that claim. | Concurrent wrong attempts cannot exceed the limit. The service returns first and throws after the transaction commits, so a failed attempt is still recorded. |
| Expiry on a sleeping host | Expiry is part of every query and of the claim filter. No background job is required for correctness. | A free host may be asleep, so timers cannot be trusted. |
| Audit trail | Events are written in the same transaction as the state change when the database supports transactions, with a fallback to a sequential write. The model blocks updates and deletes. | Keeps history consistent with the listing state. |
| Who can see what | Donor and receiver contact details are shown only to the two parties after a claim. Public browse responses omit claim and verification fields. | Privacy by default. |
| Input safety | Zod strict schemas on every route reject unknown fields. Roles are limited to donor and receiver at registration. | Prevents mass assignment and injection of operators. |

## ⚠️ Known Limitations

- **Cold starts:** the free backend sleeps when idle, so the first request can take about a minute.
- **Database access:** MongoDB Atlas allows all IP addresses because the free host has no fixed outbound IP. Credentials still protect the database.
- **Sessions:** the login token is stored in `localStorage` and expires after 2 hours. There are no refresh tokens.
- **Audit log:** events are append-only at the application level, not enforced by the database.
- **Not built:** nearby search and maps, email notifications, image uploads, an admin console, receiver verification and CO₂ estimates.

## 📌 Future Improvements

- Automated notifications for new listings and approaching expiry.
- Geolocation-based food discovery.
- Email or SMS notifications for successful claims.
- Enhanced analytics and impact reporting.
- Additional automated accessibility and mobile-device testing.

## 👩‍💻 Author

**Sakshi Kolhe**

B.Tech — Computer Science and Engineering (AI/ML)

- GitHub: [SakshiKolhe-3095](https://github.com/SakshiKolhe-3095)
- LinkedIn: [Connect with me](https://www.linkedin.com/in/sakshikolhe309/)

---

*PlateRelay — Making surplus food meaningful through technology.*