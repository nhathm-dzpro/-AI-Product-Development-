import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Grid2x2,
  UtensilsCrossed,
  ReceiptText,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/tables', label: 'Sơ đồ bàn & Đơn hàng', icon: Grid2x2 },
  { to: '/menu', label: 'Thực đơn & Kho (BOM)', icon: UtensilsCrossed },
  { to: '/orders', label: 'Hóa đơn & Báo cáo', icon: ReceiptText },
  { to: '/settings', label: 'Tài khoản VietQR & Cài đặt', icon: Settings },
];

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': {
    title: 'Tổng quan vận hành',
    subtitle: 'Theo dõi doanh thu, đơn hàng, bàn ăn và tồn kho theo thời gian thực',
  },
  '/tables': {
    title: 'Sơ đồ bàn & Thu ngân',
    subtitle: 'Quản lý trạng thái bàn, duyệt chế biến và xác nhận thanh toán VietQR',
  },
  '/menu': {
    title: 'Thực đơn & Kho nguyên liệu (BOM)',
    subtitle: 'Quản lý món ăn, định lượng công thức chế biến và tồn kho nguyên liệu',
  },
  '/orders': {
    title: 'Lịch sử Hóa đơn & Báo cáo',
    subtitle: 'Tra cứu đơn hàng theo trạng thái, xem phiếu thu và xuất file Excel / CSV',
  },
  '/settings': {
    title: 'Tài khoản VietQR & Cài đặt',
    subtitle: 'Cấu hình tài khoản ngân hàng và ví điện tử nhận tiền chuyển khoản QR',
  },
};

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pageMeta = ROUTE_TITLES[location.pathname] ?? {
    title: 'ALNrestaurant Admin',
    subtitle: 'Hệ thống quản trị nhà hàng',
  };

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#E2E8F0] bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-[#FFF8F5] border border-[#FBD5C6]">
              <img
                src="/logo-aln.png"
                alt="ALNrestaurant"
                className="h-8 w-8 object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <div className="text-[16px] font-bold tracking-tight text-[#0F172A]">
                ALNrestaurant
              </div>
              <div className="text-[12px] text-[#64748B]">Quản trị & Thu ngân</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#FFF1EB] text-[#E85D2A]'
                    : 'text-[#334155] hover:bg-slate-100 hover:text-[#0F172A]'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom Info */}
        <div className="border-t border-[#E2E8F0] p-4">
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5">
            <div className="text-[12px] font-semibold text-[#334155]">Phiên bản Desktop POS</div>
            <div className="mt-0.5 text-[12px] text-[#64748B]">Chi nhánh CN01 · Trực tuyến</div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-[#E2E8F0] p-2 text-[#334155] hover:bg-slate-50 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[18px] font-bold text-[#0F172A]">{pageMeta.title}</h1>
              <p className="hidden truncate text-[12px] text-[#64748B] sm:block">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          {/* Right User Info + Logout */}
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-[14px] font-bold text-[#0F172A]">{user?.name ?? 'Nhân sự'}</div>
              <div className="text-[12px] text-[#64748B]">{user?.email}</div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                user?.role === 'ADMIN'
                  ? 'bg-[#FFF1EB] text-[#C9491B]'
                  : 'bg-slate-100 text-[#334155]'
              }`}
            >
              {user?.role ?? 'STAFF'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-semibold text-[#334155] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-5 lg:p-8">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
