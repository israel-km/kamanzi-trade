# Kamanzi Trade

**Your Marketplace, Your Convenience.**

An online shopping marketplace for Uganda: prices in UGX, payment by MTN Mobile Money or Airtel Money (manual verification by the shop), delivery tracking, and an administrator dashboard.

Built with Next.js (App Router, TypeScript), Tailwind CSS, PostgreSQL and Prisma.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
cp .env.example .env        # then edit .env — set SEED_ADMIN_PASSWORD (10+ characters)

npm run db:start            # terminal 1: starts a local PostgreSQL (leave it running)

npm run db:push             # terminal 2: creates the tables
npm run db:seed             # adds categories, delivery areas, sample products and the admin account
npm run dev                 # http://localhost:3000
```

`npm run db:start` runs a self-contained PostgreSQL on port 54329 with its data in `.pgdata/`, so nothing else has to be installed. To use your own PostgreSQL server instead, skip that step and put its connection string in `DATABASE_URL`.

Log in at `/login` with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from your `.env`; administrators are taken to `/admin`.

## First-time shop setup (Admin → Settings)

1. **Mobile Money numbers.** Enter your MTN and/or Airtel payment number and registered name. Until you do, customers can place orders but are not shown anywhere to pay.
2. **WhatsApp and phone number** for customer help.
3. **Delivery areas and charges**, plus the charge for districts not in the list.
4. **Proof of payment**: transaction ID, screenshot, either, or both.
5. Check the payment instructions shown to customers against your network's current USSD menu.
6. Replace the sample products with your own (Admin → Products).

## How an order flows

| Step | Who | Status |
| --- | --- | --- |
| Places the order | Customer | Awaiting Payment |
| Pays by Mobile Money on their phone, then submits transaction ID and/or screenshot | Customer | Payment Verification Pending |
| Checks the real Mobile Money statement and approves (or rejects with a reason) | Admin | Payment Confirmed (or back to Awaiting Payment) |
| Prepares, packs, assigns a delivery person | Admin | Order Processing → Ready for Delivery → Out for Delivery |
| Marks as delivered | Admin | Delivered |

The customer is notified in the app at every step. An order is **never** marked as paid automatically: the "Pay with Mobile Money" button only opens the phone's dialer with the USSD code, and a submitted screenshot or transaction ID is only a claim until an administrator approves it.

## Project layout

```
prisma/schema.prisma      database schema
prisma/seed.ts            sample data + first admin account
src/app/(shop)/           customer pages: home, products, cart, checkout, orders, account
src/app/admin/            administrator dashboard (admins only)
src/app/api/files/        serves images; payment screenshots only to admins and their owner
src/actions/              server-side logic for every form (validated on the server)
src/lib/                  auth, sessions, storage, cart, order rules, formatting
src/lib/payments.ts       where official MTN / Airtel API integrations plug in later
```

## Security notes

- Passwords are hashed with scrypt; sessions are random tokens stored hashed in the database, in an httpOnly cookie.
- Every admin action checks the administrator role on the server. Customers can only load their own orders, addresses and payment screenshots.
- Uploaded images are re-encoded on the server (this rejects non-images and strips metadata) and stored outside the public folder.
- Stock is reserved inside a database transaction, each checkout form can create at most one order, and every status change is recorded in an append-only history.

## Going live (free): Vercel + Neon

GitHub stores the code but cannot run it — the shop needs a server and a database. [Vercel](https://vercel.com) runs the site straight from this repository and [Neon](https://neon.tech) provides the PostgreSQL database. Both have free plans.

1. Go to https://vercel.com/signup and choose **Continue with GitHub** (sign in as the account that owns this repository).
2. **Add New → Project**, pick the `kamanzi-trade` repository and click **Import**. Do not deploy yet.
3. Open **Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `SEED_ADMIN_EMAIL` | the email you will log in to the admin dashboard with |
   | `SEED_ADMIN_PASSWORD` | a strong password, at least 10 characters |
   | `SEED_ADMIN_NAME` | your name |
   | `SEED_ADMIN_PHONE` | your phone number, e.g. 0772123456 |

4. Click **Deploy**. This first deployment fails because there is no database yet — that is expected.
5. In the project, open **Storage → Create Database → Neon** (Postgres), accept the defaults and connect it to the project. This adds `DATABASE_URL` automatically.
6. Open **Deployments**, click the **⋯** menu on the latest one and choose **Redeploy**.

The build creates the tables, adds the sample products and your admin account, and gives you a link like `https://kamanzi-trade.vercel.app`. Every later `git push` to `main` updates the live site automatically.

After it is live: log in at `/login`, open **Admin → Settings** and enter your Mobile Money and WhatsApp numbers.

Notes for hosting:

- **Images** are stored in the database on Vercel (`STORAGE_DRIVER="db"`, chosen automatically). That is fine for a few hundred products. For a large catalogue, switch to `STORAGE_DRIVER="s3"` with a **private** S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2) and fill in the `S3_*` variables.
- Large photos are reduced in the browser before upload, which keeps them under Vercel's 4.5 MB upload limit.
- On a VPS instead: set `DATABASE_URL`, `COOKIE_SECURE="true"` (with HTTPS), then `npm run db:push`, `npm run db:seed`, `npm run build`, `npm start`. `STORAGE_DRIVER="local"` works there.
- The login attempt limiter is kept in memory per server instance; on a busy multi-instance deployment move it to a shared store.

## Status

Work in progress. Verified end to end in the browser so far: browsing, search and filters, cart, registration/login, checkout, payment-proof submission, admin payment approval, status updates through to delivery, notifications, product creation with image upload, and access control between customers.

Still to do / not yet verified:

- Payment rejection, order cancellation and stock restoration paths (written, not yet tested).
- Account page (profile, addresses, password change) and admin customers pages (written, not yet tested).
- The S3 storage driver (written, untested — needs real bucket credentials). The local and database drivers are tested.
- The Vercel + Neon deployment steps above (build script tested locally, not yet run on Vercel).
- Mobile-width visual review.
- Sample product photos in `prisma/seed-images/` come from Unsplash and are placeholders for the shop's own photos.
