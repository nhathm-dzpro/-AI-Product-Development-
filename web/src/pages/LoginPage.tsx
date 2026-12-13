import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../utils/format';
import { BrandLeafIcon } from '../components/Layout';

export function LoginPage() {
  const { user, initializing, login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!initializing && user) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const idTrimmed = identifier.trim();
    if (!idTrimmed || !password) {
      setError('Vui lòng nhập đầy đủ Email/Số điện thoại và mật khẩu.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await login(idTrimmed, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Đăng nhập không thành công.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white lg:flex-row">
      {/* Left Brand Panel (40%) */}
      <div className="relative flex w-full flex-col items-center justify-center overflow-hidden bg-[#1B3B2B] px-8 py-14 text-white lg:w-[40%] lg:min-h-screen lg:py-12">
        {/* Subtle Organic Depth Overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(46, 111, 64, 0.85) 0%, transparent 55%), radial-gradient(circle at 80% 85%, rgba(16, 42, 30, 0.95) 0%, transparent 60%)',
          }}
        />
        <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 h-80 w-80 rounded-full border border-white/10" />

        <div className="relative z-10 flex max-w-xs flex-col items-center text-center">
          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur-xs">
            <BrandLeafIcon className="h-12 w-12 text-white" />
          </div>
          <h1 className="text-[28px] font-bold tracking-tight text-white">ALNrestaurant</h1>
          <p className="mt-2.5 text-[14px] font-medium leading-relaxed text-[#CBD5E1]">
            Quản lý thông minh • Tối ưu lợi nhuận
          </p>
          <div className="mt-8 hidden w-full space-y-2.5 border-t border-white/15 pt-6 text-left text-[12px] text-[#CBD5E1] lg:block">
            <div className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
              <span>Đồng bộ sơ đồ bàn, bếp &amp; thanh toán VietQR động</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
              <span>Kiểm soát định lượng nguyên liệu (BOM) theo thời gian thực</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login Form Panel (60%) */}
      <div className="relative flex w-full flex-1 flex-col items-center justify-center overflow-hidden bg-white px-6 py-12 lg:w-[60%] lg:px-14">
        {/* Subtle Sage Corner Accents */}
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#E8F5E9]/70 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#ECFDF5]/80 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-[396px] py-4">
          <div className="mb-8">
            <h2 className="text-[24px] font-bold tracking-tight text-slate-900">Đăng nhập</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#64748B]">
              Chào mừng trở lại! Vui lòng đăng nhập để tiếp tục sử dụng hệ thống
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                Email / Tên đăng nhập
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Tên đăng nhập hoặc email"
                  autoComplete="username"
                  className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 text-[14px] font-medium text-slate-900 placeholder:font-normal placeholder:text-[#94A3B8] transition-colors focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu"
                  autoComplete="current-password"
                  className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-11 text-[14px] font-medium text-slate-900 placeholder:font-normal placeholder:text-[#94A3B8] transition-colors focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:text-slate-900 cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-[13px] text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] accent-[#2E6F40] cursor-pointer"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#2E6F40] text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <>
                  <span>Đăng nhập</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-10 text-center text-[11px] text-[#94A3B8]">ALNrestaurant v1.0.0</div>
        </div>
      </div>
    </div>
  );
}
