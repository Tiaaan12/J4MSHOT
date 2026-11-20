# Jamshot database consistency report

## Scope and evidence

This audit inspected the Mongoose models, the route handlers in `backend/src/app.ts`,
authentication, database configuration, seed logic, frontend API client, Vite
configuration, and the existing migration backup. The configured database was
also queried in read-only mode with `npm run migrate`; the Atlas TLS handshake
failed before MongoDB returned records or indexes. Therefore, live orphan and
index counts remain unverified.

## Confirmed findings

- `payments.orderId` is the canonical relationship in the checkout path and has
  a unique schema index. The old backup contains an `orders.paymentId`, proving
  legacy records need migration.
- Fulfillment and payment state were previously conflated because `paid` was an
  order status and cancellation always set payment status to `refunded`.
- The frontend expected `orders.paymentId` even though the backend looked up
  payments by `orderId`.
- Checkout uses atomic `$gte` inventory updates and an atomic promotion usage
  guard. Order item name, image, price, and quantity snapshots are stored.
- Customer and admin endpoints resolve ownership through the authenticated
  user; admin routes require both authentication and the admin role.
- The backend initially reported a TLS handshake failure, but direct diagnostics
  narrowed the cause to local DNS: the configured Windows resolver cannot
  resolve the Atlas SRV hostname, while `8.8.8.8` resolves it and all three
  Atlas shard hosts accept TCP on port 27017. When this occurs,
  `server.ts` never begins listening, so browser requests fail as `Failed to
  fetch`. The frontend otherwise defaults to `http://localhost:5000`, matching
  the documented backend port, and CORS defaults to `http://localhost:5173`.

## Changes made

- Added `Order.fulfillmentStatus` with values `pending`, `processing`, `shipped`,
  `delivered`, and `cancelled`; removed `paid` from fulfillment transitions.
- API responses now expose the canonical payment as `payment`, and frontend
  order types consume that value.
- Added an admin payment-status endpoint. Unpaid payments cannot be refunded;
  COD remains pending until explicitly collected.
- Added named indexes for common relationship/status queries and a migration
  that checks for duplicate or conflicting payments before creating the unique
  `payments.orderId` index.
- Added `npm run migrate` (dry-run) and `npm run migrate -- --apply`. Apply mode
  backs up legacy orders, migrates `orders.paymentId`, maps legacy `paid`
  fulfillment to `pending`, and never drops collections or indexes.
- Seed no longer deletes alias accounts or migrates payments. Duplicate demo
  customer profiles are backed up, purchase references are reassigned to the
  canonical profile, and only then are duplicate profiles removed.

## Potential or unverified issues

- Atlas records, duplicate indexes, orphan counts, and seeded credentials could
  not be verified because the TLS connection failed. Resolve Atlas connectivity
  and rerun `npm run migrate` before applying changes.
- The local `.env` contains database and signing secrets. They are not repeated
  here; rotate the Atlas password and JWT secret if this file was shared or
  committed.
- Card and PayPal remain demo payment flows; there is no provider webhook or
  signature verification.

## Safe rollout and rollback

1. Make a separate Atlas backup/snapshot.
2. Fix local DNS resolution (or set `MONGODB_DNS_SERVERS=8.8.8.8,1.1.1.1`
   in `.env`) and run `npm run migrate`
   without `--apply`.
3. Resolve every reported conflict. Do not apply while duplicate payments or
   conflicting legacy references are reported.
4. Run `npm run migrate -- --apply`, then deploy the backend and frontend
   together.
5. To roll back, restore the generated
   `backups/jamshot-migration-legacy-orders-*.json` into a staging database,
   verify references, and use an explicit reviewed reverse migration. Do not
   delete production collections or run `syncIndexes()` as a rollback.
