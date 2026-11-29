# Jamshot

Jamshot is a full-stack e-commerce application for discovering and buying small-batch preserves. It combines a responsive React storefront with customer accounts, order management, and a seller dashboard, backed by an Express API and MongoDB.

## Live Demo

- **Frontend:** [Jamshot](https://jamshot-flame.vercel.app)
- **Backend Health:** [API Health Check](https://j4mshot-backend.onrender.com/api/health)

## Table of contents

- [Product overview](#product-overview)
- [Sample UI](#sample-ui)
- [Architecture](#architecture)
- [Deployment](#deployment)
- [Technology](#technology)
- [Run locally](#run-locally)
- [Environment configuration](#environment-configuration)
- [Application routes](#application-routes)
- [API overview](#api-overview)
- [Project structure](#project-structure)
- [Data model](#data-model)
- [Scripts](#scripts)
- [Security and limitations](#security-and-limitations)

## Product overview

### Storefront and customer features

- Browse the preserve catalog, search by product or category, and filter by category.
- View product details, check stock, and manage a persistent shopping cart.
- Create an account, sign in, and edit basic profile details.
- Place cash-on-delivery orders. Card and PayPal checkout are unavailable until a payment provider is integrated.
- View order history and fulfillment progress, cancel pending or processing orders before dispatch, and confirm COD payment after delivery. Cancellation also cancels pending or authorized payments; refunds for paid transactions are handled separately.
- Submit a product review after the order is delivered and paid.

### Seller features

- Review confirmed paid revenue, order, pending-fulfillment, and customer metrics.
- Create, edit, activate, hide, restock, and remove product listings.
- Search the catalog, inspect order details, and update fulfillment statuses.
- Correct terminal order statuses with a required reason and audit history.
- View customer profiles, account status, order counts, and order history.

## Sample UI

The interface uses a warm cream canvas, deep-green navigation, and coral accents throughout. The storefront begins with a promotional bar and editorial hero, followed by product categories and a responsive product grid. Search, product details, and the shopping bag open as focused interactive views.

| Route | Screen | What it shows |
|---|---|---|
| `/` | Storefront | Hero, product catalog, category filters, product details, and cart/checkout |
| `/login` | Sign in | Customer and seller authentication |
| `/signup` | Create account | New customer registration |
| `/account` | Customer account | Profile, order history, delivery progress, payment, and eligible reviews |
| `/admin` | Seller dashboard | Business overview, orders, products, and customers |

## Architecture

```mermaid
flowchart LR
  Browser["Browser<br/>React + TypeScript + Vite"] -->|JSON over HTTP| API["Express API"]
  API --> Middleware["Helmet · CORS · JSON parsing"]
  Middleware --> Routes["REST routes"]
  Routes --> Auth["JWT authentication<br/>role authorization"]
  Auth --> Controllers["Controllers"]
  Controllers --> Models["Mongoose models"]
  Models --> DB[("MongoDB")]
  Browser --> Assets["Local product and brand assets"]
```

The frontend communicates with the backend through a centralized API client. 
During local development, it connects to the local Express API. In production, 
API requests are routed through Vercel rewrites to the Render backend.

## Deployment

Jamshot uses the following production infrastructure:

| Service | Platform | Responsibility |
|---|---|---|
| Frontend | Vercel | Hosts the React application |
| Backend | Render | Hosts the Express REST API |
| Database | MongoDB Atlas | Stores application data |
| Email | Gmail SMTP | Sends password-reset emails |

The frontend communicates with the backend through API requests, while the backend handles authentication, business logic, and database operations.

## Technology

| Area | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript |
| Database | MongoDB 8, Mongoose 9 |
| Authentication | JWT session cookies, CSRF protection, and bcrypt password hashing |
| Local database option | Docker Compose |

## Run locally

### Prerequisites

- Node.js `20.19+` or `22.12+`
- npm
- MongoDB 8, either installed locally or running through Docker Compose

### 1. Install dependencies

From the repository root:

```bash
npm ci
```

### 2. Configure the environment

Create a local `.env` file from the checked-in template:

```powershell
Copy-Item .env.example .env
```

Use `cp .env.example .env` on macOS/Linux. Replace the `JWT_SECRET` value with a unique, randomly generated secret before starting the API. For example, generate one with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Copy the generated value into `.env`. Never commit `.env` or use development credentials in a shared or production environment.

### 3. Start MongoDB

With Docker Compose:

```bash
docker compose up -d mongodb
```

This starts MongoDB on `127.0.0.1:27017` and stores its data in the `mongodb-data` Docker volume. The database port is bound to the local machine only. This is for development; configure authentication and a private network for production. If MongoDB is installed locally, make sure it is running and keep the default local connection string in `.env`.

### 4. Start the API and frontend

Open two terminals in the repository root.

**Terminal 1 — API:**

```bash
npm run server:dev
```

**Terminal 2 — frontend:**

```bash
npm run dev
```

Open the Vite URL printed in the frontend terminal (normally `http://localhost:5173`). The API listens on `http://localhost:5000`; its health endpoint is `http://localhost:5000/api/health`.

### Optional: load sample catalog data

```bash
npm run seed
```

The seed script adds sample categories and products and creates local development accounts. Before running it, set unique `DEMO_ADMIN_PASSWORD` and `DEMO_CUSTOMER_PASSWORD` values in `.env` (at least 16 characters each). The script is disabled when `NODE_ENV=production` and will not reset existing account passwords. Do not run it against production data.

## Environment configuration

The root `.env.example` contains safe local defaults. Values in `.env` are loaded by the backend and Vite from the repository root.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Backend HTTP port. |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/jamshot` | MongoDB connection string. `MONGO_URI` is also accepted as a compatibility alias. |
| `JWT_SECRET` | Must be set | Secret used to sign and verify authentication tokens. Use a unique random value. |
| `DEMO_ADMIN_PASSWORD` | Must be set to run seed | Unique password for the local demo administrator; never reuse a production password. |
| `DEMO_CUSTOMER_PASSWORD` | Must be set to run seed | Unique password for the local demo customer; never reuse a production password. |
| `SMTP_HOST` | Must be set for password resets | SMTP server hostname. |
| `SMTP_PORT` | `587` | SMTP server port. |
| `SMTP_SECURE` | `false` | Set to `true` for implicit TLS, typically on port 465. STARTTLS is required otherwise. |
| `SMTP_USER` | Must be set for password resets | SMTP authentication username. |
| `SMTP_PASSWORD` | Must be set for password resets | SMTP authentication password; keep it private. |
| `SMTP_FROM` | Must be set for password resets | Verified sender address for reset emails. |
| `AUTH_COOKIE_SAME_SITE` | `lax` | Cookie SameSite policy (`strict`, `lax`, or `none`). `none` is for cross-site frontend/API deployments and requires HTTPS. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed browser origin for CORS. |
| `VITE_API_URL` | `http://localhost:5000` | API base URL used by the frontend. |
| `MONGODB_DNS_SERVERS` | Unset | Optional comma-separated DNS servers for MongoDB SRV resolution. |
| `MONGODB_TLS_MAX_VERSION` | `TLSv1.2` | Maximum TLS version used for TLS MongoDB connections. |

Restart the relevant development process after changing environment values. Variables prefixed with `VITE_` are exposed to browser code; do not put secrets in them.

## Application routes

| Path | Access | Description |
|---|---|---|
| `/` | Public | Storefront and catalog |
| `/login` | Public | Sign in |
| `/signup` | Public | Customer registration |
| `/forgot-password` | Public | Request a password reset email |
| `/reset-password` | Public | Set a new password from a reset link |
| `/account` | Customer | Profile, orders, payments, and reviews |
| `/admin` | Admin | Seller dashboard |

## API overview

All API routes are prefixed with `/api`. Protected routes require the session cookie; seller operations additionally require the admin role.

| Area | Routes | Access |
|---|---|---|
| Health | `GET /health` | Public |
| Authentication | `GET /auth/csrf`, `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`, `PATCH /auth/me/profile` | Public or signed-in customer |
| Catalog | `GET /products`, `GET /categories`, `GET /products/:id/reviews` | Public |
| Cart | `GET /cart`, `PUT /cart`, `DELETE /cart` | Signed-in customer |
| Orders | `POST /orders`, `GET /orders/me`, `PATCH /orders/:id/cancel`, `POST /orders/:id/pay-cod` | Signed-in customer |
| Product reviews | `POST /products/:id/reviews`, `PATCH /reviews/:id`, `DELETE /reviews/:id` | Signed-in customer |
| Seller operations | `/admin/users`, `/admin/orders`, `/admin/orders/:id/correction`, `/admin/orders/:id/payment`, `/admin/products`, `/admin/reviews` and their supported create/update routes | Admin |

## Project structure

```text
.
├── backend/
│   └── src/
│       ├── config/       # Environment configuration
│       ├── controllers/  # Request handling and business rules
│       ├── models/       # Mongoose schemas
│       ├── routes/       # REST endpoint definitions
│       ├── app.ts        # Express middleware and route registration
│       ├── db.ts         # MongoDB connection
│       └── server.ts     # API startup and shutdown
├── public/               # Public static assets
├── src/
│   ├── assets/           # Brand and product artwork
│   ├── components/       # Storefront UI components
│   ├── data/             # Local catalog fallback data
│   ├── lib/              # API client and frontend helpers
│   ├── modal/            # Dialog and modal UI
│   └── pages/            # Home, authentication, account, and admin screens
├── DATA_MODEL.md         # Collections, relationships, and business rules
└── docker-compose.yml    # Local MongoDB service
```

## Data model

MongoDB stores users, customer/admin profiles, categories, products, carts, orders, payments, and reviews. Cart items, order items, and addresses are embedded documents rather than separate collections. Orders preserve product name, image, and unit-price snapshots so purchase history remains meaningful if a listing changes.

For the entity relationship diagram, collection descriptions, checkout rules, and integrity details, see [DATA_MODEL.md](DATA_MODEL.md).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server. |
| `npm run server:dev` | Start the API with automatic reload. |
| `npm run server` | Start the API without watch mode. |
| `npm run seed` | Add or reconcile local sample data and development accounts. |
| `npm run build` | Type-check the frontend and build production assets. |
| `npm run backend:typecheck` | Type-check the backend. |
| `npm run lint` | Run ESLint. |
| `npm run preview` | Preview the production frontend build locally. |
| `npm run migrate` | Audit legacy data in dry-run mode. Use `npm run migrate -- --apply` only after reviewing the report and backing up the database. |
| `npm run cleanup` | Print a dry-run report for the configured database. `npm run cleanup -- --apply` deletes carts, orders, payments, and reviews and resets product inventory; use only with explicit authorization and a verified backup. |

## Security and limitations

- Passwords are hashed; JWT session cookies are HTTP-only, SameSite-configured, Secure in production, expire after eight hours, and are checked against the account session version. Admin endpoints enforce authentication and role authorization.
- Sessions automatically log out after 30 minutes without pointer, keyboard, touch, or scroll activity. Activity timestamps synchronize across tabs.
- Authentication no longer relies on a JWT in `localStorage`; only non-secret display data remains there. Mutating API requests require an HTTP-only CSRF cookie, a matching `X-CSRF-Token` header, and the configured exact origin.
- Disabled accounts are rejected on authenticated requests, including requests using previously issued JWTs.
- Helmet, a configured CORS origin, request-size limits, login/signup rate limiting, and MongoDB validation are enabled.
- The frontend stores non-secret display data in browser `localStorage`; use HTTPS in deployed environments.
- Password reset uses SMTP configured by `SMTP_*`, a single-use hashed token expiring after 20 minutes, and IP-based rate limits. Configure a real SMTP account before enabling it in deployment.
- Checkout currently supports cash on delivery only. Card and PayPal payments require a provider integration; admin payment-status updates are manual and do not verify a provider transaction.
- Docker Compose is a local MongoDB development setup, not a production deployment. It binds the unauthenticated database to loopback; production needs MongoDB authentication and private networking.
- Review image fields accept URLs; there is no production file-upload/storage service.
- Configure production secrets and allowed origins outside source control. The seed script is for development only and is disabled when `NODE_ENV=production`.
