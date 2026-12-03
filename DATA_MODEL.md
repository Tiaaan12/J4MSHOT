# Jamshot E-Commerce Data Model

Jamshot uses MongoDB/Mongoose with eleven collections: eight existing ecommerce
collections and three new modules. Mongoose references ObjectIds between
collections. Cart items and order items remain embedded.

## Collections

| Collection | Status | Purpose |
|---|---|---|
| `users` | Implemented | Shared authentication identity and role |
| `customers` | Implemented | Customer contact details and addresses; linked to canonical user |
| `admins` | Implemented | Admin profile role linked to canonical user |
| `categories` | Implemented | Product category lookup |
| `products` | Implemented | Product, inventory, status, and category |
| `carts` | Implemented | One active cart per customer |
| `orders` | Implemented | Checkout purchase and fulfillment state |
| `payments` | Implemented | One payment record per order |
| `reviews` | Implemented | Verified-purchase product reviews |

## Entity relationship diagram

```mermaid
erDiagram
  USER ||--o| CUSTOMER : "has"
  USER ||--o| ADMIN : "has"
  USER ||--o{ PRODUCT : "creates"

  CUSTOMER ||--|| CART : "owns"
  CUSTOMER ||--o{ ORDER : "places"
  CUSTOMER ||--o{ REVIEW : "writes"

  CATEGORY ||--o{ PRODUCT : "classifies"

  CART ||--|{ CART_ITEM : "contains"
  PRODUCT ||--o{ CART_ITEM : "is added as"

  ORDER ||--|{ ORDER_ITEM : "contains"
  ORDER ||--o| PAYMENT : "has (via Payment.orderId)"
  ORDER ||--o{ REVIEW : "supports"
  PRODUCT ||--o{ ORDER_ITEM : "is purchased as"
  PRODUCT ||--o{ REVIEW : "receives"

  USER {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    enum role "user|admin"
    enum accountStatus "active|disabled"
    number sessionVersion
    string passwordResetTokenHash
    datetime passwordResetExpiresAt
  }
  CUSTOMER {
    ObjectId _id PK
    ObjectId userId FK UK
    string name
    string email UK
    string phone
    object[] addresses "phone, address fields, isDefault"
  }
  ADMIN {
    ObjectId _id PK
    ObjectId userId FK UK
    string name
    string email UK
  }
  CATEGORY {
    ObjectId _id PK
    string categoryName UK
  }
  PRODUCT {
    ObjectId _id PK
    string name
    string description
    number price
    enum badge "Bestseller|New|Limited"
    ObjectId categoryId FK
    string image
    string color
    number inventory
    boolean isActive
    ObjectId createdBy FK
  }
  CART {
    ObjectId _id PK
    ObjectId customerId FK UK
  }
  CART_ITEM {
    ObjectId _id
    ObjectId productId FK
    number quantity
  }
  ORDER {
    ObjectId _id PK
    ObjectId customerId FK
    number subtotal
    number shipping
    number total
    enum fulfillmentStatus "pending|processing|shipped|delivered|cancelled"
    object shippingAddress
    datetime createdAt
  }
  ORDER_ITEM {
    ObjectId _id
    ObjectId productId FK
    string productNameSnapshot
    string productImageSnapshot
    number unitPrice
    number quantity
  }
  PAYMENT {
    ObjectId _id PK
    ObjectId orderId FK UK
    enum method "card|paypal|cash_on_delivery"
    enum status "pending|authorized|paid|failed|cancelled|refunded"
    number amount
    string transactionReference
    datetime paidAt
  }
  REVIEW {
    ObjectId _id PK
    ObjectId customerId FK
    ObjectId productId FK
    ObjectId orderId FK
    number rating "1-5"
    string comment
    string[] images
    boolean isVerifiedPurchase
    enum status "approved"
  }
```

Embedded `CART_ITEM`, `ORDER_ITEM`, and address data are not separate MongoDB
collections. MongoDB Compass will show them inside `carts`, `orders`, and
`customers`.

## Implemented relationships

- `User` to `Customer` or `Admin`: one-to-one profile reference.
- `Customer` to `Cart`: unique customerId, one active cart.
- `Customer` to `Order`: customerId reference.
- `Product` to `Category`: categoryId primary reference.
- `Order` to `Payment`: `payments.orderId` is the canonical, unique relationship.
  Legacy `orders.paymentId` values are handled by `npm run migrate -- --apply`
  only after conflict detection and backup.
- `Review` is unique for customer, product, and order.
- `OrderItem` snapshots name, image, and unit price for historical accuracy.
- Saved addresses are embedded in `customers.addresses`; each includes its own
  phone number and one default-address flag. Orders copy the selected saved
  address into `orders.shippingAddress`, including its phone number, so later
  address changes cannot alter historical orders.
- `Order.deliveredAt` records the server timestamp for delivery. Status history
  records the previous status, actor, and reason when an administrator makes a
  restricted correction.

## Cart and checkout behavior

Cart updates do not create an order or change inventory. Checkout recalculates
subtotal, shipping, and total from database records.

Payment and fulfillment status are separate:
- Checkout currently accepts cash on delivery only, and its payment starts
  `pending`. It may be marked paid after fulfillment reaches `delivered`.
- Card and PayPal are not processed by the order API. Integrate a payment
  provider and verify its server-side confirmation before enabling online
  checkout. Admin payment-status updates cannot mark a payment as paid without
  a verified payment confirmation.
- Fulfillment status is `pending`, `processing`, `shipped`, `delivered`,
  or `cancelled`.
- Delivered and cancelled orders are read-only for ordinary status and payment
  updates. A reasoned admin correction can restore a non-terminal status; a
  cancelled order with a recorded refund cannot be reactivated.
- Customers can cancel only their own `pending` or `processing` orders. The
  order status, status-history entry, payment update, and inventory restoration
  are committed together, so a repeated or racing cancellation cannot restore
  stock twice. Pending and authorized payments become `cancelled`; paid payments
  are left unchanged.
- Refunds require a separate verified process; paid transactions are never
  automatically marked cancelled or refunded.
- Dashboard revenue counts paid, non-cancelled payment records with a payment
  timestamp, transaction reference, and amount matching the order total.
  Fully refunded payments are excluded; partial refunds are not represented by
  the current payment schema.

## Review behavior

Reviews require a customer profile and a matching purchased product in the
submitted order. A unique index prevents duplicate customer/product/order
reviews. Reviews become available only when the order is delivered and the
payment is paid; COD reviews unlock after the customer pays COD. Reviews are
automatically approved and appear immediately on the product page. Customer
edits remain approved and continue to contribute to product rating averages.

## Security and integrity

- Passwords use bcrypt for new accounts and bcrypt/scrypt compatibility for
  existing accounts.
- JWT session cookies expire after eight hours.
- Authentication uses HTTP-only session cookies; cookie SameSite can be configured
  for same-site or HTTPS cross-site deployments.
- Mutating API requests require a matching CSRF cookie/header and the configured
  exact frontend origin.
- Admin endpoints require both authentication and role authorization.
- Customer order endpoints resolve ownership from the token.
- Disabled accounts are rejected on every authenticated request, including
  requests with previously issued tokens.
- Password reset tokens are SHA-256 hashed in MongoDB, expire after 20 minutes,
  and are atomically consumed once. Resetting a password increments the user's
  session version so existing JWTs are rejected.
- Public signup cannot assign admin roles.
- Helmet, CORS restrictions, request payload limits, and login rate limiting
  are enabled.
- Mongoose validation and ObjectId checks protect IDs and quantities.
- Checkout uses MongoDB transactions and $gte inventory guards.
- The checkout UI does not collect card data or PayPal credentials.
- Review image fields are URL-only in this implementation; real file uploads
  require a file-storage service and MIME/size validation in a later phase.

## Existing limitations

- Card/PayPal remains a stub; no real provider SDK, webhook, or signed response
  verification is implemented.
- Existing customer addresses and order snapshots remain readable when their
  address phone field is absent; new saved addresses and orders require it.
- Product variant records are not currently implemented.
- No destructive Atlas migration is executed by this documentation.
