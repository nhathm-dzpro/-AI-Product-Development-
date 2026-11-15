# ALNrestaurant — Product Requirements Document (PRD)

**Document Version:** 2.1.0  
**Status:** Approved for Implementation  
**Last Updated:** 2026-11-15  
**Target Platform:** Mobile-First (iOS, Android via Expo SDK 58) + Table Guest Responsive Web + Desktop Web Preview  
**Target Segment:** Independent F&B restaurants and cafes (1–3 locations, 10–50 tables) in Vietnam  

---

## 1. Executive Summary & Vision

**ALNrestaurant** is a mobile-first restaurant operations and profit optimization platform designed specifically for independent food and beverage (F&B) businesses. Unlike legacy, desktop-bound POS systems or fragmented spreadsheet trackers, ALNrestaurant unifies:
1. **Frictionless QR Table Self-Ordering** for diners without requiring app installations or account registration.
2. **Floor & Kitchen Staff Execution** on handheld mobile devices receiving live table orders, confirming service, and executing atomic recipe-based stock deductions.
3. **Automated Inventory & COGS Tracking** driven by live bill-of-materials (BOM) recipes.
4. **Governed AI Restaurant Copilot** for real-time manager financial and operational insight.

---

## 2. Problem Statement & Operational Evidence

### 2.1 The Core Problem
Independent restaurant owners and store managers operate in a state of operational opacity, margin blindness, and peak-hour service friction. Disconnected point-of-sale data, paper kitchen tickets, manual stocktaking, and waiter-bound order taking create severe information lag, resulting in food waste, unrecorded cost-of-goods-sold (COGS) inflation, and customer wait bottlenecks.

### 2.2 Operational Evidence (Vietnam F&B SME Segment)
1. **Manual Reconciliation Overhead:** Store managers spend **5 to 8 hours per week** manually transcribing handwritten kitchen chits, paper supplier invoices, and POS receipts into Excel spreadsheets to reconcile shift revenue and daily cash balances.
2. **Inventory & COGS Leakage:** Due to disconnected stock tracking, restaurants suffer a **5% to 10% monthly inventory variance** (spoilage, over-portioning, theft, or untracked shrinkage) and discover supplier price surges weeks after margins have already degraded.
3. **Peak-Hour Bottlenecks & Service Failures:** The absence of real-time ingredient tracking and waiter-only order taking leads to stockout surprises and long ordering queues during lunch (11:30 AM – 1:30 PM) and dinner rushes (6:30 PM – 8:30 PM). Diners wait 10–15 minutes just to catch a waiter's attention, only to be told their chosen dish is 86'd (out of stock).

---

## 3. Target Users & Persona Hierarchy

| Persona | Primary Platform | Responsibilities | Core Pain Point Solved |
| :--- | :--- | :--- | :--- |
| **Owner / General Director (`ADMIN`)** | Mobile App & Web Desktop | Strategic oversight, menu pricing, capital allocation, P&L monitoring | Eliminates end-of-month financial surprises by providing real-time net profit and daily revenue tracking. |
| **Store / Shift Manager (`MANAGER`)** | Mobile App | Shift reconciliation, ingredient stock audit, purchase orders, supplier management | Eliminates 5–8 hours/week of manual spreadsheet entry and alerts immediately on low stock. |
| **Floor, Kitchen & Cashier Staff (`STAFF`)** | Mobile App | Fast table ordering, receiving live QR table orders, confirming tickets, serving dishes, and triggering stock deduction on order completion | Eliminates order entry lag (<15s), receives instant notifications of diner self-orders, and avoids serving depleted items. |
| **Table Guest (`TABLE_GUEST`)** *(Unauthenticated via `tableToken`)* | Responsive Web Browser (Mobile Safari, Chrome) | Scanning table QR code, viewing live menu availability, customizing dishes (notes), placing self-orders | Eliminates waiting for busy servers during peak hours; enables instant order placement directly from their smartphone without installing an app or registering an account. |

*Note on Diner Identity & Security:* Table guests **never** download an app or create a permanent account. Each physical dining table displays a unique QR code embedding a cryptographically signed, expiring `tableToken` (`{ tableNumber, restaurantId, exp, hash }`) that secures all guest actions.

---

## 4. Success Metrics & Measurement Framework

### 4.1 Primary North Star Metric
* **Monthly Inventory Variance Rate:** Reduce the discrepancy between physical stock counts and system-recorded inventory from **5–10% down to < 2%** within 60 days of store onboarding.
  * *Measurement Source:* Measured directly within the database by auditing physical reconciliation records (`InventoryTransaction` with type `ADJUSTMENT`) against recipe-based deductions triggered by completed orders (`Order` where `status = COMPLETED` joined with `OrderItem` and `Recipe`).

### 4.2 Secondary & Guardrail Metrics
1. **Order Capture Speed & Peak Table Turn:** Diners scan and submit orders in **under 45 seconds**; staff order creation takes **< 15 seconds**; table turnover during peak rushes increases by **15–20%**.
2. **Manager Reconciliation Time:** Reduced from **5–8 hours/week to < 1 hour/week** per store manager, measured by time-to-close shifts via automated End-of-Day summary reports.
3. **Peak-Hour Stockout Cancellations:** Reduced by **> 75%**, measured by tracking `Order` records with `status = CANCELLED` attributed to out-of-stock reasons.
4. **QR Ordering Adoption:** At least **40% of dine-in orders** initiated directly by guests via Table QR within 30 days of launch.
5. **System Reliability & Availability:** API uptime ≥ 99.9%; public menu load time (p95) < 300ms on cellular data.

---

## 5. Alternatives Considered & Baseline Comparison

| Approach | How It Operates | Why It Fails for Independent F&B |
| :--- | :--- | :--- |
| **Manual Paper & Excel (Status Quo)** | Paper chits for waiters; nightly Excel tally by manager | High error rate; 5–10% leakage; zero real-time visibility during rushes; 8 hrs/week lost time. |
| **Traditional Desktop POS (e.g., KiotViet, iPOS basic tier)** | Bulky desktop terminal at cashier counter | Waitstaff must wait in line at cashier terminal to punch orders; inventory modules are disconnected from recipe BOM (Bill of Materials) or cost prohibitive to configure. |
| **Dedicated Guest App (App Store Download)** | Forces diners to download an app and register with SMS OTP | Extreme drop-off (>80% bounce rate); customers refuse to install an app just to eat at a local cafe or restaurant. |
| **ALNrestaurant (This Solution)** | **Mobile-first staff app + zero-install QR Table Web Ordering with live recipe-inventory sync** | **Diners scan and order in seconds without an app; staff receives and confirms tickets; system automatically decrements stock upon completion.** |

---

## 6. Goals & Explicit Non-Goals

### 6.1 Goals (In-Scope v1)
* **QR Code Table Self-Ordering:** Responsive, web-based digital menu accessible via table QR scan with cryptographically signed `tableToken`.
* **Mobile-First Staff & Kitchen Hub:** Handheld Android/iOS app (Expo SDK 58) for staff to create POS orders, receive incoming QR table tickets, and manage order lifecycles.
* **Role-Based Access Control (RBAC):** Strict boundaries enforcing `ADMIN` (owner), `MANAGER` (store manager), `STAFF` (floor/kitchen/cashier), and `TABLE_GUEST` (unauthenticated with session token).
* **Menu & Bill of Materials (Recipe BOM):** Explicit links between saleable menu items and raw ingredient quantities with unit specifications.
* **Atomic Recipe Inventory Deduction:** Real-time stock decrement upon order completion inside PostgreSQL interactive transactions (`prisma.$transaction`) with immutable `InventoryTransaction` audit logging.
* **Financial Dashboard & Analytics:** Real-time aggregation of Gross Revenue, COGS, Operating Expenses, and Net Profit.
* **Governed AI Restaurant Copilot:** Controlled backend tools (`inventory`, `product`, `profit`, `sales`) querying live database metrics without hallucinations or raw credential exposure.

### 6.2 Explicit Non-Goals (Out of Scope for v1)
* **Direct Consumer App Accounts:** No consumer logins, diner passwords, or diner profiles. Guests exist purely as ephemeral table sessions.
* **Multi-Brand Franchise ERP:** No multi-tenant enterprise holding company hierarchies in v1.
* **Tax/Government Accounting Filing:** No direct automated e-invoicing transmission to tax authorities (MISA/VNPT integration deferred to v2).
* **Autonomous AI Actions:** The AI Copilot is strictly advisory/read-only; it will **never** automatically execute purchase orders or alter dish prices without human manager approval.

---

## 7. System Architecture & Technical Specifications

### 7.1 Architecture Diagram

```text
┌──────────────────────────────────────┐     ┌──────────────────────────────────────┐
│       Table Guest (Web Browser)      │     │      Staff / Manager / Admin         │
│ Mobile Safari / Chrome (No Install)  │     │ Expo Mobile App (iOS / Android / Web)│
│ QR Scan ➔ /table/[tableToken]        │     │ Expo Router SDK 58 • React Native    │
└──────────────────┬───────────────────┘     └──────────────────┬───────────────────┘
                   │                                            │
                   │ HTTPS GET /api/public/menu                 │ HTTPS Bearer JWT
                   │ HTTPS POST /api/public/orders              │ Protected APIs (RBAC)
                   │                                            │
                   └─────────────────────┬──────────────────────┘
                                         ▼
┌───────────────────────────────────────────────────────────────────────────────────┐
│                                 Express API Backend                               │
│  Node.js 22 • Express 4.21 • TypeScript 5.6 • Zod Validation Middleware           │
│                                                                                   │
│  ├── /api/public/*   (Table Token Guard: HMAC/JWT verification, Rate Limiting)    │
│  ├── /api/auth/*     (JWT Auth: Login, Register, Role Extraction)                 │
│  ├── /api/orders/*   (Order Lifecycle & Atomic Recipe BOM Deduction)              │
│  ├── /api/inventory* (Stock Inward, Adjustments, COGS Engine)                     │
│  └── /api/ai/*       (Controlled Tool Boundaries for Gemini Copilot)              │
└────────────────────────────────────────┬──────────────────────────────────────────┘
                                         ▼
┌───────────────────────────────────────────────────────────────────────────────────┐
│                                  Database Tier                                    │
│  Prisma ORM 5.22 • PostgreSQL (Supabase Cloud / Local Docker)                     │
│  Interactive Transactions (prisma.$transaction) for Zero-Loss Stock Deductions    │
└───────────────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Database Domain Model (Prisma Schema Integration)
The database enforces **10 normalized entities** with strict referential integrity and indexes:

1. **`User`:** User accounts with bcrypt hashed passwords and `Role` (`ADMIN`, `MANAGER`, `STAFF`).
2. **`Category`:** Product classifications (e.g., Khai vị, Món chính, Lẩu, Đồ uống).
3. **`Product`:** Saleable items with `sellingPrice` (Decimal 12,2), status (`AVAILABLE`, `UNAVAILABLE`), category foreign key.
4. **`Ingredient`:** Raw materials tracked by unit, `currentPrice`, `stockQuantity` (Decimal 12,3), and `minimumStock` threshold.
5. **`Recipe`:** Bill of Materials (BOM) linking `Product` to `Ingredient` with required quantity and measurement unit.
6. **`Order`:** Dine-in and takeout tickets with unique `orderNumber`, `tableNumber`, `status` (`PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`), `origin` (`QR_TABLE` vs `STAFF_POS`), `paymentMethod` (`CASH`, `CARD`, `TRANSFER`, `OTHER`), and nullable `createdById` (null for Table Guest orders).
7. **`OrderItem`:** Line items with snapshot unit price, quantity, customer notes ("ít ngọt", "không hành"), and subtotal.
8. **`InventoryTransaction`:** Immutable ledger of stock movements (`IMPORT`, `EXPORT`, `ADJUSTMENT`) with timestamp, quantity, and user/order reference.
9. **`Expense`:** Operating expenses (rent, utilities, operational overhead) with title, amount, category, and date.
10. **`Supplier`:** Vendor master data (name, phone, email, address) linked to supply items.

---

## 8. Functional Requirements & User Stories

### 8.1 Authentication & Role-Based Access Control (RBAC)
* **US-1.1:** As a registered user, I want to log in with my email and password so that I can access features permitted for my role.
  * *Acceptance Criteria:* Passwords verified using bcrypt; JWT token generated with 7-day expiration; role attached in payload; unauthenticated requests receive `401 Unauthorized`.
* **US-1.2:** As an Admin, I want strict route guards so that `STAFF` users cannot view financial reports or perform destructive actions.
  * *Acceptance Criteria:* `requireRole(['ADMIN', 'MANAGER'])` middleware blocks `STAFF` from `/api/analytics`, `/api/expenses`, `/api/users`, and `/api/ai`; mobile app hides the `Analytics` tab and masks profit figures on Dashboard.

### 8.2 QR Code Table Self-Ordering (Table Guest & Staff Handshake)
* **US-2.1 (Table QR Access):** As a Table Guest, I want to scan a QR code on my table so that I can immediately view the live digital menu on my phone's browser without downloading an app or signing in.
  * *Acceptance Criteria:* QR code URL format: `https://app.alnrestaurant.com/table?token=<tableToken>`. Backend validates `tableToken` (signed HMAC with table number, expiration, and store ID). Invalid or expired tokens render an informative error screen.
* **US-2.2 (Public Menu Browsing):** As a Table Guest, I want to see only dishes that are currently in stock and available.
  * *Acceptance Criteria:* `GET /api/public/menu?token=...` returns only dishes where `status = AVAILABLE` and `isAvailable = true`. Sensitive internal data (costs, margins, recipes, supplier information) is strictly excluded from the response.
* **US-2.3 (Order Submission & Kitchen Ticket Alert):** As a Table Guest, I want to add dishes to my cart, specify kitchen notes (e.g., "không ớt", "ít đá"), and submit my order.
  * *Acceptance Criteria:* `POST /api/public/orders` validates payload using Zod; creates an `Order` with `status = PENDING`, `origin = QR_TABLE`, and `tableNumber` extracted from the verified `tableToken`; staff mobile app immediately receives a visual alert and notification.
* **US-2.4 (Staff Review & Confirmation):** As floor/kitchen staff, I want to review incoming QR table orders and confirm them into the kitchen preparation queue.
  * *Acceptance Criteria:* Staff reviews order items, presses "Xác nhận đơn" ➔ transitions status to `CONFIRMED`; guest web page status updates to "Đang chế biến".
* **US-2.5 (Service Completion & Atomic Deduction):** As cashier/staff, after the table has been served and paid, I want to mark the order `COMPLETED` so that ingredient stock is automatically decremented.
  * *Acceptance Criteria:* Staff presses "Hoàn thành đơn" ➔ triggers `prisma.$transaction` executing recipe BOM deduction for all items in the order, creates `EXPORT` inventory transaction logs, and updates order status to `COMPLETED`.

### 8.3 Recipe-Level Inventory & Supplier Management
* **US-3.1:** As a manager, I want to define recipe ingredients and quantities for each product so that COGS can be calculated automatically.
  * *Acceptance Criteria:* Multi-ingredient support per dish; unit specification (g, kg, ml, unit); total calculated raw cost dynamically updated when ingredient purchase prices change.
* **US-3.2:** As a manager, I want to receive instant visual warnings when ingredients drop below `minimumStock`.
  * *Acceptance Criteria:* Inventory cards display yellow badge for `low_stock` and red badge for `out_of_stock`; low stock items surfaced directly on the Manager Dashboard.
* **US-3.3:** As a manager, I want to record stock intake from suppliers with purchase invoices.
  * *Acceptance Criteria:* Selecting supplier, entering ingredient quantity and purchase unit price; automatically updates ingredient `stockQuantity` and recalculates weighted average cost with an immutable `IMPORT` transaction log.

### 8.4 Financial Dashboard & Analytics
* **US-4.1:** As an owner, I want to see real-time Gross Revenue, COGS, Total Expenses, and Net Profit on my phone.
  * *Acceptance Criteria:* Dashboard aggregates today's sales and expenses; dynamic calculation: $\text{Net Profit} = \text{Revenue} - (\text{COGS} + \text{Expenses})$.
* **US-4.2:** As an owner, I want visual 7-day and 30-day trend charts for sales and expenses.
  * *Acceptance Criteria:* Native SVG `BarChart` renders daily sales distribution; `LineChart` displays revenue vs. expense curves with date filter selectors.

### 8.5 Governed AI Restaurant Copilot
* **US-5.1:** As a manager or owner, I want to query the AI Copilot via natural language about my restaurant's performance.
  * *Acceptance Criteria:* Interactive chat interface (`mobile/app/ai-copilot.tsx`); predefined quick-prompt chips; AI calls backend tools (`inventory.tool`, `product.tool`, `profit.tool`, `sales.tool`) to fetch verified data before answering.
* **US-5.2:** As a developer/admin, I must guarantee the AI Copilot never hallucinates financial figures or executes raw arbitrary SQL.
  * *Acceptance Criteria:* LLM orchestration constrained to deterministic tool schemas with strict parameter validation; zero direct database connection credentials exposed to the model.

---

## 9. Scope, Dependencies & Phased Roadmap

```text
Phase 1: Foundation (COMPLETED)
├── Prisma 10-Entity Schema & Migrations
├── Express Backend Skeleton & Auth Foundations
├── Expo SDK 58 Mobile Router & Theme
└── UI Screen Skeletons & Mock Data

Phase 2: Core Operational CRUD & Real-Time Sync (CURRENT PHASE)
├── Full Backend CRUD APIs (Products, Orders, Inventory, Expenses)
├── Live Database Hookup on Mobile (React Query + Axios)
├── Real-Time Recipe-Based Inventory Deductions (prisma.$transaction)
└── Role-Based Route Guards (requireRole for Admin vs. Manager vs. Staff)

Phase 3: QR Table Self-Ordering & Financial Engine
├── QR Table Guest Web Client (tableToken validation, public menu, guest cart)
├── Staff QR Order Intake & Notification Handshake
├── Weighted Average COGS Calculation Engine
├── Daily Shift Closing & Reconciliation Reporting
└── Governed Gemini AI Copilot Integration via Controlled Backend Tools

Phase 4: Customer Extension & Scale
├── Kitchen Display System (KDS) Screen
└── Integrated Payment Gateways (VietQR, VNPay, MoMo)
```

---

## 10. Open Questions, Technical Risks & Mitigation

| Category | Risk / Open Question | Impact | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **QR Security** | Malicious diners spoofing table numbers or placing ghost orders from outside the restaurant. | High | Embed short-lived, HMAC-signed `tableToken` with store Wi-Fi / geofence or table check-in refresh. Staff must actively confirm (`CONFIRMED`) before food is prepared. |
| **Inventory Integrity** | Concurrent order completion causing race conditions in stock decrement. | High | Use Prisma interactive database transactions (`prisma.$transaction`) with atomic decrement statements (`decrement: qty`). |
| **Connectivity** | Unstable Wi-Fi/4G connection during peak dining hours. | High | Implement offline order caching via TanStack Query and SQLite local queue, automatically syncing with backend on reconnect. |
| **AI Reliability** | AI provider latency or hallucination on margin recommendations. | Low | All numerical answers sourced strictly from deterministic backend calculation tools; LLM only formats the natural language response. |

---

## 11. PRD Quality & Completeness Checklist

- [x] **Problem statement:** Explicitly detailed with 3 validated operational evidence points from Vietnam F&B SMEs (§2).
- [x] **Target user and segment:** Categorized across `ADMIN`, `MANAGER`, `STAFF`, and `TABLE_GUEST` with clear security and interaction boundaries (§3).
- [x] **Goals and explicit non-goals:** Clearly bounded into in-scope v1 vs out-of-scope items (§6).
- [x] **User stories with acceptance criteria:** Complete user stories covering Auth, QR Self-Ordering, Staff Handshake, Recipes, Inventory, Analytics, and AI Copilot (§8).
- [x] **Success metric + threshold + measurement source:** North Star inventory variance (<2%) and secondary metrics tied to specific database models (§4).
- [x] **Alternatives considered / baseline:** Status-quo comparison across manual Excel, desktop POS, and dedicated customer apps (§5).
- [x] **Scope, dependencies, and timeline:** 4-phase structured delivery roadmap from foundation to customer scale (§9).
- [x] **Open questions and risks:** Technical and operational risk matrix with concrete mitigation strategies (§10).
