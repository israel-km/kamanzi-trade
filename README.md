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

## Going live

- Use a hosted PostgreSQL database and run `npm run db:push` (or create migrations with `npx prisma migrate dev` and deploy with `npm run db:migrate`).
- Serve the site over HTTPS and set `COOKIE_SECURE="true"`.
- **Images:** `STORAGE_DRIVER="local"` writes to the server's disk, which suits a VPS with a persistent disk. On serverless hosts (e.g. Vercel) set `STORAGE_DRIVER="s3"` and fill in the `S3_*` variables for a **private** S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2).
- `npm run build` then `npm start`.

## Status

Work in progress. Verified end to end in the browser so far: browsing, search and filters, cart, registration/login, checkout, payment-proof submission, admin payment approval, status updates through to delivery, notifications, product creation with image upload, and access control between customers.

Still to do / not yet verified:

- Payment rejection, order cancellation and stock restoration paths (written, not yet tested).
- Account page (profile, addresses, password change) and admin customers pages (written, not yet tested).
- The S3 storage driver (written, untested — needs real bucket credentials).
- Mobile-width visual review.
- Sample product photos in `prisma/seed-images/` come from Unsplash and are placeholders for the shop's own photos.
