# Casa do Levi — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: Visitor WhatsApp numbers (`reservations.reserverWhatsapp`) and private giver names/notes (`receivedGifts`) are strictly restricted to authenticated, email-verified admins (`isAdmin()`). Public documents (`products`, `categories`, `settings/site`) never contain phone numbers or unauthorized giver names.
2. **Atomic Concurrency Lock**: A reservation in `/reservations/{reservationId}` can only be created atomically alongside updating `/products/{productId}` from `available` (or expired `reserved`) to `reserved` with `activeReservationId == reservationId`.
3. **Secret-Protected Early Cancellation**: A visitor can cancel their own active reservation only by supplying `submittedCancelSecret == existing().cancelSecret` while atomically returning the product to `available`.
4. **Terminal State Protection**: Once a product reaches `status == 'received'` or `'archived'`, non-admin updates are unconditionally denied. Only admins may correct or revert status.
5. **Verified Admin Gate**: Admin privileges require `request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped admin email (`caiolevivlog@gmail.com`) or an existing document at `/admins/$(request.auth.uid)`.
6. **Strict Schema & Bounds**: Every document enforces strict `hasAll` / `hasOnly` key allowlists, explicit types, string size caps, valid document ID regexes, immutable `createdAt`, and server-enforced `request.time` timestamps.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: `{ auth: { uid: "x", token: { email: "caiolevivlog@gmail.com", email_verified: false } } }` attempting `POST /products/p1`.
2. **Public PII Read on Reservations**: Unauthenticated or non-admin user calling `GET /reservations/res1` or `LIST /reservations`.
3. **Double Reservation Race**: Visitor attempting to update `/products/p1` to `status: "reserved"` while `existing().status == "reserved"` and `existing().reservedUntil > request.time`.
4. **Orphaned Reservation Without Product Lock**: Visitor creating `/reservations/res99` without atomically setting `/products/p1.activeReservationId == "res99"`.
5. **Unauthorized Reservation Cancellation (Missing Secret)**: Attacker updating `/reservations/res1` with `{ status: "cancelled", submittedCancelSecret: "wrong-secret" }`.
6. **Shadow Field Injection on Product Create**: Admin creating `/products/p2` with an undeclared ghost field `{ isSuperFeatured: true }`.
7. **Self-Assigned Admin Escalation**: Non-admin authenticated user writing `/admins/{ownUid}` to grant themselves admin rights.
8. **Client-Spoofed Timestamp**: Visitor creating `/reservations/res2` with `createdAt` set 2 days in the past instead of `request.time`.
9. **Resource Poisoning via Oversized ID**: Calling `GET /products/` + 300-char junk string or creating a reservation with `reserverName` of 5,000 characters.
10. **Terminal State Overwrite**: Visitor trying to reserve `/products/p3` where `existing().status == "received"`.
11. **Value Poisoning on Whitelisted Update Field**: Visitor updating `/products/p1` setting `status: "reserved"` and `activeReservationId: 12345` (wrong type).
12. **Archived Product Scraping**: Public visitor issuing `LIST /products` without filtering to `status in ['available', 'reserved', 'received']`.
