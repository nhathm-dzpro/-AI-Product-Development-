import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../utils/format';

export function LoginPage() {
  const { user, initializing, login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-[440px]">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FBD5C6] bg-[#FFF8F5] shadow-sm">
            <img
              src="/logo-aln.png"
              alt="ALNrestaurant"
              className="h-12 w-12 object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#0F172A]">ALNrestaurant</h1>
          <p className="mt-1 text-[13px] text-[#64748B]">
            Cổng quản trị &amp; thu ngân dành cho nhân sự nhà hàng
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-sm">
          <div className="mb-5">
            <h2 className="text-[18px] font-bold text-[#0F172A]">Đăng nhập hệ thống</h2>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Sử dụng tài khoản Quản trị viên (ADMIN) hoặc Thu ngân (STAFF)
            </p>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                Email hoặc Số điện thoại
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@aln.local hoặc 0901000001"
                  autoComplete="username"
                  className="h-12 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 text-[15px] font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                  className="h-12 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-11 text-[15px] font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E85D2A] text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <span>Đăng nhập</span>
              )}
            </button>
          </form>

          {/* Quick Demo Fill */}
          <div className="mt-5 border-t border-[#E2E8F0] pt-4">
            <div className="mb-2 text-[12px] text-[#64748B]">Điền nhanh tài khoản mẫu:</div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIdentifier('admin@aln.local');
                  setPassword('Admin@123');
                  setError(null);
                }}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] font-semibold text-[#334155] transition-colors hover:border-[#E85D2A] hover:bg-[#FFF8F5] hover:text-[#E85D2A] cursor-pointer"
              >
                Admin (Quản trị)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('staff@aln.local');
                  setPassword('Staff@123');
                  setError(null);
                }}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] font-semibold text-[#334155] transition-colors hover:border-[#E85D2A] hover:bg-[#FFF8F5] hover:text-[#E85D2A] cursor-pointer"
              >
                Staff (Thu ngân)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
