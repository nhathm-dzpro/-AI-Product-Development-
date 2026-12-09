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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { bankAccountService } from '../services';
import type { BankAccountItem } from '../types/api';
import { findBankMeta, VIETNAM_BANKS } from '../utils/banks';
import {
  extractErrorMessage,
  formatAccountNoGroups,
  normalizeHolderInput,
} from '../utils/format';
import { BankLogo } from '../components/BankLogo';

export function SettingsPage() {
  const { isAdmin } = useAuth();
  const [accounts, setAccounts] = useState<BankAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add Bank Account Form state
  const [selectedBankKey, setSelectedBankKey] = useState<string>('MB');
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
    if (!isAdmin) return;
    setActionId(acc.id);
    setFeedback(null);
    try {
      await bankAccountService.setDefault(acc.id);
      setFeedback({
        type: 'success',
        text: `Đã đặt ${acc.bankName} (${acc.accountNo}) làm tài khoản mặc định.`,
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
    <div className="space-y-6">
      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-800">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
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
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Saved Bank Accounts */}
        <div className={isAdmin ? 'space-y-4 xl:col-span-7' : 'space-y-4 xl:col-span-12'}>
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-bold text-[#0F172A]">Tài khoản đã lưu</h2>
            <span className="rounded-full bg-[#FFF1EB] px-2.5 py-0.5 text-[12px] font-semibold text-[#C9491B]">
              {accounts.length}
            </span>
          </div>

          {loading && accounts.length === 0 ? (
            <div className="flex min-h-[120px] items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white">
              <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#E85D2A]" />
                <span>Đang tải danh sách tài khoản...</span>
              </div>
            </div>
          ) : accounts.length === 0 ? (
            <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center">
              <CreditCard className="h-6 w-6 text-[#94A3B8]" />
              <p className="text-[13px] text-[#64748B]">
                Chưa có tài khoản nhận tiền nào trong cơ sở dữ liệu.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map((acc) => {
                const meta = findBankMeta(acc.bankId);
                const isBusy = actionId === acc.id;
                const isConfirmingDel = confirmDeleteId === acc.id;

                return (
                  <div
                    key={acc.id}
                    className={`rounded-2xl border bg-white p-4 transition-colors ${
                      acc.isDefault ? 'border-[#E85D2A] border-[1.5px]' : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <BankLogo bank={meta} variant="boxed" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-bold text-[#0F172A]">
                            {acc.bankName}
                          </span>
                          {acc.isDefault && (
                            <span className="rounded-full bg-[#E85D2A] px-2.5 py-0.5 text-[12px] font-semibold text-white">
                              Mặc định
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[15px] font-bold tracking-wide text-[#0F172A]">
                          {formatAccountNoGroups(acc.accountNo)}
                        </div>
                        <div className="text-[13px] font-semibold text-[#334155]">
                          {acc.accountName}
                        </div>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="mt-3.5 border-t border-slate-100 pt-3">
                        {isConfirmingDel ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] font-semibold text-red-700">
                              Xóa tài khoản này khỏi hệ thống?
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:bg-slate-100 cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDelete(acc)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-red-700 cursor-pointer"
                              >
                                {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                <span>Xóa</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            {!acc.isDefault ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSetDefault(acc)}
                                className="rounded-xl bg-[#FFF1EB] px-3 py-1.5 text-[12px] font-semibold text-[#C9491B] hover:bg-[#FFE3D6] cursor-pointer"
                              >
                                {isBusy ? 'Đang cập nhật...' : 'Đặt mặc định'}
                              </button>
                            ) : (
                              <span className="text-[12px] font-semibold text-emerald-700">
                                Đang sử dụng cho VietQR
                              </span>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(acc.id)}
                              className="rounded-xl bg-red-50 px-3 py-1.5 text-[12px] font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
                            >
                              Xóa
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Add New Bank Account Form (ADMIN only) */}
        {isAdmin && (
          <div className="xl:col-span-5">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <div className="mb-5">
                <h2 className="text-[16px] font-bold text-[#0F172A]">Thêm tài khoản mới</h2>
                <p className="mt-0.5 text-[12px] text-[#64748B]">
                  Chọn ngân hàng hoặc ví điện tử và nhập thông tin nhận tiền chuyển khoản
                </p>
              </div>

              <form onSubmit={(e) => void handleAddAccount(e)} className="space-y-4">
                {/* 1. Bank Selector */}
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                    Ngân hàng / Ví nhận tiền
                  </label>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="flex w-full items-center gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left transition-colors hover:border-[#E85D2A] cursor-pointer"
                  >
                    <BankLogo bank={selectedBank} variant="boxed" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-bold text-[#0F172A]">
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
                  <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                    Số tài khoản
                  </label>
                  <input
                    type="text"
                    value={accountNo}
                    onChange={(e) => setAccountNo(e.target.value.replace(/\s+/g, ''))}
                    placeholder="Nhập số tài khoản nhận tiền"
                    className={`h-12 w-full rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] tracking-wide text-[#0F172A] placeholder:font-medium placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none ${
                      accountNo ? 'font-bold' : 'font-medium'
                    }`}
                  />
                </div>

                {/* 3. Account Holder Name */}
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                    Tên chủ tài khoản
                  </label>
                  <input
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(normalizeHolderInput(e.target.value))}
                    placeholder="VD: NGUYEN VAN A"
                    className={`h-12 w-full rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] text-[#0F172A] placeholder:font-medium placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none ${
                      accountName ? 'font-bold' : 'font-medium'
                    }`}
                  />
                </div>

                {/* 4. Default Toggle */}
                <label className="flex items-center justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 cursor-pointer">
                  <div>
                    <div className="text-[13px] font-semibold text-[#334155]">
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
                    className="h-5 w-5 accent-[#E85D2A] cursor-pointer"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#E85D2A] text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Lưu tài khoản</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* 3-Column Searchable Bank Picker Modal (No manual BIN entry) */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[86vh] w-full max-w-[540px] flex-col rounded-[20px] border border-[#E2E8F0] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-[#0F172A]">
                Chọn ngân hàng / ví nhận tiền
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPickerOpen(false);
                  setBankSearch('');
                }}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-3.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                autoFocus
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Tìm ngân hàng theo tên hoặc mã (MB, VCB, MoMo...)"
                className={`h-11 w-full rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-9 text-[15px] text-[#0F172A] placeholder:font-medium placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none ${
                  bankSearch ? 'font-bold' : 'font-medium'
                }`}
              />
              {bankSearch && (
                <button
                  type="button"
                  onClick={() => setBankSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#334155] cursor-pointer"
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
                        className={`flex flex-col items-center justify-center gap-2 rounded-[14px] border px-2 py-3.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#E85D2A] border-[1.5px] bg-[#FFF8F5]'
                            : 'border-[#E2E8F0] bg-white hover:border-slate-300 hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <BankLogo bank={bank} variant="grid" />
                        <span
                          className={`truncate max-w-full text-[12px] font-semibold ${
                            isSelected ? 'text-[#C9491B]' : 'text-[#0F172A]'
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
