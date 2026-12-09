import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  X,
  QrCode,
  Banknote,
  CheckCircle2,
  ChefHat,
  Clock,
  Loader2,
  AlertCircle,
  FileSpreadsheet,
  Users,
} from 'lucide-react';
import {
  bankAccountService,
  orderService,
  paymentService,
  tableService,
} from '../services';
import type {
  BackendInvoice,
  BackendOrder,
  BankAccountItem,
  TableItem,
  VietQRPaymentInfo,
} from '../types/api';
import {
  extractErrorMessage,
  formatAccountNoGroups,
  formatDateTime,
  formatVND,
  ORDER_STATUS_META,
} from '../utils/format';
import { exportInvoiceToExcel } from '../utils/exportExcel';

type TableFilter = 'ALL' | 'OCCUPIED' | 'AVAILABLE' | 'RESERVED';

const TABLE_STATUS_UI: Record<
  TableItem['status'],
  { label: string; cardBorder: string; badgeBg: string; badgeText: string; dot: string }
> = {
  AVAILABLE: {
    label: 'Bàn trống',
    cardBorder: 'border-[#E2E8F0] hover:border-emerald-400',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    dot: 'bg-emerald-500',
  },
  OCCUPIED: {
    label: 'Đang phục vụ',
    cardBorder: 'border-[#E85D2A] bg-[#FFF8F5]/60',
    badgeBg: 'bg-[#FFF1EB]',
    badgeText: 'text-[#C9491B]',
    dot: 'bg-[#E85D2A]',
  },
  RESERVED: {
    label: 'Đã đặt trước',
    cardBorder: 'border-amber-300 bg-amber-50/40',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-700',
    dot: 'bg-amber-500',
  },
};

export function TablesPage() {
  const [tables, setTables] = useState<TableItem[]>([]);
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [filter, setFilter] = useState<TableFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected Table & Right Drawer state
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'QR_TRANSFER' | 'CASH'>('QR_TRANSFER');
  const [selectedBankId, setSelectedBankId] = useState<string | undefined>(undefined);
  const [qrInfo, setQrInfo] = useState<VietQRPaymentInfo | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);

  const [confirmPay, setConfirmPay] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [paidInvoice, setPaidInvoice] = useState<BackendInvoice | null>(null);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [tablesRes, ordersRes, banksRes] = await Promise.all([
        tableService.list(),
        orderService.list({ limit: 100 }),
        bankAccountService.list().catch(() => [] as BankAccountItem[]),
      ]);
      setTables(tablesRes);
      setOrders(ordersRes.orders);
      setBankAccounts(banksRes);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tải sơ đồ bàn và đơn hàng.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(false);
    const interval = window.setInterval(() => {
      void loadAll(true);
    }, 12000);
    return () => window.clearInterval(interval);
  }, [loadAll]);

  // Map tableId -> active (unpaid, non-cancelled) orders
  const activeOrdersByTable = useMemo(() => {
    const map = new Map<string, BackendOrder[]>();
    for (const o of orders) {
      if (!o.tableId) continue;
      if (o.status === 'PAID' || o.status === 'CANCELLED') continue;
      const list = map.get(o.tableId) ?? [];
      list.push(o);
      map.set(o.tableId, list);
    }
    return map;
  }, [orders]);

  const filteredTables = useMemo(() => {
    if (filter === 'ALL') return tables;
    return tables.filter((t) => t.status === filter);
  }, [tables, filter]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) ?? null,
    [tables, selectedTableId]
  );

  const tableActiveOrders = useMemo(
    () => (selectedTable ? activeOrdersByTable.get(selectedTable.id) ?? [] : []),
    [selectedTable, activeOrdersByTable]
  );

  const currentOrder = useMemo(() => {
    if (!tableActiveOrders.length) return null;
    if (selectedOrderId) {
      const found = tableActiveOrders.find((o) => o.id === selectedOrderId);
      if (found) return found;
    }
    return tableActiveOrders[0];
  }, [tableActiveOrders, selectedOrderId]);

  // Default bank selection
  useEffect(() => {
    if (!selectedBankId && bankAccounts.length > 0) {
      const def = bankAccounts.find((b) => b.isDefault) ?? bankAccounts[0];
      setSelectedBankId(def.id);
    }
  }, [bankAccounts, selectedBankId]);

  // Load VietQR dynamically whenever currentOrder or selectedBankId changes
  useEffect(() => {
    let active = true;
    if (!currentOrder || paymentMethod !== 'QR_TRANSFER') {
      setQrInfo(null);
      setQrError(null);
      return;
    }
    setQrLoading(true);
    setQrError(null);
    paymentService
      .getVietQR(currentOrder.id, selectedBankId)
      .then((info) => {
        if (active) setQrInfo(info);
      })
      .catch((err) => {
        if (active) setQrError(extractErrorMessage(err, 'Không thể sinh mã VietQR.'));
      })
      .finally(() => {
        if (active) setQrLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentOrder, paymentMethod, selectedBankId]);

  function openTableDrawer(table: TableItem) {
    setSelectedTableId(table.id);
    const activeList = activeOrdersByTable.get(table.id) ?? [];
    setSelectedOrderId(activeList[0]?.id ?? null);
    setPaymentMethod('QR_TRANSFER');
    setConfirmPay(false);
    setFeedback(null);
    setPaidInvoice(null);
  }

  async function handleStatusUpdate(orderId: string, nextStatus: 'CONFIRMED' | 'COMPLETED') {
    setActionBusy(true);
    setFeedback(null);
    try {
      await orderService.updateStatus(orderId, nextStatus);
      setFeedback({
        type: 'success',
        text:
          nextStatus === 'CONFIRMED'
            ? 'Đã duyệt đơn sang bếp chế biến.'
            : 'Đã hoàn tất phục vụ và tự động trừ kho nguyên liệu theo công thức.',
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Cập nhật trạng thái đơn thất bại.'),
      });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmPayment() {
    if (!currentOrder) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      const invoice = await orderService.pay(currentOrder.id, {
        paymentMethod,
        amountPaid: Number(currentOrder.finalAmount),
      });
      setPaidInvoice(invoice);
      setConfirmPay(false);
      setFeedback({
        type: 'success',
        text: `Đã xác nhận thanh toán thành công! Hóa đơn ${invoice.invoiceNumber} đã được lập và bàn đã trả về trạng thái trống.`,
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể xác nhận thanh toán.'),
      });
    } finally {
      setActionBusy(false);
    }
  }

  const occupiedCount = tables.filter((t) => t.status === 'OCCUPIED').length;
  const availableCount = tables.filter((t) => t.status === 'AVAILABLE').length;
  const reservedCount = tables.filter((t) => t.status === 'RESERVED').length;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'ALL', label: `Tất cả (${tables.length})` },
              { key: 'OCCUPIED', label: `Đang phục vụ (${occupiedCount})` },
              { key: 'AVAILABLE', label: `Bàn trống (${availableCount})` },
              ...(reservedCount > 0 ? [{ key: 'RESERVED', label: `Đặt trước (${reservedCount})` }] : []),
            ] as Array<{ key: TableFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                filter === tab.key
                  ? 'bg-[#E85D2A] text-white'
                  : 'bg-[#F8FAFC] text-[#334155] hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadAll(false)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Tables Grid */}
      {loading && tables.length === 0 ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center gap-2 text-[14px] text-[#64748B]">
            <Loader2 className="h-5 w-5 animate-spin text-[#E85D2A]" />
            <span>Đang tải sơ đồ bàn...</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTables.map((table) => {
            const ui = TABLE_STATUS_UI[table.status] ?? TABLE_STATUS_UI.AVAILABLE;
            const activeList = activeOrdersByTable.get(table.id) ?? [];
            const totalDue = activeList.reduce((sum, o) => sum + Number(o.finalAmount), 0);
            const totalItems = activeList.reduce(
              (sum, o) => sum + o.items.reduce((s, it) => s + it.quantity, 0),
              0
            );
            const hasAwaiting = activeList.some((o) => o.paymentStatus === 'AWAITING_CONFIRMATION');
            const isSelected = selectedTableId === table.id;

            return (
              <button
                key={table.id}
                type="button"
                onClick={() => openTableDrawer(table)}
                className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 text-left transition-all cursor-pointer ${
                  ui.cardBorder
                } ${isSelected ? 'ring-2 ring-[#E85D2A]' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[17px] font-bold text-[#0F172A]">{table.tableNumber}</div>
                    <div className="mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 ${ui.badgeBg} ${ui.badgeText}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${ui.dot}`} />
                        {ui.label}
                      </span>
                    </div>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] group-hover:text-[#E85D2A]">
                    <Users className="h-5 w-5" />
                  </div>
                </div>

                {activeList.length > 0 ? (
                  <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-3.5">
                    <div className="flex items-center justify-between text-[12px] text-[#64748B]">
                      <span>{activeList.length} đơn · {totalItems} món</span>
                      <span className="font-bold text-[#0F172A] text-[15px]">
                        {formatVND(totalDue)}
                      </span>
                    </div>
                    {hasAwaiting && (
                      <div className="rounded-lg bg-amber-100 px-2.5 py-1 text-[12px] font-semibold text-amber-800">
                        Khách báo đã chuyển khoản — Chờ duyệt
                      </div>
                    )}
                    <div className="text-[12px] font-semibold text-[#E85D2A]">
                      Bấm để xem đơn &amp; thanh toán →
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 border-t border-[#E2E8F0] pt-3.5 text-[12px] text-[#64748B]">
                    Sẵn sàng đón khách · Mã QR: <span className="font-mono">{table.qrToken}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Right Slide-Over Checkout & Order Drawer */}
      {selectedTable && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45">
          <div
            className="flex-1"
            onClick={() => {
              if (!actionBusy) setSelectedTableId(null);
            }}
          />
          <div className="flex h-full w-full max-w-[520px] flex-col bg-[#F8FAFC] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-6 py-4">
              <div>
                <h2 className="text-[18px] font-bold text-[#0F172A]">
                  {selectedTable.tableNumber} — Thu ngân
                </h2>
                <p className="text-[12px] text-[#64748B]">
                  {tableActiveOrders.length > 0
                    ? `${tableActiveOrders.length} đơn đang hoạt động`
                    : 'Bàn hiện đang trống'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTableId(null)}
                className="rounded-full border border-[#E2E8F0] p-2 text-[#334155] hover:bg-slate-100 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {feedback && (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px] font-medium ${
                    feedback.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <div className="flex-1">
                    <p>{feedback.text}</p>
                    {paidInvoice && (
                      <button
                        type="button"
                        onClick={() => exportInvoiceToExcel(paidInvoice)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        <span>Tải hóa đơn {paidInvoice.invoiceNumber}.xlsx</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Order Selector if multiple active orders on table */}
              {tableActiveOrders.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {tableActiveOrders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(o.id);
                        setConfirmPay(false);
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-[12px] font-semibold cursor-pointer ${
                        currentOrder?.id === o.id
                          ? 'border-[#E85D2A] bg-[#FFF1EB] text-[#C9491B]'
                          : 'border-[#E2E8F0] bg-white text-[#334155]'
                      }`}
                    >
                      Đơn #{o.id.slice(-6).toUpperCase()} · {formatVND(o.finalAmount)}
                    </button>
                  ))}
                </div>
              )}

              {!currentOrder ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div className="text-[15px] font-bold text-[#0F172A]">
                    {selectedTable.tableNumber} hiện không có đơn chờ thanh toán
                  </div>
                  <p className="mt-1 text-[12px] text-[#64748B]">
                    Khi khách quét QR tại bàn và gửi đơn, danh sách món và mã VietQR sẽ hiển thị
                    tại đây.
                  </p>
                </div>
              ) : (
                <>
                  {/* Order Summary & Kitchen Progress */}
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
                      <div>
                        <div className="text-[15px] font-bold text-[#0F172A]">
                          Đơn #{currentOrder.id.slice(-6).toUpperCase()}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[12px] text-[#64748B]">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{formatDateTime(currentOrder.createdAt)}</span>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${
                          ORDER_STATUS_META[currentOrder.status].bg
                        } ${ORDER_STATUS_META[currentOrder.status].text}`}
                      >
                        {ORDER_STATUS_META[currentOrder.status].label}
                      </span>
                    </div>

                    {/* Items */}
                    <div className="divide-y divide-slate-100 py-2">
                      {currentOrder.items.map((item) => (
                        <div key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold text-[#0F172A]">
                              <span className="mr-1.5 text-[#E85D2A]">{item.quantity}×</span>
                              {item.product?.name ?? 'Món ăn'}
                            </div>
                            {item.note && (
                              <div className="mt-0.5 text-[12px] text-[#64748B]">
                                Ghi chú: {item.note}
                              </div>
                            )}
                          </div>
                          <div className="shrink-0 text-[14px] font-bold text-[#0F172A]">
                            {formatVND(item.subtotal)}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-[#E2E8F0] pt-3.5">
                      <span className="text-[14px] font-semibold text-[#334155]">Tổng thanh toán</span>
                      <span className="text-[20px] font-bold text-[#E85D2A]">
                        {formatVND(currentOrder.finalAmount)}
                      </span>
                    </div>

                    {/* Kitchen Step Buttons */}
                    {(currentOrder.status === 'PENDING' || currentOrder.status === 'CONFIRMED') && (
                      <div className="mt-4 flex gap-2">
                        {currentOrder.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleStatusUpdate(currentOrder.id, 'CONFIRMED')}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-[13px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
                          >
                            <ChefHat className="h-4 w-4" />
                            <span>Duyệt chế biến</span>
                          </button>
                        )}
                        {currentOrder.status === 'CONFIRMED' && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleStatusUpdate(currentOrder.id, 'COMPLETED')}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#FBD5C6] bg-[#FFF8F5] py-2.5 text-[13px] font-semibold text-[#C9491B] hover:bg-[#FFF1EB] disabled:opacity-60 cursor-pointer"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Hoàn tất món &amp; Trừ kho BOM</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Payment Method & VietQR Card */}
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                    <div className="text-[15px] font-bold text-[#0F172A]">
                      Phương thức thanh toán
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('QR_TRANSFER');
                          setConfirmPay(false);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                          paymentMethod === 'QR_TRANSFER'
                            ? 'border-[#E85D2A] bg-[#FFF8F5] text-[#E85D2A]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                        }`}
                      >
                        <QrCode className="h-4 w-4" />
                        <span>VietQR / MoMo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('CASH');
                          setConfirmPay(false);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                          paymentMethod === 'CASH'
                            ? 'border-[#E85D2A] bg-[#FFF8F5] text-[#E85D2A]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                        }`}
                      >
                        <Banknote className="h-4 w-4" />
                        <span>Tiền mặt</span>
                      </button>
                    </div>

                    {paymentMethod === 'QR_TRANSFER' && (
                      <div className="space-y-3">
                        {/* Quick Bank Switcher if >= 2 accounts */}
                        {bankAccounts.length > 1 && (
                          <div>
                            <div className="mb-1.5 text-[12px] font-semibold text-[#334155]">
                              Chọn tài khoản nhận tiền:
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {bankAccounts.map((acc) => {
                                const active = selectedBankId === acc.id;
                                return (
                                  <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() => setSelectedBankId(acc.id)}
                                    className={`rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                                      active
                                        ? 'border-[#E85D2A] bg-[#FFF1EB] text-[#C9491B]'
                                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-slate-300'
                                    }`}
                                  >
                                    {acc.bankName} · {acc.accountNo.slice(-4)}
                                    {acc.isDefault ? ' (Mặc định)' : ''}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* VietQR Display */}
                        <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                          {qrLoading ? (
                            <div className="flex h-60 items-center justify-center gap-2 text-[13px] text-[#64748B]">
                              <Loader2 className="h-5 w-5 animate-spin text-[#E85D2A]" />
                              <span>Đang tạo mã VietQR động...</span>
                            </div>
                          ) : qrError ? (
                            <div className="py-8 text-center text-[13px] text-red-600">{qrError}</div>
                          ) : qrInfo ? (
                            <>
                              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-2">
                                <img
                                  src={qrInfo.qrUrl}
                                  alt="Mã VietQR thanh toán"
                                  className="h-60 w-60 object-contain"
                                />
                              </div>
                              <div className="mt-3 text-center">
                                <div className="text-[18px] font-bold text-[#E85D2A]">
                                  {formatVND(qrInfo.amount)}
                                </div>
                                <div className="mt-1 text-[13px] font-semibold text-[#0F172A]">
                                  {qrInfo.bankName || qrInfo.bankId} ·{' '}
                                  {formatAccountNoGroups(qrInfo.accountNo)}
                                </div>
                                <div className="text-[12px] font-medium text-[#64748B]">
                                  Chủ TK: {qrInfo.accountName}
                                </div>
                              </div>
                            </>
                          ) : null}
                        </div>
                      </div>
                    )}

                    {/* Manual Cashier Confirmation */}
                    {confirmPay ? (
                      <div className="rounded-xl border border-[#FBD5C6] bg-[#FFF8F5] p-4 space-y-3">
                        <div className="text-[13px] font-semibold text-[#0F172A]">
                          Bạn đã kiểm tra nhận đủ{' '}
                          <span className="text-[#E85D2A]">
                            {formatVND(currentOrder.finalAmount)}
                          </span>{' '}
                          ({paymentMethod === 'QR_TRANSFER' ? 'Chuyển khoản QR / MoMo' : 'Tiền mặt'}
                          ) chưa?
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => setConfirmPay(false)}
                            className="flex-1 rounded-xl border border-[#E2E8F0] bg-white py-2.5 text-[13px] font-semibold text-[#334155] hover:bg-slate-50 cursor-pointer"
                          >
                            Kiểm tra lại
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleConfirmPayment()}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E85D2A] py-2.5 text-[13px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
                          >
                            {actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                            <span>Đồng ý chốt đơn</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setConfirmPay(true)}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E85D2A] text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Xác nhận đã nhận tiền &amp; Thanh toán</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
