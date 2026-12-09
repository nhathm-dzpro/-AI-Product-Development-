# ALNrestaurant — Backend API

Backend REST API của hệ thống **ALNrestaurant**, xây dựng với **Node.js 22**, **Express 4.21**, **TypeScript 5.6**, **Prisma ORM 5.22**, **PostgreSQL 16**, **Zod**, **JWT** và **bcryptjs**.

Xem thêm tài liệu tổng quan toàn dự án tại [README.md](../README.md) và đặc tả yêu cầu tại [docs/PRODUCT_REQUIREMENTS.md](../docs/PRODUCT_REQUIREMENTS.md).

---

## Cài đặt & Khởi chạy

### 1. Khởi chạy PostgreSQL (Docker Compose)
Tại thư mục gốc dự án:

```powershell
docker compose up -d
```

### 2. Cấu hình môi trường, Migrate & Seed dữ liệu

```powershell
cd backend
npm install
Copy-Item .env.example .env    # Thiết lập DATABASE_URL, DIRECT_URL, JWT_SECRET, VIETQR_* (fallback)
npx prisma migrate dev
npx prisma generate
npx prisma db seed
```

### 3. Chạy Development Server & Kiểm tra chất lượng

```powershell
npm run dev         # tsx watch src/server.ts (mặc định PORT=5000)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint src
npm run build       # tsc -p tsconfig.json
```

Kiểm tra nhanh trạng thái server:

```powershell
curl http://localhost:5000/api/health
# { "success": true, "message": "ALNrestaurant API is running" }
```

---

## Cơ sở dữ liệu (15 Models Prisma)

Định nghĩa chi tiết tại [prisma/schema.prisma](prisma/schema.prisma):

- **Nhân sự & Phân quyền:** `User` (`email @unique`, `phone @unique?`, `Role`: `ADMIN` | `STAFF`)
- **Thực đơn & Định lượng BOM:** `Category`, `Product`, `Ingredient`, `Recipe`
- **Bàn ăn & Đơn hàng QR:** `Table` (`AVAILABLE` | `OCCUPIED`), `Order` (`PENDING` | `CONFIRMED` | `COMPLETED` | `PAID` | `CANCELLED`, kèm `paymentMethod` & `paymentStatus`), `OrderItem`
- **Hóa đơn & Thanh toán:** `Invoice` (UUID + `invoiceNumber` tuần tự `CN01-INV-YYYYMMDD-XXXX`), `InvoiceItem` (snapshot tên & đơn giá tại thời điểm bán), `Payment` (`CASH` | `BANK_TRANSFER` | `CARD` | `EWALLET`), `BankAccount` (lưu danh sách tài khoản ngân hàng / Ví MoMo nhận tiền VietQR kèm cờ `isDefault`, `isActive`)
- **Kho & Tài chính:** `InventoryTransaction` (`IMPORT` | `EXPORT` | `ADJUSTMENT`), `Expense`, `Supplier`

Dữ liệu mẫu (`npx prisma db seed`, [prisma/seed.ts](prisma/seed.ts)) tạo sẵn tài khoản `admin@aln.local` / `0901000001` (`Admin@123`), `staff@aln.local` / `0901000002` (`Staff@123`), 5 bàn (`Bàn 1` – `Bàn 5`), 8 danh mục, 25 món ăn có hình ảnh thật kèm 73 công thức `Recipe`, 28 nguyên liệu (gồm 2 nguyên liệu `low_stock` để demo cảnh báo), 2 nhà cung cấp và 2 chi phí mẫu.

---

## Danh sách API Endpoints & Phân quyền (RBAC)

Toàn bộ route được gắn trong [src/app.ts](src/app.ts) sử dụng `authMiddleware` và `requireRole`:

### 1. Public Endpoints (Không yêu cầu JWT)
- `GET /api/health` — Kiểm tra trạng thái hoạt động của API.
- `POST /api/auth/register` — Đăng ký tài khoản bằng Email + Số điện thoại (chuẩn hóa SĐT, mật khẩu băm bcrypt).
- `POST /api/auth/login` — Đăng nhập bằng Email hoặc Số điện thoại (`identifier` / `email` / `phone`), trả về JWT (hạn 7 ngày).
- `GET /api/auth/me` — Lấy thông tin tài khoản hiện tại *(yêu cầu Bearer JWT)*.
- `GET /api/public/menu?table=...&token=...` — Trả về thực đơn khả dụng cho khách tại bàn QR (ẩn giá vốn/công thức).
- `POST /api/public/orders` — Khách hàng tại bàn gửi đơn gọi món, tạo đơn `PENDING` và chuyển bàn sang `OCCUPIED`.
- `GET /api/payments/vietqr/:orderId?bankAccountId=...` — Sinh mã VietQR động theo tổng tiền đơn hàng (`finalAmount`), ưu tiên tài khoản `BankAccount` được chọn hoặc mặc định trong DB, fallback an toàn về biến môi trường `VIETQR_*`.

### 2. Endpoints vận hành (`ADMIN` & `STAFF`)
- **Đơn hàng & Duyệt thanh toán (`/api/orders`):**
  - `GET /`, `GET /:id`, `POST /`, `PATCH /:id/status` (duyệt `CONFIRMED`, hoàn tất `COMPLETED` chạy `prisma.$transaction` trừ kho theo `Recipe` BOM & ghi log `EXPORT`, hủy `CANCELLED`).
  - `POST /api/orders/:id/pay` — Nhân viên / Thu ngân xác nhận đã nhận tiền (`CASH` hoặc `QR_TRANSFER` / `BANK_TRANSFER`), tự động lập hóa đơn `Invoice`, ghi nhận `Payment`, chuyển đơn sang `PAID` và giải phóng bàn về `AVAILABLE`.
- **Hóa đơn & Phiếu thu (`/api/invoices`):**
  - `POST /api/invoices/from-order/:orderId` — Sinh số hóa đơn tuần tự `CN01-INV-YYYYMMDD-XXXX` theo múi giờ Việt Nam (dùng `prisma.$transaction` + PostgreSQL advisory lock, không tái sử dụng số đã hủy), snapshot `InvoiceItem`, tạo `Payment`, cập nhật `Order=PAID` và giải phóng `Table=AVAILABLE`.
  - `GET /api/invoices/:id` — Lấy chi tiết hóa đơn theo ID.
  - `GET /api/invoices/by-order/:orderId` — Tra cứu hóa đơn theo mã đơn hàng.
- **Tài khoản nhận tiền QR (`/api/bank-accounts`):**
  - `GET /api/bank-accounts` *(ADMIN & STAFF)* — Lấy danh sách tài khoản đang hoạt động (`isActive = true`), ưu tiên tài khoản `isDefault = true` lên đầu.
  - `POST /api/bank-accounts`, `PATCH /api/bank-accounts/:id/default`, `DELETE /api/bank-accounts/:id` *(chỉ `ADMIN`)*.
- **Bàn ăn (`/api/tables`):** `GET /`, `GET /:id` *(ADMIN & STAFF)*; `POST /`, `POST /:id/reset-qr`, `PATCH /:id`, `DELETE /:id` *(chỉ `ADMIN`)*.
- **Món ăn (`/api/products`):** `GET /`, `GET /:id` *(ADMIN & STAFF)*; `POST /`, `PUT/PATCH /:id`, `DELETE /:id` *(chỉ `ADMIN`)*.

### 3. Endpoints Quản trị (`ADMIN` only)
- **Danh mục (`/api/categories`):** `GET /`, `GET /:id`, `POST /`, `PUT/PATCH /:id`, `DELETE /:id`.
- **Kho nguyên liệu (`/api/inventory` & `/api/ingredients`):**
  - `GET /api/inventory`, `GET /api/inventory/transactions`, `POST /api/inventory/import`, `POST /api/inventory/adjust` (ghi nhận biến động kiểm kê có dấu `+`/`-`).
  - `GET/POST /api/ingredients`, `GET/PUT/PATCH/DELETE /api/ingredients/:id`.
- **Công thức món (`/api/recipes`):** `GET /`, `POST /` (upsert theo cặp món–nguyên liệu), `DELETE /:id`.
- **Báo cáo & Tài chính:** `GET /api/dashboard`, `GET /api/analytics?days=7`, `GET/POST /api/expenses`, CRUD `/api/suppliers`, `GET/POST /api/users`.
- **AI Restaurant Copilot (`/api/ai`):** `GET /api/ai`, `POST /api/ai/query` — *hiện đang là placeholder, đang tích hợp truy vấn DB thật qua 4 tool (`src/ai/tools/`) và Google Gemini API*.
