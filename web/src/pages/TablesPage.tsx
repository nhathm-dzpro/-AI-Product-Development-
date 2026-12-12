import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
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
  Plus,
  ShoppingCart,
  Printer,
  Download,
  RotateCcw,
  Copy,
  Check,
  Search,
  Minus,
  CalendarClock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  bankAccountService,
  orderService,
  paymentService,
  productService,
  tableService,
} from '../services';
import type {
  BackendInvoice,
  BackendOrder,
  BackendProduct,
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

interface PosCartItem {
  product: BackendProduct;
  quantity: number;
  note: string;
}

const GUEST_WEB_BASE_URL = (
  (import.meta.env.VITE_GUEST_WEB_URL as string | undefined) || 'http://localhost:8081'
).replace(/\/$/, '');

function buildGuestOrderUrl(table: TableItem): string {
  return `${GUEST_WEB_BASE_URL}/order/${encodeURIComponent(table.tableNumber)}?token=${encodeURIComponent(
    table.qrToken
  )}`;
}

function buildQrImageUrl(data: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(
    data
  )}`;
}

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
    cardBorder: 'border-amber-400 bg-amber-50/40',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    dot: 'bg-amber-500',
  },
};

export function TablesPage() {
  const { isAdmin } = useAuth();
  const [tables, setTables] = useState<TableItem[]>([]);
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [filter, setFilter] = useState<TableFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageBanner, setPageBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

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
  const [statusBusy, setStatusBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [paidInvoice, setPaidInvoice] = useState<BackendInvoice | null>(null);

  // Add Table Modal state (ADMIN)
  const [addTableOpen, setAddTableOpen] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState('');
  const [addingTable, setAddingTable] = useState(false);

  // Table QR Print / Reset Modal state
  const [qrModalTableId, setQrModalTableId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmResetQr, setConfirmResetQr] = useState(false);
  const [resettingQr, setResettingQr] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);

  // POS Create Order Modal state
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [posTableId, setPosTableId] = useState<string>(''); // '' = Mang về
  const [posPaymentMethod, setPosPaymentMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [posSearch, setPosSearch] = useState('');
  const [posCart, setPosCart] = useState<PosCartItem[]>([]);
  const [submittingPos, setSubmittingPos] = useState(false);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [tablesRes, ordersRes, banksRes, prodsRes] = await Promise.all([
        tableService.list(),
        orderService.list({ limit: 100 }),
        bankAccountService.list().catch(() => [] as BankAccountItem[]),
        productService.list().catch(() => [] as BackendProduct[]),
      ]);
      setTables(tablesRes);
      setOrders(ordersRes.orders);
      setBankAccounts(banksRes);
      setProducts(prodsRes);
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

  // Active takeaway orders (tableId === null, not PAID/CANCELLED)
  const activeTakeawayOrders = useMemo(
    () => orders.filter((o) => !o.tableId && o.status !== 'PAID' && o.status !== 'CANCELLED'),
    [orders]
  );

  const filteredTables = useMemo(() => {
    if (filter === 'ALL') return tables;
    return tables.filter((t) => t.status === filter);
  }, [tables, filter]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) ?? null,
    [tables, selectedTableId]
  );

  const qrModalTable = useMemo(
    () => tables.find((t) => t.id === qrModalTableId) ?? null,
    [tables, qrModalTableId]
  );

  const tableActiveOrders = useMemo(
    () => (selectedTable ? activeOrdersByTable.get(selectedTable.id) ?? [] : []),
    [selectedTable, activeOrdersByTable]
  );

  const currentOrder = useMemo(() => {
    if (selectedTable) {
      if (!tableActiveOrders.length) return null;
      if (selectedOrderId) {
        const found = tableActiveOrders.find((o) => o.id === selectedOrderId);
        if (found) return found;
      }
      return tableActiveOrders[0];
    }
    if (selectedOrderId) {
      return activeTakeawayOrders.find((o) => o.id === selectedOrderId) ?? null;
    }
    return null;
  }, [selectedTable, tableActiveOrders, selectedOrderId, activeTakeawayOrders]);

  const drawerOpen = Boolean(selectedTable || (!selectedTable && currentOrder));

  useEffect(() => {
    if (!selectedBankId && bankAccounts.length > 0) {
      const def = bankAccounts.find((b) => b.isDefault) ?? bankAccounts[0];
      setSelectedBankId(def.id);
    }
  }, [bankAccounts, selectedBankId]);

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

  function openTakeawayDrawer(order: BackendOrder) {
    setSelectedTableId(null);
    setSelectedOrderId(order.id);
    setPaymentMethod('QR_TRANSFER');
    setConfirmPay(false);
    setFeedback(null);
    setPaidInvoice(null);
  }

  function closeDrawer() {
    if (actionBusy || statusBusy) return;
    setSelectedTableId(null);
    setSelectedOrderId(null);
    setConfirmPay(false);
    setFeedback(null);
    setPaidInvoice(null);
  }

  function openPosModal(prefillTableId = '') {
    setPosTableId(prefillTableId);
    setPosPaymentMethod('CASH');
    setPosSearch('');
    setPosCart([]);
    setPosModalOpen(true);
  }

  function addProductToPosCart(product: BackendProduct) {
    setPosCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1, note: '' }];
    });
  }

  function updatePosCartQty(productId: string, delta: number) {
    setPosCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function updatePosCartNote(productId: string, note: string) {
    setPosCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, note } : item))
    );
  }

  const posFilteredProducts = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status !== 'AVAILABLE') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.category?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, posSearch]);

  const posTotalAmount = useMemo(
    () =>
      posCart.reduce(
        (sum, item) => sum + Number(item.product.sellingPrice) * item.quantity,
        0
      ),
    [posCart]
  );

  async function handleSubmitPosOrder() {
    if (posCart.length === 0) return;
    setSubmittingPos(true);
    setPageBanner(null);
    try {
      const created = await orderService.create({
        ...(posTableId ? { tableId: posTableId } : {}),
        paymentMethod: posPaymentMethod,
        items: posCart.map((c) => ({
          productId: c.product.id,
          quantity: c.quantity,
          ...(c.note.trim() ? { note: c.note.trim() } : {}),
        })),
      });
      setPosModalOpen(false);
      setPosCart([]);
      setPageBanner({
        type: 'success',
        text: `Đã tạo đơn #${created.id.slice(-6).toUpperCase()} (${
          created.table?.tableNumber ?? 'Khách mang về'
        }) thành công.`,
      });
      await loadAll(true);
      if (created.tableId) {
        setSelectedTableId(created.tableId);
        setSelectedOrderId(created.id);
      } else {
        setSelectedTableId(null);
        setSelectedOrderId(created.id);
      }
      setFeedback(null);
      setPaidInvoice(null);
    } catch (err) {
      setPageBanner({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể tạo đơn hàng tại quầy.'),
      });
    } finally {
      setSubmittingPos(false);
    }
  }

  async function handleCreateTable(e: FormEvent) {
    e.preventDefault();
    const trimmed = newTableNumber.trim();
    if (!trimmed) return;
    setAddingTable(true);
    setPageBanner(null);
    try {
      const created = await tableService.create(trimmed);
      setAddTableOpen(false);
      setNewTableNumber('');
      setPageBanner({ type: 'success', text: `Đã thêm bàn "${created.tableNumber}" thành công.` });
      await loadAll(true);
    } catch (err) {
      setPageBanner({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể tạo bàn mới.'),
      });
    } finally {
      setAddingTable(false);
    }
  }

  async function handleChangeTableStatus(
    table: TableItem,
    nextStatus: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED'
  ) {
    if (table.status === nextStatus) return;
    setStatusBusy(true);
    setFeedback(null);
    try {
      await tableService.updateStatus(table.id, nextStatus);
      setFeedback({
        type: 'success',
        text: `Đã chuyển ${table.tableNumber} sang trạng thái "${TABLE_STATUS_UI[nextStatus].label}".`,
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể cập nhật trạng thái bàn.'),
      });
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleResetQrToken(table: TableItem) {
    setResettingQr(true);
    setPageBanner(null);
    try {
      await tableService.resetQr(table.id);
      setConfirmResetQr(false);
      setPageBanner({
        type: 'success',
        text: `Đã cấp lại mã QR token mới cho ${table.tableNumber}. Mã QR cũ đã bị vô hiệu hóa.`,
      });
      await loadAll(true);
    } catch (err) {
      setPageBanner({
        type: 'error',
        text: extractErrorMessage(err, 'Không thể tạo lại mã QR.'),
      });
    } finally {
      setResettingQr(false);
    }
  }

  async function handleDownloadQrImage(table: TableItem) {
    const qrUrl = buildQrImageUrl(buildGuestOrderUrl(table));
    setDownloadingQr(true);
    try {
      const res = await fetch(qrUrl);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `QR-${table.tableNumber.replace(/\s+/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
    } catch {
      window.open(qrUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingQr(false);
    }
  }

  function handlePrintQr(table: TableItem) {
    const guestUrl = buildGuestOrderUrl(table);
    const qrUrl = buildQrImageUrl(guestUrl);
    const win = window.open('', '_blank', 'width=480,height=640');
    if (!win) return;
    win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>In mã QR — ${table.tableNumber}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #fff; color: #0f172a; }
    .card { border: 2px solid #E85D2A; border-radius: 20px; padding: 28px 32px; text-align: center; width: 320px; }
    .brand { font-size: 20px; font-weight: 800; color: #E85D2A; margin-bottom: 4px; }
    .table { font-size: 26px; font-weight: 800; margin: 4px 0 16px; }
    img { width: 240px; height: 240px; border: 1px solid #E2E8F0; border-radius: 12px; padding: 8px; }
    .hint { margin-top: 14px; font-size: 13px; color: #475569; line-height: 1.5; }
    .token { margin-top: 8px; font-size: 11px; color: #94A3B8; font-family: monospace; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">ALNrestaurant</div>
    <div class="table">${table.tableNumber}</div>
    <img src="${qrUrl}" alt="QR ${table.tableNumber}" onload="window.print();" />
    <div class="hint">Quét mã QR bằng camera điện thoại để xem thực đơn và gọi món trực tiếp tại bàn</div>
    <div class="token">${table.qrToken}</div>
  </div>
</body>
</html>`);
    win.document.close();
  }

  async function handleCopyGuestUrl(table: TableItem) {
    try {
      await navigator.clipboard.writeText(buildGuestOrderUrl(table));
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore
    }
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
        text: `Đã xác nhận thanh toán thành công! Hóa đơn ${invoice.invoiceNumber} đã được lập${
          currentOrder.tableId ? ' và bàn đã trả về trạng thái trống' : ''
        }.`,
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
              { key: 'RESERVED', label: `Đã đặt trước (${reservedCount})` },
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openPosModal('')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85D2A] px-4 py-2 text-[13px] font-bold text-white shadow-sm hover:bg-[#C9491B] cursor-pointer"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Tạo đơn mới</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setNewTableNumber('');
                setAddTableOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E85D2A] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#E85D2A] hover:bg-[#FFF8F5] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm bàn mới</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadAll(false)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {pageBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] font-medium ${
            pageBanner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {pageBanner.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{pageBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setPageBanner(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Active Takeaway Orders Strip (if any) */}
      {activeTakeawayOrders.length > 0 && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-bold text-[#0F172A]">
              Đơn mang về đang xử lý ({activeTakeawayOrders.length})
            </h2>
            <span className="text-[12px] text-[#64748B]">Bấm để xem món &amp; thu tiền</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {activeTakeawayOrders.map((o) => {
              const st = ORDER_STATUS_META[o.status];
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => openTakeawayDrawer(o)}
                  className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-left transition-colors hover:border-[#E85D2A] hover:bg-[#FFF8F5] cursor-pointer"
                >
                  <div>
                    <div className="text-[13px] font-bold text-[#0F172A]">
                      Mang về #{o.id.slice(-6).toUpperCase()}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {o.items.reduce((s, i) => s + i.quantity, 0)} món ·{' '}
                      <strong className="text-[#E85D2A]">{formatVND(o.finalAmount)}</strong>
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${st.bg} ${st.text}`}
                  >
                    {st.label}
                  </span>
                </button>
              );
            })}
          </div>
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
              <div
                key={table.id}
                role="button"
                tabIndex={0}
                onClick={() => openTableDrawer(table)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') openTableDrawer(table);
                }}
                className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 text-left transition-all cursor-pointer ${
                  ui.cardBorder
                } ${isSelected ? 'ring-2 ring-[#E85D2A]' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[17px] font-bold text-[#0F172A]">{table.tableNumber}</div>
                    <div className="mt-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${ui.badgeBg} ${ui.badgeText}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${ui.dot}`} />
                        {ui.label}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Xem / In mã QR bàn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQrModalTableId(table.id);
                        setConfirmResetQr(false);
                        setCopiedUrl(false);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] transition-colors hover:border-[#E85D2A] hover:bg-[#FFF8F5] hover:text-[#E85D2A] cursor-pointer"
                    >
                      <QrCode className="h-4 w-4" />
                    </button>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                      {table.status === 'RESERVED' ? (
                        <CalendarClock className="h-4 w-4 text-amber-600" />
                      ) : (
                        <Users className="h-4 w-4" />
                      )}
                    </div>
                  </div>
                </div>

                {activeList.length > 0 ? (
                  <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-3.5">
                    <div className="flex items-center justify-between text-[12px] text-[#64748B]">
                      <span>
                        {activeList.length} đơn · {totalItems} món
                      </span>
                      <span className="text-[15px] font-bold text-[#0F172A]">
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
                  <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-3.5 text-[12px] text-[#64748B]">
                    <span>
                      {table.status === 'RESERVED'
                        ? 'Đã giữ chỗ cho khách đặt bàn'
                        : 'Sẵn sàng đón khách'}
                    </span>
                    <span className="font-semibold text-[#334155] group-hover:text-[#E85D2A]">
                      Chi tiết →
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Right Slide-Over Checkout & Table Management Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45">
          <div className="flex-1" onClick={closeDrawer} />
          <div className="flex h-full w-full max-w-[540px] flex-col bg-[#F8FAFC] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-6 py-4">
              <div>
                <h2 className="text-[18px] font-bold text-[#0F172A]">
                  {selectedTable
                    ? `${selectedTable.tableNumber} — Thu ngân`
                    : `Đơn mang về #${currentOrder?.id.slice(-6).toUpperCase()}`}
                </h2>
                <p className="text-[12px] text-[#64748B]">
                  {selectedTable
                    ? tableActiveOrders.length > 0
                      ? `${tableActiveOrders.length} đơn đang hoạt động`
                      : `Trạng thái: ${TABLE_STATUS_UI[selectedTable.status].label}`
                    : 'Đơn khách mang về tại quầy'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedTable && (
                  <button
                    type="button"
                    onClick={() => {
                      setQrModalTableId(selectedTable.id);
                      setConfirmResetQr(false);
                      setCopiedUrl(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Xem / In QR</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="rounded-full border border-[#E2E8F0] p-2 text-[#334155] hover:bg-slate-100 cursor-pointer"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Table Status Switcher Bar */}
            {selectedTable && (
              <div className="border-b border-[#E2E8F0] bg-white px-6 py-3">
                <div className="mb-1.5 text-[12px] font-semibold text-[#64748B]">
                  Đổi nhanh trạng thái bàn:
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'AVAILABLE', label: 'Bàn trống' },
                      { key: 'OCCUPIED', label: 'Đang phục vụ' },
                      { key: 'RESERVED', label: 'Đã đặt trước' },
                    ] as Array<{ key: TableItem['status']; label: string }>
                  ).map((st) => {
                    const active = selectedTable.status === st.key;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        disabled={statusBusy}
                        onClick={() => void handleChangeTableStatus(selectedTable, st.key)}
                        className={`rounded-xl border py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#E85D2A] bg-[#FFF1EB] text-[#C9491B]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-slate-300'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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

              {selectedTable && tableActiveOrders.length > 1 && (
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
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF8F5] text-[#E85D2A]">
                    <ShoppingCart className="h-6 w-6" />
                  </div>
                  <div className="text-[15px] font-bold text-[#0F172A]">
                    {selectedTable?.tableNumber} hiện chưa có đơn đang phục vụ
                  </div>
                  <p className="mt-1 text-[12px] text-[#64748B]">
                    Khách có thể quét mã QR tại bàn, hoặc thu ngân tạo đơn trực tiếp ngay dưới đây.
                  </p>
                  {selectedTable && (
                    <button
                      type="button"
                      onClick={() => openPosModal(selectedTable.id)}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E85D2A] px-4 py-2.5 text-[13px] font-bold text-white hover:bg-[#C9491B] cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tạo đơn cho {selectedTable.tableNumber}</span>
                    </button>
                  )}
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
                      <span className="text-[14px] font-semibold text-[#334155]">
                        Tổng thanh toán
                      </span>
                      <span className="text-[20px] font-bold text-[#E85D2A]">
                        {formatVND(currentOrder.finalAmount)}
                      </span>
                    </div>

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
                  <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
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

                        <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                          {qrLoading ? (
                            <div className="flex h-60 items-center justify-center gap-2 text-[13px] text-[#64748B]">
                              <Loader2 className="h-5 w-5 animate-spin text-[#E85D2A]" />
                              <span>Đang tạo mã VietQR động...</span>
                            </div>
                          ) : qrError ? (
                            <div className="py-8 text-center text-[13px] text-red-600">
                              {qrError}
                            </div>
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

                    {confirmPay ? (
                      <div className="space-y-3 rounded-xl border border-[#FBD5C6] bg-[#FFF8F5] p-4">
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

      {/* Modal 1: Add New Table (ADMIN) */}
      {addTableOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-[420px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <h3 className="text-[18px] font-bold text-[#0F172A]">Thêm bàn ăn mới</h3>
              <button
                type="button"
                onClick={() => setAddTableOpen(false)}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateTable(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Tên / Số bàn
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  placeholder="VD: Bàn 6, Bàn VIP 1..."
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] font-semibold text-[#0F172A] placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[12px] text-[#64748B]">
                  Hệ thống sẽ tự động sinh mã QR token riêng cho bàn mới.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddTableOpen(false)}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-[13px] font-semibold text-[#334155] hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={addingTable}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E85D2A] px-5 py-2.5 text-[14px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
                >
                  {addingTable && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Tạo bàn</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: View / Print / Reset Table QR */}
      {qrModalTable && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-[460px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <div>
                <h3 className="text-[18px] font-bold text-[#0F172A]">
                  Mã QR đặt món — {qrModalTable.tableNumber}
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  In hoặc tải ảnh QR đặt tại bàn để khách tự quét gọi món
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalTableId(null)}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
              <div className="text-[13px] font-bold text-[#E85D2A]">ALNrestaurant</div>
              <div className="mb-3 text-[18px] font-bold text-[#0F172A]">
                {qrModalTable.tableNumber}
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xs">
                <img
                  src={buildQrImageUrl(buildGuestOrderUrl(qrModalTable))}
                  alt={`QR ${qrModalTable.tableNumber}`}
                  className="h-56 w-56 object-contain"
                />
              </div>
              <div className="mt-3 w-full truncate rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-center font-mono text-[11px] text-[#64748B]">
                {buildGuestOrderUrl(qrModalTable)}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handlePrintQr(qrModalTable)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E85D2A] py-2.5 text-[13px] font-bold text-white hover:bg-[#C9491B] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>In mã QR</span>
              </button>
              <button
                type="button"
                disabled={downloadingQr}
                onClick={() => void handleDownloadQrImage(qrModalTable)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white py-2.5 text-[13px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
              >
                {downloadingQr ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>Tải ảnh QR</span>
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyGuestUrl(qrModalTable)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 text-[12px] font-semibold text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Đã sao chép link</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Sao chép link gọi món</span>
                  </>
                )}
              </button>

              {isAdmin && !confirmResetQr && (
                <button
                  type="button"
                  onClick={() => setConfirmResetQr(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Đổi token QR</span>
                </button>
              )}
            </div>

            {isAdmin && confirmResetQr && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <div className="text-[12px] font-semibold text-amber-900">
                  Tạo lại token QR sẽ vô hiệu hóa mã QR cũ đang dán tại bàn. Tiếp tục?
                </div>
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={resettingQr}
                    onClick={() => setConfirmResetQr(false)}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-[12px] font-semibold text-[#334155] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={resettingQr}
                    onClick={() => void handleResetQrToken(qrModalTable)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#E85D2A] px-3 py-1 text-[12px] font-bold text-white hover:bg-[#C9491B] cursor-pointer"
                  >
                    {resettingQr && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>Xác nhận đổi</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal 3: Create POS Order (Counter / Table / Takeaway) */}
      {posModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] shadow-2xl">
            {/* POS Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-6 py-4">
              <div>
                <h3 className="text-[18px] font-bold text-[#0F172A]">Tạo đơn mới tại quầy (POS)</h3>
                <p className="text-[12px] text-[#64748B]">
                  Chọn bàn phục vụ hoặc khách mang về, chọn món từ thực đơn và gửi trực tiếp vào bếp
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPosModalOpen(false)}
                className="rounded-full border border-[#E2E8F0] p-2 text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* POS Body: 2 Columns */}
            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
              {/* Left: Menu Picker */}
              <div className="flex min-h-0 flex-col border-b border-[#E2E8F0] bg-white p-5 lg:col-span-7 lg:border-b-0 lg:border-r">
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="Tìm món ăn theo tên hoặc danh mục..."
                    className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex-1 overflow-y-auto pr-1">
                  {posFilteredProducts.length === 0 ? (
                    <div className="py-10 text-center text-[13px] text-[#64748B]">
                      Không có món khả dụng phù hợp.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {posFilteredProducts.map((p) => {
                        const inCart = posCart.find((c) => c.product.id === p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => addProductToPosCart(p)}
                            className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                              inCart
                                ? 'border-[#E85D2A] bg-[#FFF8F5]'
                                : 'border-[#E2E8F0] bg-white hover:border-slate-300 hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
                              {p.imageUrl && (
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-bold text-[#0F172A]">
                                {p.name}
                              </div>
                              <div className="text-[12px] font-semibold text-[#E85D2A]">
                                {formatVND(p.sellingPrice)}
                              </div>
                            </div>
                            {inCart ? (
                              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#E85D2A] px-1.5 text-[11px] font-bold text-white">
                                {inCart.quantity}
                              </span>
                            ) : (
                              <Plus className="h-4 w-4 shrink-0 text-[#64748B]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Order Cart & Submit */}
              <div className="flex min-h-0 flex-col p-5 lg:col-span-5">
                <div className="mb-4 grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      Phục vụ tại
                    </label>
                    <select
                      value={posTableId}
                      onChange={(e) => setPosTableId(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-[13px] font-semibold text-[#0F172A] focus:border-[#E85D2A] focus:outline-none"
                    >
                      <option value="">Khách mang về</option>
                      {tables.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.tableNumber} ({TABLE_STATUS_UI[t.status].label})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      Thanh toán dự kiến
                    </label>
                    <select
                      value={posPaymentMethod}
                      onChange={(e) =>
                        setPosPaymentMethod(e.target.value as 'CASH' | 'TRANSFER')
                      }
                      className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-[13px] font-semibold text-[#0F172A] focus:border-[#E85D2A] focus:outline-none"
                    >
                      <option value="CASH">Tiền mặt</option>
                      <option value="TRANSFER">Chuyển khoản QR</option>
                    </select>
                  </div>
                </div>

                {/* Cart Items */}
                <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {posCart.length === 0 ? (
                    <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white text-center text-[13px] text-[#64748B]">
                      <ShoppingCart className="mb-2 h-6 w-6 text-[#94A3B8]" />
                      <span>Chọn món bên trái để thêm vào đơn</span>
                    </div>
                  ) : (
                    posCart.map((item) => (
                      <div
                        key={item.product.id}
                        className="space-y-2 rounded-xl border border-[#E2E8F0] bg-white p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-bold text-[#0F172A]">
                              {item.product.name}
                            </div>
                            <div className="text-[12px] text-[#64748B]">
                              {formatVND(item.product.sellingPrice)} × {item.quantity} ={' '}
                              <strong className="text-[#0F172A]">
                                {formatVND(Number(item.product.sellingPrice) * item.quantity)}
                              </strong>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updatePosCartQty(item.product.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-slate-100 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-[13px] font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updatePosCartQty(item.product.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-slate-100 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updatePosCartNote(item.product.id, e.target.value)}
                          placeholder="Ghi chú bếp (VD: Ít cay, không hành...)"
                          className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-[12px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                        />
                      </div>
                    ))
                  )}
                </div>

                {/* Summary & Submit CTA */}
                <div className="mt-4 border-t border-[#E2E8F0] pt-3.5">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-[#334155]">
                      Tổng cộng ({posCart.reduce((s, c) => s + c.quantity, 0)} món)
                    </span>
                    <span className="text-[18px] font-bold text-[#E85D2A]">
                      {formatVND(posTotalAmount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={posCart.length === 0 || submittingPos}
                    onClick={() => void handleSubmitPosOrder()}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#E85D2A] text-[14px] font-bold text-white shadow-sm hover:bg-[#C9491B] disabled:opacity-50 cursor-pointer"
                  >
                    {submittingPos && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Gửi đơn vào hệ thống</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
