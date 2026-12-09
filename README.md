# ALNrestaurant

**ALNrestaurant** là nền tảng quản lý vận hành nhà hàng F&B theo định hướng **Mobile-First**, tích hợp **Khách hàng tự gọi món qua QR tại bàn (Web)**, **Trừ kho nguyên liệu tự động theo công thức (Recipe BOM)**, **Thanh toán mã QR động (VietQR / Ví MoMo)** và **Hệ thống Hóa đơn & Xuất Excel chuẩn in ấn**.

- 📄 **Tài liệu đặc tả sản phẩm:** [Product Requirements Document (PRD v2.1.0)](docs/PRODUCT_REQUIREMENTS.md)
- ⚙️ **Tài liệu kỹ thuật Backend API:** [backend/README.md](backend/README.md)
- 🗄️ **Lược đồ cơ sở dữ liệu (15 models):** [backend/prisma/schema.prisma](backend/prisma/schema.prisma)

---

## Vai trò người dùng & Phân quyền (RBAC)

| Vai trò | Nền tảng | Phạm vi quyền hạn |
| :--- | :--- | :--- |
| **`ADMIN`** (Chủ quán / Quản trị viên) | Mobile App & Web | Toàn quyền quản trị: Dashboard & Analytics, Thực đơn (CRUD), Kho nguyên liệu (Nhập kho / Kiểm kê), Bàn & mã QR, Tài khoản ngân hàng nhận VietQR, Đơn hàng, Hóa đơn & Xuất Excel, Danh mục / Chi phí / Nhà cung cấp / Nhân sự. |
| **`STAFF`** (Phục vụ / Bếp / Thu ngân) | Mobile App & Web | Nhận đơn QR theo thời gian thực, xem thực đơn, cập nhật chế biến (`CONFIRMED` → `COMPLETED` tự động trừ kho), mở mã VietQR thu tiền, duyệt thanh toán (`PAID`), giải phóng bàn (`AVAILABLE`) và xuất hóa đơn `.xlsx`. |
| **`TABLE_GUEST`** (Khách hàng tại bàn) | Trình duyệt Web (không cần cài app / đăng nhập) | Quét mã QR tại bàn, xem thực đơn các món còn hàng, thêm ghi chú bếp, gửi đơn trực tiếp và xem mã VietQR của đơn hàng để thanh toán. |

---

## Trạng thái tiến độ tính năng

- [x] **Xác thực & Phân quyền RBAC (`ADMIN`, `STAFF`, `TABLE_GUEST`)** — Đăng nhập / đăng ký bằng Email hoặc Số điện thoại với JWT.
- [x] **Khách hàng tự gọi món qua QR tại bàn (`TABLE_GUEST`)** — Quét mã bàn, chọn món, ghi chú bếp và gửi đơn trực tiếp trên Web.
- [x] **Quản lý Đơn hàng & Trừ kho tự động (`Recipe` BOM)** — Nhận đơn real-time, duyệt nấu và tự động trừ kho nguyên liệu theo định lượng công thức khi hoàn tất món.
- [x] **Thanh toán mã QR động (VietQR / Ví MoMo) & Duyệt thủ công** — Sinh mã QR tự động đúng số tiền đơn hàng, nhân viên kiểm tra giao dịch và bấm xác nhận duyệt đơn.
- [x] **Quản lý Tài khoản Ngân hàng / Ví nhận tiền (`BankAccount`)** — Cho phép `ADMIN` thêm, xóa và đặt tài khoản nhận QR mặc định trực tiếp trên ứng dụng.
- [x] **Hóa đơn tuần tự & Xuất Excel chuẩn in ấn (`.xlsx`)** — Sinh số hóa đơn `CN01-INV-YYYYMMDD-XXXX`, lưu lịch sử giá món, tự động trả bàn trống và xuất file Excel trên Web & Mobile.
- [x] **Quản lý Thực đơn (Menu CRUD) & Kho nguyên liệu** — Quản lý danh mục/món ăn, nhập kho, kiểm kê điều chỉnh tồn kho, lịch sử giao dịch và cảnh báo sắp hết hàng.
- [x] **Dashboard & Báo cáo thống kê (Analytics)** — Theo dõi doanh thu, chi phí, số lượng đơn và top món bán chạy theo thời gian thực.
- [x] **Web Admin Dashboard (`web/` — Desktop POS):** ứng dụng quản trị & thu ngân độc lập (Vite + React + Tailwind CSS) gồm Tổng quan KPI, Sơ đồ bàn & thanh toán VietQR, Thực đơn & BOM, Lịch sử hóa đơn xuất Excel/CSV và Quản lý tài khoản nhận tiền.
- [ ] **Trợ lý ảo AI Restaurant Copilot** — Đang tích hợp truy vấn dữ liệu thật & Google Gemini API.

---

## Kiến trúc hệ thống

```text
┌──────────────────────────────────────┐     ┌────────────────────────────────────────┐
│       Table Guest (Web Browser)      │     │            ADMIN / STAFF               │
│ Mobile Safari / Chrome (No Install)  │     │ Expo SDK 58 • React Native + Expo Web  │
│ QR Scan -> /order/[tableCode]?token= │     │ Splash -> Welcome -> Login -> (tabs)   │
└──────────────────┬───────────────────┘     └───────────────────┬────────────────────┘
                   │                                             │
                   │ GET  /api/public/menu                       │ Bearer JWT (RBAC)
                   │ POST /api/public/orders                     │ REST API + VietQR
                   │ GET  /api/payments/vietqr/:orderId          │ + Excel Export (.xlsx)
                   │                                             │
                   └──────────────────────┬──────────────────────┘
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                          Backend API (Express + TypeScript)                         │
│  Node.js 22 • Express 4.21 • TypeScript 5.6 • Zod • JWT • bcrypt                    │
│                                                                                     │
│  ├── /api/public/*         Menu công khai & đặt món QR theo token bàn               │
│  ├── /api/auth/*           Đăng nhập (Email/SĐT), đăng ký, lấy phiên (JWT)          │
│  ├── /api/orders/*         Vòng đời đơn, trừ kho Recipe BOM & duyệt thanh toán      │
│  ├── /api/payments/*       Sinh mã VietQR động theo đơn & tài khoản nhận tiền       │
│  ├── /api/bank-accounts/*  Quản lý tài khoản ngân hàng / Ví MoMo nhận QR (ADMIN)    │
│  ├── /api/invoices/*       Lập hóa đơn tuần tự CN01-INV-YYYYMMDD-XXXX & phiếu thu   │
│  ├── /api/tables/*         Quản lý bàn ăn & sinh/đặt lại mã QR                      │
│  ├── /api/products/*       Quản lý món ăn; /api/categories/*, /api/recipes/*        │
│  ├── /api/inventory/*      Nhập kho, kiểm kê có dấu (+/-), log kho; /ingredients    │
│  ├── /api/dashboard        Tổng hợp vận hành; /api/analytics, /expenses, /suppliers │
│  └── /api/ai/*             Khung AI Restaurant Copilot (đang tích hợp Gemini API)   │
└─────────────────────────────────────────┬───────────────────────────────────────────┘
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                       Database Tier (Docker Compose PostgreSQL)                     │
│  PostgreSQL 16 (alpine) • Prisma ORM 5.22 • 15 Models chuẩn hóa                     │
│  User · Category · Product · Ingredient · Recipe · Table · Order · OrderItem        │
│  InventoryTransaction · Expense · Supplier · Invoice · InvoiceItem · Payment        │
│  BankAccount                                                                        │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Công nghệ sử dụng

| Tầng hệ thống | Công nghệ chính |
| :--- | :--- |
| **Web Admin Dashboard (`web/`)** | Vite 6, React 19, TypeScript, Tailwind CSS 4, React Router 7, Lucide Icons, Axios, `xlsx` |
| **Frontend Mobile (`mobile/`)** | Expo SDK 58, React Native 0.88, React 19.3, Expo Router, React Native Web, TypeScript, `@expo/vector-icons`, `xlsx`, `expo-file-system`, `expo-sharing`, VietQR Dynamic Image API |
| **Backend API** | Node.js 22, Express 4.21, TypeScript 5.6, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `tsx` |
| **Database & Infra** | PostgreSQL 16 (`docker-compose.yml`), Prisma ORM 5.22 (`prisma.$transaction`) |
| **AI Copilot (Đang hoàn thiện)** | Controlled backend tool boundaries + Google Gemini API |

---

## Hướng dẫn cài đặt & Khởi chạy nhanh (Quick Start)

### Bước 1: Khởi chạy PostgreSQL bằng Docker

```powershell
docker compose up -d
```

### Bước 2: Cài đặt & Cấu hình Backend + Prisma Database

```powershell
npm --prefix backend install
Copy-Item backend\.env.example backend\.env

cd backend
npx prisma migrate dev
npx prisma generate
npx prisma db seed
cd ..
```

### Bước 3: Khởi chạy Backend API

```powershell
npm --prefix backend run dev
```

Backend chạy mặc định tại `http://localhost:5000` (`GET /api/health`).

### Bước 4: Khởi chạy đồng thời Web Admin (`web/`) & Mobile (`mobile/`)

Mở 2 cửa sổ terminal riêng tại thư mục gốc để chạy song song cùng Backend:

**Terminal 2 — Web Admin Dashboard (Desktop quản trị & thu ngân):**

```powershell
npm --prefix web install
Copy-Item web\.env.example web\.env
npm --prefix web run dev
```

Mở trình duyệt tại **`http://localhost:5173`** (tự kết nối tới Backend `http://localhost:5000/api`).

**Terminal 3 — Mobile App & Khách gọi món QR (Expo):**

```powershell
npm --prefix mobile install --legacy-peer-deps
Copy-Item mobile\.env.example mobile\.env
npm --prefix mobile start
```

- **Trình duyệt Web (Expo Web / Trang QR khách):** nhấn phím **`w`** trong terminal Expo (`http://localhost:8081`).
- **Điện thoại (Expo Go SDK 58):** quét mã QR trên terminal khi cùng mạng Wi-Fi.

---

## Tài khoản & Dữ liệu mẫu để Test nhanh

| Vai trò | Email | Số điện thoại | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@aln.local` | `0901000001` | `Admin@123` | Toàn quyền quản trị, Analytics, Kho, Ngân hàng VietQR, QR bàn & Xuất Excel |
| **`STAFF`** | `staff@aln.local` | `0901000002` | `Staff@123` | Nhận đơn QR, duyệt nấu, hoàn tất trừ kho, mở VietQR, duyệt thanh toán & Xuất Excel |
| **`TABLE_GUEST`** | *(Không cần đăng nhập)* | — | — | Mở URL bàn mẫu trên Web: `http://localhost:8081/order/B%C3%A0n%201?token=qr-table-1` |

Dữ liệu seed gồm: **5 bàn ăn**, **8 danh mục**, **25 món ăn** có ảnh minh họa thật, **73 công thức (`Recipe`)**, **28 nguyên liệu tồn kho** (gồm 2 nguyên liệu sắp hết hàng để test cảnh báo), **2 nhà cung cấp** và **2 khoản chi phí mẫu**.

---

## Cấu trúc thư mục dự án

```text
ALNrestaurant/
├── backend/                  # Express REST API, TypeScript, Prisma ORM (15 models)
│   ├── prisma/               # schema.prisma, migrations/, seed.ts
│   └── src/                  # controllers/, services/, routes/, middlewares/, validators/, ai/
├── mobile/                   # Ứng dụng Expo SDK 58 (iOS, Android, Web)
│   ├── app/                  # index.tsx, (auth)/, (tabs)/, order/[tableCode], ai-copilot.tsx
│   ├── components/           # Modals (BankAccounts, PaymentCheckout, InvoiceReceipt), VietQRCard, Charts
│   ├── services/             # Axios API client & services
│   └── utils/                # exportInvoiceExcel.ts, format.ts, storage.ts
├── web/                      # Web Admin Dashboard độc lập (Vite + React + Tailwind CSS)
│   ├── public/               # logo-aln.png
│   └── src/                  # pages/ (Login, Dashboard, Tables, Menu, Orders, Settings), components/, services/, utils/
├── docs/                     # Tài liệu đặc tả yêu cầu sản phẩm (PRD)
├── docker-compose.yml        # PostgreSQL 16 local
└── README.md                 # Tài liệu tổng quan dự án
```

---

## Kiểm tra chất lượng mã nguồn

```powershell
npm --prefix backend run typecheck
npm --prefix backend run build
npm --prefix backend run lint
npm --prefix web run typecheck
npm --prefix web run build
npm --prefix mobile run typecheck
```
