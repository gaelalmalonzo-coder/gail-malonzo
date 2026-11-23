# Security Specification — Pepper Spot POS

## 1. Data Invariants
1. Every subcollection under `/stores/{storeId}` enforces the Master Gate: the caller must be an active, verified member in `/stores/{storeId}/members/{request.auth.uid}` (or the bootstrapped store owner `gaelalmalonzo@gmail.com` with `email_verified == true`).
2. `Store.ownerId` and `Order.cashierUid` must match `request.auth.uid` on creation and remain immutable on updates.
3. `createdAt` and `updatedAt` timestamps must strictly equal `request.time` (server timestamps).
4. Once an order transitions to a terminal status (`completed` or `cancelled`), non-admin cashiers cannot alter its financial fields or reopen it.
5. Member email PII is isolated in `/stores/{storeId}/members/{memberUid}/private/contact` and readable only by that member or the store admin.
6. All `allow list` rules evaluate `resource.data` directly without `get()` or `exists()` lookups.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Write**: Creating an order with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: User claims admin email with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Order**: Cashier A submits `cashierUid: "other_uid"` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field**: Order payload includes `isApprovedByManager: true` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Document ID contains spaces or 1.5KB string -> `PERMISSION_DENIED` by `isValidId()`.
6. **Self-Assigned Admin Role**: Cashier writes `role: "admin"` to `/stores/{storeId}/members/{uid}` -> `PERMISSION_DENIED`.
7. **Orphaned Order**: Order written to a non-existent `storeId` -> `PERMISSION_DENIED`.
8. **PII Leak Read**: Cashier tries to `get` another member's `/private/contact` doc -> `PERMISSION_DENIED`.
9. **Terminal State Tampering**: Cashier modifies `total` on an already `completed` order -> `PERMISSION_DENIED`.
10. **Negative / Overflow Price**: Order submitted with `deliveryFee: -100` or `items: []` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Client submits a backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
12. **Blanket List Scraping**: Unrelated signed-in user attempts `list` on `/stores/{storeId}/orders` -> `PERMISSION_DENIED`.
