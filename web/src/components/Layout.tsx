import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Grid2x2,
  UtensilsCrossed,
  ReceiptText,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  Moon,
  Sun,
  UserCircle2,
  Leaf,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Tổng quan kinh doanh', icon: LayoutDashboard },
  { to: '/tables', label: 'Sơ đồ bàn & Thu ngân', icon: Grid2x2 },
  { to: '/menu', label: 'Thực đơn & Kho BOM', icon: UtensilsCrossed },
  { to: '/orders', label: 'Hóa đơn & Báo cáo', icon: ReceiptText },
  { to: '/settings', label: 'Tài khoản VietQR & Cài đặt', icon: Settings },
];

export function BrandLeafIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 7C17 12.5 16.5 18.5 20 25C23.5 18.5 23 12.5 20 7Z"
        fill="currentColor"
      />
      <path
        d="M8.5 15.5C9.5 22.5 13.5 27.5 19 29C17.5 22.5 14 18 8.5 15.5Z"
        fill="currentColor"
        fillOpacity="0.9"
      />
      <path
        d="M31.5 15.5C26 18 22.5 22.5 21 29C26.5 27.5 30.5 22.5 31.5 15.5Z"
        fill="currentColor"
        fillOpacity="0.9"
      />
      <path
        d="M14 31.5H26"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [softContrast, setSoftContrast] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div
      className={`flex min-h-screen text-slate-900 transition-colors ${
        softContrast ? 'bg-[#EDF2EF]' : 'bg-[#F5F7F6]'
      }`}
    >
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/45 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Fixed Forest Sidebar (240px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[#1B3B2B] text-white transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-[76px]' : 'w-[240px]'}`}
      >
        {/* Brand Logo Header */}
        <div
          className={`flex h-20 shrink-0 items-center border-b border-white/10 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
              <BrandLeafIcon className="h-7 w-7" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-[16px] font-bold tracking-tight text-white">
                  ALNrestaurant
                </div>
                <div className="truncate text-[11px] text-[#CBD5E1]">Quản trị &amp; POS</div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#CBD5E1] hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Menu (5 items) */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={collapsed ? label : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ${
                  collapsed ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? 'bg-[#2E6F40] font-semibold text-white shadow-xs'
                    : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Bottom Logged-in User & Logout */}
        <div className="shrink-0 border-t border-white/10 p-3">
          {!collapsed ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 rounded-lg bg-white/5 px-2.5 py-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2E6F40] text-white">
                  <UserCircle2 className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold text-white">
                    {user?.name ?? 'Nhân sự'}
                  </div>
                  <div className="truncate text-[11px] font-medium uppercase tracking-wide text-[#CBD5E1]">
                    {user?.role ?? 'STAFF'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Đăng xuất</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div
                title={`${user?.name ?? 'Nhân sự'} (${user?.role ?? 'STAFF'})`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2E6F40] text-white"
              >
                <UserCircle2 className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-xs lg:px-7">
          <div className="flex items-center gap-2.5">
            {/* Mobile open menu */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop collapse toggle */}
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:flex cursor-pointer"
              aria-label={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
              title={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden items-center gap-1.5 rounded-full bg-[#E8F5E9] px-2.5 py-1 text-[12px] font-medium text-[#2E6F40] sm:inline-flex">
              <Leaf className="h-3.5 w-3.5" />
              <span>Chi nhánh CN01 · Trực tuyến</span>
            </div>
          </div>

          {/* Right Utility Controls */}
          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="Thông báo"
              title="Thông báo vận hành"
            >
              <Bell className="h-[18px] w-[18px]" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#2E6F40]" />
            </button>

            <button
              type="button"
              onClick={() => setSoftContrast((prev) => !prev)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="Chuyển sắc độ nền"
              title="Chuyển sắc độ nền giao diện"
            >
              {softContrast ? (
                <Sun className="h-[18px] w-[18px] text-[#2E6F40]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 z-30 w-72 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-lg">
                <div className="mb-2 flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                  <span className="text-[13px] font-semibold text-slate-900">Thông báo hệ thống</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-2 text-[12px] text-[#64748B]">
                  <div className="rounded-lg bg-[#ECFDF5] px-3 py-2 text-[#15803D]">
                    Hệ thống POS &amp; VietQR đã đồng bộ trực tiếp với máy chủ.
                  </div>
                  <div className="rounded-lg bg-[#F5F7F6] px-3 py-2 text-slate-700">
                    Đang đăng nhập: <strong>{user?.name}</strong> ({user?.role}).
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main Page Content */}
        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
