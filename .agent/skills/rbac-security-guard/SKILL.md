---
name: rbac-security-guard
description: "Role-Based Access Control & Route Guarding — enforce strict JWT verification, requireRole middleware, and mobile screen protection for ADMIN, MANAGER, and STAFF. Usage: /rbac-security-guard <route-or-role>"
argument-hint: <route-or-role>
---

# /rbac-security-guard

Audit, implement, and enforce Role-Based Access Control across backend endpoints and mobile screens for `$ARGUMENTS`.

## Usage

```bash
/rbac-security-guard <route-or-role>
```

`$ARGUMENTS` is the specific route, controller, role (`ADMIN`, `MANAGER`, `STAFF`), or audit target. If empty, perform a full RBAC security audit across the entire codebase.

## Phase 1 — Access Control Matrix & Rules

Three distinct internal roles exist in ALNrestaurant. Under no circumstances should floor staff access financial margins or destructive configuration settings.

| Resource / Action | ADMIN | MANAGER | STAFF | TABLE_GUEST |
| :--- | :---: | :---: | :---: | :---: |
| **View Analytics & Profit Margin** | ✅ Full | ✅ Full | ❌ Forbidden | ❌ Forbidden |
| **Manage Expenses & Financials** | ✅ Full | ✅ Full | ❌ Forbidden | ❌ Forbidden |
| **Manage Users & Staff Roles** | ✅ Full | ❌ Forbidden | ❌ Forbidden | ❌ Forbidden |
| **Create & Update Menu Prices/Recipes**| ✅ Full | ✅ Full | ❌ Forbidden | ❌ Forbidden |
| **Stock Intake (IMPORT) & Adjustments** | ✅ Full | ✅ Full | ❌ Read Only | ❌ Forbidden |
| **Create & Complete Orders** | ✅ Full | ✅ Full | ✅ Full | ❌ View/Submit Cart Only |
| **View Public Menu & Submit Self-Order**| ✅ Full | ✅ Full | ✅ Full | ✅ Allowed (via `tableToken`) |

## Phase 2 — Implementation Checklist

Every RBAC implementation must enforce the following controls:

### Backend Enforcement (`backend/src/`)
- [ ] `backend/src/middlewares/auth.middleware.ts`: Implement `requireRole(allowedRoles: Role[])`:
  ```typescript
  export function requireRole(allowedRoles: Role[]) {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.user || !allowedRoles.includes(req.user.role as Role)) {
        return res.status(403).json({ success: false, message: 'Forbidden: Insufficient permissions' });
      }
      next();
    };
  }
  ```
- [ ] Protect `/api/analytics`: `authMiddleware, requireRole(['ADMIN', 'MANAGER'])`.
- [ ] Protect `/api/expenses`: `authMiddleware, requireRole(['ADMIN', 'MANAGER'])`.
- [ ] Protect `/api/users`: `authMiddleware, requireRole(['ADMIN'])`.
- [ ] Protect `/api/ai`: `authMiddleware, requireRole(['ADMIN', 'MANAGER'])`.
- [ ] Protect destructive operations in `/api/products` (POST, PUT, DELETE): `authMiddleware, requireRole(['ADMIN', 'MANAGER'])`.

### Mobile Screen & UI Enforcement (`mobile/app/`)
- [ ] `mobile/app/(tabs)/_layout.tsx`: Hide the `Analytics` tab for `STAFF` users (`href: null` or conditional screen rendering).
- [ ] `mobile/app/(tabs)/index.tsx`: Mask/hide Net Profit and Expense summary cards if `user.role === 'STAFF'`.
- [ ] `mobile/app/(tabs)/menu.tsx`: Hide "Add Product" button for `STAFF`.
- [ ] `mobile/app/(tabs)/inventory.tsx`: Hide "Nhập kho" and "Kiểm kê" action buttons for `STAFF`.
- [ ] `mobile/app/ai-copilot.tsx`: Restrict entry to `ADMIN` and `MANAGER` roles.

## Phase 3 — Verification & Penetration Gates (Hard Refusal)

**Refuse to sign off on security if any of the following vulnerability checks fail:**
1. **No Staff Leak:** Calling `GET /api/analytics` with a `STAFF` JWT returns `403 Forbidden`, never financial data.
2. **No Impersonation:** Calling `POST /api/auth/register` rejects any attempt to pass `role: ADMIN` in the public payload. All self-registrations default to `STAFF`.
3. **No Unauthenticated Skeleton Routes:** Every internal API module route is explicitly protected with `authMiddleware`.

## Repo Assets (verified paths)

- Database Schema: `backend/prisma/schema.prisma` (`enum Role`)
- Auth Middlewares: `backend/src/middlewares/auth.middleware.ts`
- Mobile Navigation Layout: `mobile/app/(tabs)/_layout.tsx`
- PRD Access Specification: `docs/PRODUCT_REQUIREMENTS.md` (§3, §8.1)

## Related

- `/qr-guest-ordering` — unauthenticated guest boundary via `tableToken`
- `/prisma-inventory-tx` — ensure completion actions require authenticated staff credentials
