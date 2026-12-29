# RUPVELLE — Architecture (Phase 1 plan, living document)

## Repositories & deployments
| Piece | GitHub repo | Vercel project | Target URL |
|---|---|---|---|
| Client storefront | dev-marufbillah/rupvelle-client | rupvelle | https://rupvelle.vercel.app |
| Server API + Admin | dev-marufbillah/rupvelle-server | rupvelle-server | https://rupvelle-server.vercel.app |

## Data flow
Client -> Server API (HTTPS, validated) -> MongoDB (shared by both pieces)
Admin -> Server API -> MongoDB
Media -> Cloudinary (images, video, GLB/GLTF)

## Planned MongoDB collections (Phase 4)
users, products, categories, collections, orders, carts, wishlists,
reviews, coupons, banners, inventory, newsletterSubscribers, settings, auditLogs

## Planned API groups (Phase 4)
auth, users, products, categories, collections, cart, wishlist, orders,
checkout (COD first), reviews, coupons, inventory, banners, admin,
analytics, settings, upload.

Server-side always recomputes price/discount/stock/order totals. Client-sent
prices are never trusted.

## Payments
Phase 1 of commerce: Cash on Delivery only. bKash/Nagad/SSLCommerz hooks
are architecture-ready later; no fake payment success is ever shown.
