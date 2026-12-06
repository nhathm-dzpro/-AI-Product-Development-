---
name: qr-guest-ordering
description: "QR Code Table Self-Ordering — secure public menu browsing, HMAC tableToken verification, guest cart submission, and real-time staff order receipt. Usage: /qr-guest-ordering <action-or-endpoint>"
argument-hint: <action-or-endpoint>
---

# /qr-guest-ordering

Architect, implement, and audit frictionless QR Code Table Self-Ordering for `$ARGUMENTS`.

## Usage

```bash
/qr-guest-ordering <action-or-endpoint>
```

`$ARGUMENTS` is the specific feature, route, or security check (e.g., `generate-tokens`, `public-menu-api`, `guest-order-submission`, `security-audit`). If empty, audit the current QR ordering pipeline.

## Phase 1 — Security & Token Protocol (Zero-Trust Diners)

Table guests are completely unauthenticated diners who must not be allowed to tamper with table numbers, view sensitive store financials, or spam fake orders.

1. **`tableToken` Generation & Verification:**
   - Every physical table displays a QR code pointing to: `https://app.alnrestaurant.com/table?token=<tableToken>`.
   - The `tableToken` is a signed JWT or HMAC-SHA256 token embedding:
     ```typescript
     interface TableTokenPayload {
       tableNumber: string;
       restaurantId?: string;
       issuedAt: number;
       expiresAt: number; // e.g. 12-24 hour rolling window
     }
     ```
   - Secret key must use `QR_TOKEN_SECRET` or `JWT_SECRET`.
   - Never trust an unverified `tableNumber` sent in the request body; always decode and verify the `tableToken`.

2. **Public Menu Exposure Isolation:**
   - `GET /api/public/menu?token=<tableToken>`:
     - Must return ONLY dishes where `status = AVAILABLE` and `isAvailable = true`.
     - **Strict Blacklist:** Strip `cost`, `margin`, `recipes`, `ingredients`, and supplier references from the response. Diners only receive `{ id, name, description, sellingPrice, imageUrl, categoryId }`.

3. **Anti-Abuse & Rate Limiting:**
   - Apply rate limiting on `POST /api/public/orders` (e.g. max 5 submissions per 10 minutes per IP/table).
   - Require a non-empty items array with maximum line items (e.g. <= 20 dishes per single order).

## Phase 2 — Implementation & Staff Handshake Checklist

Every implementation must fulfill all of these milestones:

- [ ] `backend/src/utils/table-token.ts`: Functions `generateTableToken(tableNumber)` and `verifyTableToken(token)`.
- [ ] `backend/src/validators/public-order.validator.ts`: Zod schema validating items, quantities, and customer notes.
- [ ] `backend/src/controllers/public.controller.ts`: `getPublicMenu` and `submitPublicOrder`.
- [ ] `backend/src/routes/public.routes.ts`: Mounted at `/api/public` without `authMiddleware`.
- [ ] Table Guest Order Creation: Created with `status: PENDING`, `origin: QR_TABLE`, `tableNumber` from token, and `createdById: null`.
- [ ] Staff Alert: Floor/kitchen staff app receives live notification/query invalidation for new pending table tickets.
- [ ] Staff Confirmation Flow: Staff reviews ticket, clicks "Xác nhận đơn" (`CONFIRMED`), prepares, and marks `COMPLETED`.

## Phase 3 — Verification & Security Gates (Hard Refusal)

**Refuse to ship QR self-ordering if any of the following gates fail:**
1. **No Token Bypass:** The endpoint `POST /api/public/orders` rejects any request lacking a valid, unexpired `tableToken`.
2. **Zero Internal Cost Leak:** Response payload of `GET /api/public/menu` contains zero references to raw costs or ingredient lists.
3. **Staff Completion Handshake:** Table guests CANNOT mark their own order `COMPLETED`. Only authenticated `STAFF` or `MANAGER` can complete an order and trigger recipe stock deductions.

## Repo Assets (verified paths)

- PRD Specification: `docs/PRODUCT_REQUIREMENTS.md` (§3, §8.2)
- Architecture Guide: `docs/FLOWS.md` (§2)
- Order Database Schema: `backend/prisma/schema.prisma` (`model Order`, `model OrderItem`)
- Public Routes: `backend/src/routes/public.routes.ts`

## Related

- `/prisma-inventory-tx` — atomic recipe deduction triggered when staff marks QR orders completed
- `/rbac-security-guard` — protect staff & manager endpoints from public access
