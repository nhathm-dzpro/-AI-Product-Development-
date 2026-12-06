# ALNrestaurant

## Product Overview

**ALNrestaurant** is a mobile-first restaurant operations and profit optimization platform with QR Code Table Self-Ordering and Desktop Web capabilities. Built for independent food and beverage (F&B) businesses in Vietnam, ALNrestaurant connects diners, floor staff, and restaurant owners into a synchronized operational pipeline:

- 📱 **Khách hàng gọi món tại bàn (USER / Table Guest):** Trải nghiệm gọi món không cần cài app — thực khách quét mã QR tại bàn ăn (chứa `tableToken` mã hóa), xem menu món ăn trực tiếp theo thời gian thực, chọn món, thêm ghi chú bếp và gửi đơn tức thì từ trình duyệt điện thoại.
- 🏃 **Nhân viên vận hành (STAFF - Phục vụ / Bếp / Thu ngân):** Sử dụng Mobile App cầm tay để nhận thông báo đơn QR bàn ngay lập tức, xác nhận món vào bếp (`CONFIRMED`), phục vụ và bấm hoàn thành đơn (`COMPLETED`) — kích hoạt hệ thống tự động bóc tách công thức và trừ kho nguyên liệu theo thời gian thực.
- 👑 **Chủ quán & Quản lý (ADMIN / MANAGER):** Toàn quyền kiểm soát hệ thống — quản lý thực đơn, định mức công thức (Recipe BOM), nhập kho nguyên liệu, theo dõi doanh thu và lợi nhuận ròng (P&L) theo thời gian thực, đồng thời tương tác với trợ lý ảo **AI Restaurant Copilot**.

📄 **Chi tiết đặc tả yêu cầu:** Xem [Product Requirements Document (PRD v2.1.0)](docs/PRODUCT_REQUIREMENTS.md) và [Quy trình kiến trúc (FLOWS.md)](docs/FLOWS.md).

---

## Key Features

- **QR Code Table Self-Ordering (`USER`):** Thực khách quét mã QR để gọi món qua Web browser. Bảo mật bằng `tableToken` (HMAC/JWT) chống giả mạo số bàn, xem menu món còn hàng và gửi đơn trực tiếp không qua trung gian.
- **Atomic Recipe Inventory Deduction:** Khi nhân viên đánh dấu đơn `COMPLETED`, backend tự động bóc tách định lượng nguyên liệu (`Recipe`) và trừ kho trong một giao dịch an toàn (`prisma.$transaction`), tự động ghi log `InventoryTransaction` (`EXPORT`).
- **Role-Based Access Control (RBAC):** Phân quyền nghiêm ngặt giữa `ADMIN`, `MANAGER` và `STAFF`. Nhân viên phục vụ bị giới hạn không thể xem số liệu chi phí, lợi nhuận hoặc tab Thống kê tài chính (`Analytics`).
- **Governed AI Restaurant Copilot:** Trợ lý ảo AI phân tích dữ liệu kinh doanh (doanh thu, cảnh báo nguyên liệu sắp hết, món bán chạy/bán chậm) dựa trên dữ liệu thật từ 4 tool backend chuyên biệt, không bịa đặt số liệu.
- **Expo SDK 58 & React Native 0.88:** Tương thích hoàn toàn với ứng dụng Expo Go trên điện thoại thật (iOS & Android).
- **Web Preview Support:** Chạy thử nghiệm trực tiếp trên trình duyệt máy tính qua `react-native-web` (`npm run web`).

---

## Architecture

```text
┌──────────────────────────────────────┐     ┌──────────────────────────────────────┐
│       Table Guest (Web Browser)      │     │      Staff / Manager / Admin         │
│ Mobile Safari / Chrome (No Install)  │     │ Expo Mobile App (iOS / Android / Web)│
│ QR Scan ➔ /table?token=<tableToken>  │     │ Expo Router SDK 58 • React Native    │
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

---

## Tech Stack

| Area | Technology |
| :--- | :--- |
| **Mobile & Web** | Expo SDK 58, React Native 0.88, React 19.3, TypeScript, Expo Router, React Native SVG |
| **Desktop Web** | React Native Web, React DOM 19.3 |
| **Backend API** | Node.js 22, Express 4.21, TypeScript, Zod, JWT, bcrypt |
| **Database** | PostgreSQL, Prisma ORM 5.22 (Supabase Cloud / Local Docker) |
| **AI Subsystem** | Controlled backend tool execution + Google Gemini API |

---

## Project Skills & Workflows

Dự án trang bị sẵn bộ **4 Skills & Workflows chuyên biệt** (tại `.agent/skills/` và `.gemini/skills/`):

- **`/qr-guest-ordering`**: Quản lý bảo mật `tableToken`, endpoint menu công khai và gửi đơn tự phục vụ.
- **`/prisma-inventory-tx`**: Xử lý giao dịch trừ kho nguyên liệu tự động theo định lượng công thức món.
- **`/rbac-security-guard`**: Bảo vệ endpoint backend và khóa màn hình mobile theo quyền `ADMIN`, `MANAGER`, `STAFF`.
- **`/vn-fnb-copilot`**: Cấu hình trợ lý ảo AI nhà hàng chuẩn văn phong F&B Việt Nam.

---

## Requirements

- Node.js 20+ / 22+
- npm
- Ứng dụng **Expo Go (SDK 58)** trên điện thoại Android hoặc iOS
- (Tùy chọn) Docker Desktop nếu muốn chạy PostgreSQL local thay vì Supabase

---

## Installation & Setup

```powershell
git clone <repository-url>
cd ALNrestaurant

# 1. Cài đặt Backend
cd backend
npm install
Copy-Item .env.example .env

# 2. Cài đặt Mobile
cd ..\mobile
npm install --legacy-peer-deps
Copy-Item .env.example .env
```

> [!NOTE]
> Để test app trên điện thoại thật cùng mạng Wi-Fi, hãy cấu hình `EXPO_PUBLIC_API_URL` trong file `mobile/.env` thành địa chỉ IP máy tính của bạn (ví dụ: `http://192.168.1.14:5000/api`).

---

## Running the Application

### 1. Khởi động Backend API
```powershell
cd backend
npm run dev
```
Kiểm tra tại `GET http://localhost:5000/api/health` ➔ `{ "success": true, "message": "ALNrestaurant API is running" }`.

### 2. Khởi động Mobile App (Expo Go)
```powershell
cd mobile
npx expo start -c
```
Dùng camera điện thoại (iOS) hoặc app **Expo Go** (Android) quét mã QR hiển thị trên terminal.

### 3. Chạy trực tiếp trên Web Desktop
```powershell
cd mobile
npm run web
```
Ứng dụng sẽ tự động mở trên trình duyệt tại `http://localhost:8081`.

---

## Project Structure

```text
mobile/             Expo mobile & web application (SDK 58, Expo Router)
mobile/app/         File-based routes: (auth), (tabs), ai-copilot.tsx
mobile/components/  UI components, SVG charts (BarChart, LineChart), cards
mobile/data/        F&B mock business data (products, orders, revenue)
mobile-backup/      Bản lưu trữ backup trước đợt merge
backend/            Express REST API, Prisma schema, AI tools & prompts
backend/prisma/     PostgreSQL schema (10 entities), migrations, seed data
docs/               PRD Document (v2.1.0), FLOWS.md kiến trúc hệ thống
.agent/skills/      Bộ 4 skills & workflows hỗ trợ phát triển (/qr-guest-ordering,...)
```

---

## Quality & Verification

Cả hai dự án Backend và Mobile đều được kiểm tra typecheck và linter nghiêm ngặt:
```powershell
cd mobile && npm run typecheck && npx eslint .
cd ../backend && npm run typecheck
```
