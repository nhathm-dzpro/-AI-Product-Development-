import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  Search,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  CreditCard,
  Plus,
  Trash2,
  Info,
  Building2,
  ShieldCheck,
  QrCode,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { bankAccountService } from '../services';
import type { BankAccountItem } from '../types/api';
import { findBankMeta, VIETNAM_BANKS } from '../utils/banks';
import {
  extractErrorMessage,
  formatAccountNoGroups,
  maskAccountNo,
  normalizeHolderInput,
} from '../utils/format';
import { BankLogo } from '../components/BankLogo';

type SettingsSubTab = 'accounts' | 'system';

export function SettingsPage() {
  const { user, isAdmin } = useAuth();
  const [subTab, setSubTab] = useState<SettingsSubTab>('accounts');
  const [accounts, setAccounts] = useState<BankAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add Bank Account Modal + Form state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedBankKey, setSelectedBankKey] = useState<string>('VCB');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [accountName, setAccountName] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await bankAccountService.list();
      setAccounts(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể tải danh sách tài khoản nhận tiền.'),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const selectedBank = useMemo(
    () => VIETNAM_BANKS.find((b) => b.key === selectedBankKey) ?? VIETNAM_BANKS[1],
    [selectedBankKey]
  );

  const filteredBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return VIETNAM_BANKS;
    return VIETNAM_BANKS.filter(
      (b) =>
        b.bankName.toLowerCase().includes(q) ||
        b.bankId.toLowerCase().includes(q) ||
        b.keywords.includes(q)
    );
  }, [bankSearch]);

  function openAddAccountModal() {
    setAccountNo('');
    setAccountName('');
    setSetAsDefault(accounts.length === 0);
    setPickerOpen(false);
    setBankSearch('');
    setAddModalOpen(true);
  }

  async function handleAddAccount(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanedNo = accountNo.replace(/\s+/g, '').trim();
    const cleanedName = normalizeHolderInput(accountName).trim();

    if (!cleanedNo || cleanedNo.length < 4) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập số tài khoản hợp lệ (tối thiểu 4 ký tự).' });
      return;
    }
    if (!cleanedName) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập tên chủ tài khoản.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await bankAccountService.create({
        bankId: selectedBank.bankId,
        bankName: selectedBank.bankName,
        accountNo: cleanedNo,
        accountName: cleanedName,
        isDefault: setAsDefault,
      });
      setAccountNo('');
      setAccountName('');
      setAddModalOpen(false);
      setFeedback({ type: 'success', text: 'Đã thêm tài khoản nhận tiền VietQR thành công.' });
      await loadAccounts();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể thêm tài khoản ngân hàng.'),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(acc: BankAccountItem) {
    if (!isAdmin || acc.isDefault) return;
    setActionId(acc.id);
    setFeedback(null);
    try {
      await bankAccountService.setDefault(acc.id);
      setFeedback({
        type: 'success',
        text: `Đã đặt ${acc.bankName} (${maskAccountNo(acc.accountNo)}) làm tài khoản mặc định.`,
      });
      await loadAccounts();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể đặt tài khoản mặc định.'),
      });
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(acc: BankAccountItem) {
    if (!isAdmin) return;
    setActionId(acc.id);
    setFeedback(null);
    try {
      await bankAccountService.remove(acc.id);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: `Đã xóa tài khoản ${acc.bankName}.` });
      await loadAccounts();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể xóa tài khoản.') });
    } finally {
      setActionId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold text-slate-900">Tài khoản VietQR &amp; Cài đặt</h1>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Quản lý tài khoản ngân hàng, Ví MoMo nhận tiền chuyển khoản và cấu hình chi nhánh
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openAddAccountModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-4 py-2 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#245833] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm tài khoản</span>
          </button>
        )}
      </div>

      {/* 2 Sub-tabs */}
      <div className="border-b border-[#E2E8F0]">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setSubTab('accounts')}
            className={`relative pb-3 text-[13px] font-semibold transition-colors cursor-pointer ${
              subTab === 'accounts'
                ? 'text-[#2E6F40]'
                : 'text-[#64748B] hover:text-slate-900'
            }`}
          >
            Tài khoản ngân hàng &amp; Ví MoMo
            {subTab === 'accounts' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#2E6F40]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('system')}
            className={`relative pb-3 text-[13px] font-semibold transition-colors cursor-pointer ${
              subTab === 'system'
                ? 'text-[#2E6F40]'
                : 'text-[#64748B] hover:text-slate-900'
            }`}
          >
            Cài đặt hệ thống
            {subTab === 'system' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#2E6F40]" />
            )}
          </button>
        </div>
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/60 px-4 py-3 text-[13px] font-medium text-[#B45309]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            Bạn đang xem ở chế độ <strong>Chỉ đọc (STAFF)</strong>. Chỉ tài khoản{' '}
            <strong>ADMIN</strong> mới được thêm, đổi mặc định hoặc xóa tài khoản nhận tiền VietQR.
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] font-medium ${
            feedback.type === 'success'
              ? 'border-[#BBF7D0] bg-[#DCFCE7]/70 text-[#15803D]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {subTab === 'accounts' ? (
        <div className="space-y-5">
          {loading && accounts.length === 0 ? (
            <div className="surface-card flex min-h-[180px] items-center justify-center">
              <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#2E6F40]" />
                <span>Đang tải danh sách tài khoản...</span>
              </div>
            </div>
          ) : (
            /* 3-Column Bank Card Grid */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {accounts.map((acc) => {
                const meta = findBankMeta(acc.bankId);
                const isBusy = actionId === acc.id;
                const isConfirmingDel = confirmDeleteId === acc.id;

                return (
                  <div
                    key={acc.id}
                    className={`relative flex flex-col justify-between rounded-xl border p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all ${
                      acc.isDefault
                        ? 'border-[1.5px] border-[#2E6F40] bg-[#F4FBF6]'
                        : 'border-[#E2E8F0] bg-white hover:border-[#2E6F40]/40'
                    }`}
                  >
                    {/* Top-right Radio Selector */}
                    <div className="flex items-start justify-end">
                      <button
                        type="button"
                        disabled={!isAdmin || isBusy || acc.isDefault}
                        onClick={() => void handleSetDefault(acc)}
                        title={
                          acc.isDefault
                            ? 'Tài khoản mặc định'
                            : isAdmin
                              ? 'Chọn làm tài khoản mặc định'
                              : 'Chỉ ADMIN mới có thể đổi mặc định'
                        }
                        className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors ${
                          acc.isDefault
                            ? 'border-[#2E6F40] bg-white'
                            : 'border-[#CBD5E1] bg-white hover:border-[#2E6F40]'
                        } ${isAdmin && !acc.isDefault ? 'cursor-pointer' : 'cursor-default'}`}
                        aria-label="Chọn làm mặc định"
                      >
                        {acc.isDefault && (
                          <span className="h-2.5 w-2.5 rounded-full bg-[#2E6F40]" />
                        )}
                      </button>
                    </div>

                    {/* Centered Bank Logo + Info */}
                    <div className="my-2 flex flex-col items-center text-center">
                      <div className="mb-3 flex h-12 w-full items-center justify-center">
                        <BankLogo bank={meta} variant="card" />
                      </div>
                      <div className="text-[15px] font-bold text-slate-900">{acc.bankName}</div>
                      <div
                        className="mt-1 text-[13px] font-semibold tracking-wider text-[#64748B] tabular-nums"
                        title={formatAccountNoGroups(acc.accountNo)}
                      >
                        {maskAccountNo(acc.accountNo)}
                      </div>
                      <div className="mt-0.5 truncate max-w-full text-[12px] text-[#64748B]">
                        {acc.accountName}
                      </div>
                    </div>

                    {/* Bottom Status & Action Bar */}
                    <div className="mt-4 border-t border-[#E2E8F0]/80 pt-3">
                      {isConfirmingDel ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-red-700">
                            Xóa tài khoản?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(acc)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-red-700 cursor-pointer"
                            >
                              {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                              <span>Xóa</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          {acc.isDefault ? (
                            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[12px] font-semibold text-[#15803D]">
                              Mặc định
                            </span>
                          ) : isAdmin ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSetDefault(acc)}
                              className="text-[12px] font-semibold text-[#2E6F40] hover:text-[#245833] cursor-pointer"
                            >
                              {isBusy ? 'Đang lưu...' : 'Đặt mặc định'}
                            </button>
                          ) : (
                            <span className="text-[12px] text-[#94A3B8]">Đang hoạt động</span>
                          )}

                          {isAdmin && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(acc.id)}
                              title="Xóa tài khoản"
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              aria-label="Xóa tài khoản"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Last Grid Slot: Dashed Add Another Account Card */}
              {isAdmin && (
                <button
                  type="button"
                  onClick={openAddAccountModal}
                  className="flex min-h-[214px] flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-white/70 p-6 text-center transition-colors hover:border-[#2E6F40] hover:bg-[#ECFDF5]/60 cursor-pointer"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F7F6] text-[#2E6F40]">
                    <Plus className="h-5 w-5" />
                  </div>
                  <div className="text-[13px] font-semibold text-slate-700">
                    Thêm tài khoản khác
                  </div>
                  <div className="text-[12px] text-[#64748B]">Ngân hàng nội địa &amp; Ví MoMo</div>
                </button>
              )}

              {!isAdmin && accounts.length === 0 && (
                <div className="surface-card col-span-full flex min-h-[160px] flex-col items-center justify-center gap-2 p-6 text-center">
                  <CreditCard className="h-6 w-6 text-[#94A3B8]" />
                  <p className="text-[13px] text-[#64748B]">
                    Chưa có tài khoản nhận tiền nào được cấu hình.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Soft Blue VietQR Information Banner */}
          <div className="flex items-center gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[13px] font-medium text-[#1E40AF]">
            <Info className="h-4 w-4 shrink-0 text-[#2563EB]" />
            <span>
              Mã VietQR sẽ được tạo động khi bạn chọn tài khoản để thanh toán trong phần Sơ đồ bàn
              &amp; Thu ngân.
            </span>
          </div>
        </div>
      ) : (
        /* Tab 2: System Settings Overview */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="surface-card p-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8F5E9] text-[#2E6F40]">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="text-[15px] font-semibold text-slate-900">Thông tin chi nhánh</h3>
            <p className="mt-1 text-[12px] text-[#64748B]">
              ALNrestaurant · Chi nhánh CN01 (Đang hoạt động)
            </p>
            <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Đơn vị tiền tệ</span>
                <span className="font-semibold text-slate-900">VNĐ (đ)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Múi giờ</span>
                <span className="font-semibold text-slate-900">Asia/Ho_Chi_Minh (GMT+7)</span>
              </div>
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#DBEAFE] text-[#1D4ED8]">
              <QrCode className="h-5 w-5" />
            </div>
            <h3 className="text-[15px] font-semibold text-slate-900">Thanh toán VietQR</h3>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Sinh mã QR chuyển khoản chuẩn Napas 247 tự động theo từng hóa đơn
            </p>
            <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Tài khoản đã liên kết</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {accounts.length} tài khoản
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Trạng thái</span>
                <span className="font-semibold text-[#15803D]">Sẵn sàng</span>
              </div>
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#B45309]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-[15px] font-semibold text-slate-900">Phiên đăng nhập</h3>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Bảo vệ bằng JWT và phân quyền RBAC (ADMIN / STAFF)
            </p>
            <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Tài khoản</span>
                <span className="font-semibold text-slate-900">{user?.email ?? '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Vai trò</span>
                <span className="font-semibold text-[#2E6F40]">{user?.role ?? 'STAFF'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add New Bank Account Modal (ADMIN) */}
      {addModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[480px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900">
                  Thêm tài khoản nhận tiền
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  Chọn ngân hàng hoặc Ví MoMo để sinh mã VietQR tự động
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleAddAccount(e)} className="space-y-4">
              {/* 1. Bank Selector */}
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Ngân hàng / Ví nhận tiền
                </label>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex w-full items-center gap-3 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 py-2 text-left transition-colors hover:border-[#2E6F40] cursor-pointer"
                >
                  <BankLogo bank={selectedBank} variant="boxed" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold text-slate-900">
                      {selectedBank.bankName}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      Mã VietQR: {selectedBank.bankId}
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
                </button>
              </div>

              {/* 2. Account Number */}
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Số tài khoản
                </label>
                <input
                  type="text"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value.replace(/\s+/g, ''))}
                  placeholder="Nhập số tài khoản nhận tiền"
                  className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 text-[14px] font-semibold tracking-wide text-slate-900 tabular-nums placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>

              {/* 3. Account Holder Name */}
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Tên chủ tài khoản
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(normalizeHolderInput(e.target.value))}
                  placeholder="VD: NGUYEN VAN A"
                  className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 text-[14px] font-semibold text-slate-900 placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>

              {/* 4. Default Toggle */}
              <label className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 py-2.5 cursor-pointer">
                <div>
                  <div className="text-[13px] font-medium text-slate-800">
                    Đặt làm tài khoản mặc định
                  </div>
                  <div className="text-[12px] text-[#64748B]">
                    Tự động dùng tài khoản này khi tạo mã VietQR cho đơn mới
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={setAsDefault}
                  onChange={(e) => setSetAsDefault(e.target.checked)}
                  className="h-4 w-4 accent-[#2E6F40] cursor-pointer"
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Lưu tài khoản</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3-Column Searchable Bank Logo Grid Picker Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[86vh] w-full max-w-[540px] flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-slate-900">
                Chọn ngân hàng / ví nhận tiền
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPickerOpen(false);
                  setBankSearch('');
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-3.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                autoFocus
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Tìm ngân hàng theo tên hoặc mã (VCB, ACB, MoMo...)"
                className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] pl-9 pr-9 text-[13px] font-medium text-slate-900 placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:bg-white focus:outline-none"
              />
              {bankSearch && (
                <button
                  type="button"
                  onClick={() => setBankSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              {filteredBanks.length === 0 ? (
                <div className="py-10 text-center text-[12px] text-[#64748B]">
                  Không tìm thấy ngân hàng khớp &ldquo;{bankSearch}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 pb-2">
                  {filteredBanks.map((bank) => {
                    const isSelected = selectedBankKey === bank.key;
                    return (
                      <button
                        key={bank.key}
                        type="button"
                        onClick={() => {
                          setSelectedBankKey(bank.key);
                          setPickerOpen(false);
                          setBankSearch('');
                        }}
                        className={`flex flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[1.5px] border-[#2E6F40] bg-[#E8F5E9]'
                            : 'border-[#E2E8F0] bg-white hover:border-[#2E6F40]/50 hover:bg-[#F5F7F6]'
                        }`}
                      >
                        <BankLogo bank={bank} variant="grid" />
                        <span
                          className={`max-w-full truncate text-[12px] font-semibold ${
                            isSelected ? 'text-[#2E6F40]' : 'text-slate-900'
                          }`}
                        >
                          {bank.bankName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
