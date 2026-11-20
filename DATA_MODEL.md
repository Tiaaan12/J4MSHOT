# Jamshot E-Commerce Data Model

Jamshot uses MongoDB/Mongoose with eleven collections: eight existing ecommerce
collections and three new modules. Mongoose references ObjectIds between
collections. Cart items and order items remain embedded.

## Collections

| Collection | Status | Purpose |
|---|---|---|
| `users` | Implemented | Shared authentication identity and role |
| `customers` | Implemented | Customer profile and embedded addresses |
| `admins` | Implemented | Admin profile linked to a user |
| `categories` | Implemented | Product category lookup |
| `products` | Implemented | Product, inventory, status, and category |
| `carts` | Implemented | One active cart per customer |
| `orders` | Implemented | Checkout purchase and fulfillment state |
| `payments` | Implemented | One payment record per order |
| `notifications` | Implemented | Per-user order and business notifications |
| `promotions` | Implemented | Server-validated coupon/promotion records |
| `reviews` | Implemented | Verified-purchase product reviews |

## Entity relationship diagram

```mermaid
erDiagram
  USER ||--o| CUSTOMER : "has"
  USER ||--o| ADMIN : "has"
  USER ||--o{ NOTIFICATION : "receives"
  USER ||--o{ PRODUCT : "creates"
  USER ||--o{ PROMOTION : "creates"

  CUSTOMER ||--|| CART : "owns"
  CUSTOMER ||--o{ ORDER : "places"
  CUSTOMER ||--o{ REVIEW : "writes"

  CATEGORY ||--o{ PRODUCT : "classifies"
  CATEGORY }o--o{ PROMOTION : "may apply to"
  PRODUCT }o--o{ PROMOTION : "may apply to"

  CART ||--|{ CART_ITEM : "contains"
  PRODUCT ||--o{ CART_ITEM : "is added as"

  ORDER ||--|{ ORDER_ITEM : "contains"
  ORDER ||--o| PAYMENT : "has (via Payment.orderId)"
  ORDER ||--o{ NOTIFICATION : "can trigger"
  ORDER ||--o{ REVIEW : "supports"
  PRODUCT ||--o{ ORDER_ITEM : "is purchased as"
  PRODUCT ||--o{ REVIEW : "receives"
  PROMOTION o|--o{ ORDER : "snapshots in"

  USER {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    enum role "user|admin"
    enum accountStatus "active|disabled"
  }
  CUSTOMER {
    ObjectId _id PK
    ObjectId userId FK UK
    string name
    string email UK
    string phone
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
    object discount "historical snapshot"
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
    enum status "pending|authorized|paid|failed|refunded"
    number amount
    string transactionReference
    datetime paidAt
  }
  NOTIFICATION {
    ObjectId _id PK
    ObjectId userId FK
    string title
    string message
    enum type "order|payment|shipping|delivery|cancellation|admin|promotion|review"
    ObjectId relatedOrderId FK
    boolean isRead
    datetime createdAt
  }
  PROMOTION {
    ObjectId _id PK
    string name
    string description
    string code UK
    enum discountType "percentage|fixed"
    number discountValue
    number minimumPurchase
    number maximumDiscount
    ObjectId[] applicableProducts FK
    ObjectId[] applicableCategories FK
    datetime startDate
    datetime endDate
    number usageLimit
    number usageCount
    boolean isActive
    ObjectId createdBy FK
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
    enum status "pending|approved|rejected"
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
- `Notification.userId` restricts notifications to one account.
- `Promotion` supports optional product/category applicability arrays.
- `Review` is unique for customer, product, and order.
- `OrderItem` snapshots name, image, and unit price for historical accuracy.

## Cart and checkout behavior

Cart updates do not create an order or change inventory. Checkout recalculates
subtotal, shipping, promotion discount, and total from database records.

Payment and fulfillment status are separate:
- Card/PayPal checkout starts `pending` until provider integration or admin
  confirmation; cash on delivery also starts `pending`.
- Fulfillment status is `pending`, `paid`, `processing`, `shipped`, `delivered`,
  or `cancelled`.
- Cancellation restores inventory. Only authorized or paid payments become
  refunded; pending COD payments remain pending until collected.

## Promotion behavior

Promotions are server-validated. The checkout path checks dates, usage limit,
minimum purchase, applicability, and concurrent usage through an atomic usage
increment. The calculated discount snapshot is stored in `orders.discount`.
Frontend values are display-only and are never trusted.

## Review behavior

Reviews require a customer profile and a matching purchased product in the
submitted order. A unique index prevents duplicate customer/product/order
reviews. Customer edits return a review to pending moderation. Administrators
approve, reject, or return reviews to pending. Only approved reviews contribute
to product rating averages.

## Notification behavior

Notifications are owned by `userId`. List and read endpoints enforce ownership
through the authenticated token. Checkout and fulfillment status changes create
notification records for the customer and relevant admin events.

## Security and integrity

- Passwords use bcrypt for new accounts and bcrypt/scrypt compatibility for
  existing accounts.
- JWT bearer tokens expire after eight hours.
- Admin endpoints require both authentication and role authorization.
- Customer order and notification endpoints resolve ownership from the token.
- Public signup cannot assign admin roles.
- Helmet, CORS restrictions, request payload limits, and login rate limiting
  are enabled.
- Mongoose validation and ObjectId checks protect IDs and quantities.
- Checkout uses MongoDB transactions and $gte inventory guards.
- Promotion usage uses an atomic $lt usage guard.
- Raw card data and sensitive payment credentials are not stored.
- Review image fields are URL-only in this implementation; real file uploads
  require a file-storage service and MIME/size validation in a later phase.

## Existing limitations

- Card/PayPal remains a stub; no real provider SDK, webhook, or signed response
  verification is implemented.
- Address CRUD UI is incomplete.
- Promotion admin editing is limited to activation/deactivation in the current
  frontend.
- Product variant records are not currently implemented.
- No destructive Atlas migration is executed by this documentation.
