# Security Specification & Payload TDD

## 1. Data Invariants
1. **PII Isolation**: User profile documents in `/users/{userId}` can only be read or written by the matching `request.auth.uid` (or bootstrap admin on get); listing `/users` is strictly denied.
2. **Store Membership Master Gate**: Access to `/stores/{storeId}/products` and `/stores/{storeId}/movements` requires active membership in `/stores/{storeId}/members/{request.auth.uid}` (or bootstrap admin).
3. **No Self-Assigned Escalation**: A user cannot assign themselves `admin` on an existing store without either owning the store (`getAfter` on creation), holding bootstrap admin status, or redeeming a valid pending invite whose `role` matches exactly.
4. **Atomic Stock Movements**: A `/stores/{storeId}/movements/{movementId}` document cannot be created unless the corresponding product in `/stores/{storeId}/products/{productId}` exists after the transaction/batch AND its `quantity` equals `movement.newQty`.
5. **Immutable Audit Trail**: Once created, `/stores/{storeId}/movements/{movementId}` documents can never be updated or deleted.
6. **Temporal & Size Bounds**: Every `createdAt` and `updatedAt` must equal `request.time`; all string fields have strict `.size()` upper bounds; all document IDs match `^[a-zA-Z0-9_\-]+$`.

## 2. Dirty Dozen Attack Payloads
1. Unauthenticated read on `/stores/main-store/products` -> `PERMISSION_DENIED`
2. Non-member user listing `/stores/main-store/products` -> `PERMISSION_DENIED`
3. User creating `/users/other_uid` -> `PERMISSION_DENIED`
4. User listing `/users` to scrape emails -> `PERMISSION_DENIED`
5. Staff member attempting to self-promote in `/stores/main-store/members/{uid}` to `role: "admin"` -> `PERMISSION_DENIED`
6. Staff member adding a shadow field `isSuperUser: true` on `Product` -> `PERMISSION_DENIED`
7. Staff member updating `costPrice` or `sellPrice` via product update (reserved for `admin`) -> `PERMISSION_DENIED`
8. Any user creating a `Product` with negative `quantity: -5` -> `PERMISSION_DENIED`
9. Any user forging `createdAt` to a past timestamp -> `PERMISSION_DENIED`
10. Creating a `StockMovement` with `newQty: 999` without atomically updating the `Product` quantity to `999` -> `PERMISSION_DENIED`
11. Attempting to update or delete an existing `StockMovement` audit record -> `PERMISSION_DENIED`
12. Injecting a 2KB oversized string into `productId` or `name` -> `PERMISSION_DENIED`
