# ALNrestaurant

**ALNrestaurant** là nền tảng quản lý vận hành nhà hàng F&B theo định hướng **Mobile-First**, tích hợp **Khách hàng tự gọi món qua QR tại bàn (Web)**, **Trừ kho nguyên liệu tự động theo công thức (Recipe BOM)** và **Hệ thống Hóa đơn, Thanh toán & Xuất Excel chuẩn in ấn**.

- 📄 **Tài liệu đặc tả sản phẩm:** [Product Requirements Document (PRD v2.1.0)](docs/PRODUCT_REQUIREMENTS.md)
- ⚙️ **Tài liệu kỹ thuật Backend API:** [backend/README.md](backend/README.md)
- 🗄️ **Lược đồ cơ sở dữ liệu (14 models):** [backend/prisma/schema.prisma](backend/prisma/schema.prisma)

---

## Vai trò người dùng & Phân quyền (RBAC)

Hệ thống phân quyền thực tế gồm **3 nhóm vai trò** rõ ràng:

| Vai trò | Nền tảng | Phạm vi quyền hạn |
| :--- | :--- | :--- |
| **`ADMIN`** (Chủ quán / Quản trị viên) | Mobile App & Web | Toàn quyền quản trị: Dashboard tài chính & Analytics, quản lý Thực đơn (CRUD), Kho nguyên liệu & nhập kho, quản lý Bàn & mã QR, xử lý Đơn hàng, xuất Hóa đơn & Excel, quản lý Danh mục / Chi phí / Nhà cung cấp / Tài khoản. |
| **`STAFF`** (Phục vụ / Bếp / Thu ngân) | Mobile App & Web | Nhận đơn từ bàn QR theo thời gian thực, xem thực đơn, cập nhật trạng thái chế biến (`CONFIRMED` → `COMPLETED` tự động trừ kho), xác nhận thanh toán (`PAID`), giải phóng bàn (`AVAILABLE`) và xem/xuất hóa đơn `.xlsx`. Bị chặn truy cập báo cáo tài chính (`Analytics`), Kho và AI Copilot. |
| **`TABLE_GUEST`** (Khách hàng tại bàn) | Trình duyệt Web (không cần cài app / đăng nhập) | Quét mã QR bàn kèm `token` xác thực, xem thực đơn các món còn hàng theo thời gian thực, thêm ghi chú bếp và gửi đơn trực tiếp tới thiết bị nhân viên. |

---

## Trạng thái tiến độ tính năng

- [x] **Xác thực & Phân quyền RBAC (`ADMIN`, `STAFF`, `TABLE_GUEST`):** hỗ trợ đăng nhập & đăng ký bằng **Email (Gmail) hoặc Số điện thoại (`User.phone`)** với JWT, tùy chọn ghi nhớ đăng nhập và luồng **Splash → Welcome → Login / Register** đồng bộ nhận diện thương hiệu ALNrestaurant (`#E85D2A` & `#FAF7F2`).
- [x] **Khách hàng tự gọi món qua QR (`TABLE_GUEST`):** quét mã bàn (`/order/[tableCode]?token=...`), xem thực đơn khả dụng có hình ảnh món ăn (kèm fallback khi mất mạng), thêm ghi chú bếp và gửi đơn trực tiếp không cần cài app/đăng nhập.
- [x] **Quản lý Đơn hàng & Vòng đời chế biến:** nhận đơn real-time (polling 7 giây), duyệt nấu (`CONFIRMED`), hoàn tất phục vụ (`COMPLETED`) tự động trừ kho nguyên liệu theo định lượng công thức (`Recipe` BOM) qua `prisma.$transaction` và ghi log `InventoryTransaction`.
- [x] **Hệ thống Hóa đơn, Thanh toán & Xuất Excel chuẩn in ấn:** tách biệt Mã hóa đơn UUID và Số hóa đơn tuần tự theo chi nhánh (`CN01-INV-YYYYMMDD-XXXX` theo múi giờ `Asia/Ho_Chi_Minh`, không tái sử dụng số đã hủy), lưu chụp nhanh lịch sử tên/giá món (`InvoiceItem`), tự động giải phóng bàn (`AVAILABLE`) khi thanh toán (`PAID`), xem trước phiếu thu và xuất file `.xlsx` đa nền tảng (tự động tải trên Web & mở bảng chia sẻ trên Mobile).
- [x] **Quản lý Thực đơn (Menu CRUD) & Quản lý Kho nguyên liệu chuẩn vận hành:** thêm/sửa món, bật/tắt trạng thái bán; giao diện Kho tối giản với thanh hành động cố định (**Nhập kho** / **Kiểm kê & Điều chỉnh**), chọn nguyên liệu trong modal, ghi nhận biến động kiểm kê có dấu (`+`/`-`), xem nhật ký giao dịch kho và cảnh báo tồn kho thấp/hết hàng.
- [x] **Dashboard & Analytics:** báo cáo doanh thu, chi phí, số đơn và top món bán chạy theo thời gian thực từ PostgreSQL.
- [ ] **Trợ lý ảo AI Restaurant Copilot:** đang tích hợp truy vấn dữ liệu thật từ 4 tool backend & Google Gemini API.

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
                   │ POST /api/public/orders                     │ REST API + Excel Export
                   │                                             │
                   └──────────────────────┬──────────────────────┘
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                          Backend API (Express + TypeScript)                         │
│  Node.js 22 • Express 4.21 • TypeScript 5.6 • Zod • JWT • bcrypt                    │
│                                                                                     │
│  ├── /api/public/*      Menu công khai & đặt món QR theo token bàn                  │
│  ├── /api/auth/*        Đăng nhập, đăng ký, lấy thông tin phiên (JWT)               │
│  ├── /api/orders/*      Vòng đời đơn hàng & trừ kho nguyên liệu theo Recipe BOM     │
│  ├── /api/invoices/*    Lập hóa đơn tuần tự CN01-INV-YYYYMMDD-XXXX & thanh toán     │
│  ├── /api/tables/*      Quản lý bàn ăn & sinh/đặt lại mã QR                         │
│  ├── /api/products/*    Quản lý món ăn; /api/categories/*, /api/recipes/*           │
│  ├── /api/inventory/*   Nhập kho, điều chỉnh tồn kho, log giao dịch; /ingredients   │
│  ├── /api/dashboard     Tổng hợp vận hành; /api/analytics, /expenses, /suppliers    │
│  └── /api/ai/*          Khung AI Restaurant Copilot (đang tích hợp Gemini API)      │
└─────────────────────────────────────────┬───────────────────────────────────────────┘
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                       Database Tier (Docker Compose PostgreSQL)                     │
│  PostgreSQL 16 (alpine) • Prisma ORM 5.22 • 14 Models chuẩn hóa                     │
│  User · Category · Product · Ingredient · Recipe · Table · Order · OrderItem        │
│  InventoryTransaction · Expense · Supplier · Invoice · InvoiceItem · Payment        │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Công nghệ sử dụng

| Tầng hệ thống | Công nghệ chính |
| :--- | :--- |
| **Frontend (Mobile & Web)** | Expo SDK 58, React Native 0.88, React 19.3, Expo Router, React Native Web, TypeScript, `@expo/vector-icons`, `xlsx`, `expo-file-system`, `expo-sharing` |
| **Backend API** | Node.js 22, Express 4.21, TypeScript 5.6, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `tsx` |
| **Database & Infra** | PostgreSQL 16 (`docker-compose.yml`), Prisma ORM 5.22 (`prisma.$transaction`) |
| **AI Copilot (Đang hoàn thiện)** | Controlled backend tool boundaries + Google Gemini API |

---

## Hướng dẫn cài đặt & Khởi chạy nhanh (Quick Start)

### Yêu cầu môi trường
- **Node.js** 20+ (khuyến nghị Node.js 22) và **npm**
- **Docker Desktop** (để chạy PostgreSQL local qua [docker-compose.yml](docker-compose.yml))
- Ứng dụng **Expo Go (SDK 58)** trên iOS/Android nếu chạy trên điện thoại thật

### Bước 1: Khởi chạy PostgreSQL bằng Docker
Tại thư mục gốc dự án (`ALNrestaurant/`):

```powershell
docker compose up -d
```

PostgreSQL sẽ chạy tại `localhost:5432` (user/pass: `postgres`/`postgres`, database: `alnrestaurant`).

### Bước 2: Cài đặt & Cấu hình Backend + Prisma Database

```powershell
# Cài đặt dependencies cho backend
npm --prefix backend install

# Tạo file cấu hình môi trường từ mẫu (PowerShell)
Copy-Item backend\.env.example backend\.env

# Chạy migration và nạp dữ liệu mẫu (chạy trong thư mục backend để Prisma đọc đúng .env)
cd backend
npx prisma migrate dev
npx prisma db seed
cd ..
```

> **Lưu ý:** Nếu bạn chạy trực tiếp từ thư mục gốc bằng `npx --prefix backend prisma migrate dev` mà gặp lỗi thiếu biến môi trường `DIRECT_URL`, hãy `cd backend` rồi chạy `npx prisma migrate dev` và `npx prisma db seed` như trên.

### Bước 3: Khởi chạy Backend API

```powershell
npm --prefix backend run dev
```

Backend chạy mặc định tại `http://localhost:5000`. Kiểm tra nhanh tại:
`GET http://localhost:5000/api/health` → `{ "success": true, "message": "ALNrestaurant API is running" }`.

### Bước 4: Cài đặt & Khởi chạy Mobile / Web (Expo)
Mở một cửa sổ terminal mới tại thư mục gốc:

```powershell
# Cài đặt dependencies cho mobile
npm --prefix mobile install --legacy-peer-deps

# Tạo file môi trường từ mẫu (PowerShell)
Copy-Item mobile\.env.example mobile\.env

# Khởi động Expo Dev Server
npm --prefix mobile start
```

- **Chạy trên trình duyệt Web:** nhấn phím **`w`** trong terminal Expo (hoặc chạy `npm --prefix mobile run web`) → mở tại `http://localhost:8081`.
- **Chạy trên điện thoại thật (Expo Go):** đảm bảo điện thoại và máy tính cùng mạng Wi-Fi, quét mã QR trên terminal (ứng dụng tự động nhận diện LAN host IP từ Expo hoặc dùng `EXPO_PUBLIC_API_URL` trong `mobile/.env`).

---

## Tài khoản & Dữ liệu mẫu để Test nhanh

Sau khi chạy `npx prisma db seed` ([seed.ts](backend/prisma/seed.ts)), hệ thống tự động tạo sẵn:

| Vai trò | Email | Số điện thoại | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@aln.local` | `0901000001` | `Admin@123` | Toàn quyền quản trị, xem Analytics, Kho, QR bàn & Xuất hóa đơn Excel |
| **`STAFF`** | `staff@aln.local` | `0901000002` | `Staff@123` | Nhận đơn QR, duyệt nấu, hoàn tất trừ kho, thu tiền & xuất hóa đơn Excel |
| **`TABLE_GUEST`** | *(Không cần đăng nhập)* | — | — | Mở trực tiếp URL bàn mẫu trên Web: `http://localhost:8081/order/B%C3%A0n%201?token=qr-table-1` (hoặc lấy QR trong tab **Cài đặt → Quản lý mã QR bàn** của Admin) |

Dữ liệu seed bao gồm: **5 bàn ăn** (`Bàn 1` – `Bàn 5`), **8 danh mục** (trong đó có 5 danh mục tiếng Việt: *Combo Lẩu Đặc Biệt*, *Món Nướng & Xào*, *Món Chính & Cơm*, *Khai Vị & Ăn Kèm*, *Đồ Uống & Tráng Miệng*), **25 món ăn** có đầy đủ ảnh minh họa thật (`images.unsplash.com`), **73 định mức công thức (`Recipe`)**, **28 nguyên liệu tồn kho** (cài sẵn 2 nguyên liệu `low_stock` là *Nấm kim châm* và *Đào ngâm* để demo cảnh báo), **2 nhà cung cấp** và **2 khoản chi phí mẫu**.

---

## Cấu trúc thư mục dự án

```text
ALNrestaurant/
├── backend/                  # Express REST API, TypeScript, Prisma ORM
│   ├── prisma/               # schema.prisma (14 models), migrations/, seed.ts
│   ├── src/
│   │   ├── ai/               # AI Copilot routes, controller, service, prompts & tools (stub)
│   │   ├── controllers/      # 16 controllers (auth, public, order, invoice, inventory, ...)
│   │   ├── middlewares/      # JWT auth, requireRole (RBAC), Zod validate, error handler
│   │   ├── routes/           # Express routers gắn tại src/app.ts
│   │   ├── services/         # Business logic & Prisma transactions (auth, order, invoice)
│   │   └── validators/       # Zod schemas (auth, order, public, invoice)
│   └── README.md             # Tài liệu chi tiết Backend API
├── mobile/                   # Ứng dụng Expo SDK 58 (iOS, Android, Web)
│   ├── app/
│   │   ├── index.tsx         # Màn hình khởi động Splash -> Welcome
│   │   ├── (auth)/           # Login, Register
│   │   ├── (tabs)/           # Dashboard, Orders, Menu, Inventory, Analytics, Settings
│   │   ├── order/[tableCode] # Trang web công khai khách quét QR đặt món
│   │   └── ai-copilot.tsx    # Giao diện AI Restaurant Copilot
│   ├── components/           # InvoiceReceiptModal, Charts (SVG), Cards, UI controls
│   ├── services/             # Axios client & API services (auth, order, invoice, ...)
│   └── utils/                # exportInvoiceExcel.ts, format.ts, storage.ts
├── docs/
│   └── PRODUCT_REQUIREMENTS.md # Tài liệu đặc tả yêu cầu sản phẩm (PRD v2.1.0)
├── docker-compose.yml        # Cấu hình PostgreSQL 16 local
└── README.md                 # Tài liệu tổng quan dự án
```

---

## Kiểm tra chất lượng mã nguồn (Verification)

```powershell
# Kiểm tra TypeScript & ESLint phía Backend
npm --prefix backend run typecheck
npm --prefix backend run lint

# Kiểm tra TypeScript phía Mobile/Web
npm --prefix mobile run typecheck
```
