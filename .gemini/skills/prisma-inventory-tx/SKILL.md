---
name: prisma-inventory-tx
description: "Atomic Recipe-Based Stock Deduction — execute robust PostgreSQL Prisma transactions to decrement ingredient quantities upon order completion and log immutable audit records. Usage: /prisma-inventory-tx <order-or-task>"
argument-hint: <order-or-task>
---

# /prisma-inventory-tx

Design, execute, and verify atomic recipe-based stock deductions using Prisma interactive transactions for `$ARGUMENTS`.

## Usage

```bash
/prisma-inventory-tx <order-or-task>
```

`$ARGUMENTS` is the order ID, completion handler, or transaction audit task. If empty, inspect and audit the current order completion transaction implementation.

## Phase 1 — Transaction Integrity Protocol

The primary North Star metric of ALNrestaurant is reducing inventory discrepancy from 10% to < 2%. Stock deduction must be 100% atomic, idempotent, and auditable.

1. **Atomic Interactive Transaction (`prisma.$transaction`):**
   - Never update `Order.status = COMPLETED` without simultaneously decrementing raw ingredients in the same database transaction.
   - If an ingredient lookup fails or database connection drops midway, the entire transaction rolls back cleanly.

2. **Deduction Calculation Formula (Bill of Materials):**
   - For every dish line item in the order:
     $$\text{Deduction Quantity} = \text{Recipe.quantity} \times \text{OrderItem.quantity}$$
   - Respect measurement units (e.g., grams, kg, ml, unit) specified on the `Recipe` record.

3. **Immutable Audit Ledger (`InventoryTransaction`):**
   - Every single deduction MUST generate a corresponding `InventoryTransaction` record:
     - `ingredientId`: target ingredient ID
     - `type`: `EXPORT`
     - `quantity`: deduction quantity (always positive number)
     - `referenceId`: `order.id`
     - `notes`: `Order #${order.orderNumber} completed`
     - `createdById`: ID of the authenticated staff/manager who marked the order complete

4. **Idempotency Guard:**
   - Check that `order.status !== 'COMPLETED'` before executing.
   - If an order is already completed, throw a `400 Bad Request` ("Order already completed") to prevent double-deduction.

## Phase 2 — Implementation Checklist

Every order completion flow must contain all of these steps:

- [ ] Fetch Order with `orderItems` and nested `product.recipes` and `recipe.ingredient`.
- [ ] Group and aggregate ingredient deductions across duplicate items (e.g. multiple Pho bowls using the same beef batch).
- [ ] Execute `prisma.$transaction(async (tx) => { ... })`:
  - [ ] Execute `tx.ingredient.update({ where: { id }, data: { stockQuantity: { decrement: totalQty } } })`.
  - [ ] Execute `tx.inventoryTransaction.createMany({ data: exportRecords })`.
  - [ ] Execute `tx.order.update({ where: { id: orderId }, data: { status: 'COMPLETED', updatedAt: new Date() } })`.
- [ ] Evaluate low-stock threshold: If `stockQuantity <= minimumStock`, trigger low-stock alert event.
- [ ] Invalidate mobile cache tags for `orders`, `inventory`, and `dashboard`.

## Phase 3 — Verification & Safety Gates (Hard Refusal)

**Refuse to sign off on inventory transactions if any of the following gates fail:**
1. **No Standalone Deductions:** Deductions executed outside `prisma.$transaction` are strictly prohibited.
2. **Double-Deduction Prevention:** Calling complete on an already completed order MUST be blocked idempotently.
3. **No Unrecorded Discrepancies:** Every single gram of ingredient decremented must have an associated `InventoryTransaction` row with type `EXPORT` pointing to the order ID.

## Repo Assets (verified paths)

- Database Schema: `backend/prisma/schema.prisma` (`model Recipe`, `model Ingredient`, `model InventoryTransaction`)
- Workflow Specification: `docs/FLOWS.md` (§2 Sequence Diagram)
- Order Service Implementation: `backend/src/services/order.service.ts`

## Related

- `/qr-guest-ordering` — triggers this deduction when staff completes incoming QR table orders
- `/rbac-security-guard` — ensure only authorized staff/managers can trigger completions
