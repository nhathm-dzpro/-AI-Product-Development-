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
  Armchair,
  UtensilsCrossed,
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
  formatVND,
  ORDER_STATUS_META,
} from '../utils/format';
import { exportInvoiceToExcel } from '../utils/exportExcel';

type TableFilter = 'ALL' | 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';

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
  {
    label: string;
    cardBg: string;
    iconWrap: string;
    badgeBg: string;
    badgeText: string;
    dot: string;
  }
> = {
  AVAILABLE: {
    label: 'Trống',
    cardBg: 'bg-white border-[#E2E8F0] hover:border-[#2E6F40]/50',
    iconWrap: 'bg-[#DCFCE7] text-[#15803D]',
    badgeBg: 'bg-[#DCFCE7]',
    badgeText: 'text-[#15803D]',
    dot: 'bg-[#15803D]',
  },
  OCCUPIED: {
    label: 'Có khách',
    cardBg: 'bg-white border-[#BFDBFE] hover:border-[#2E6F40]/60',
    iconWrap: 'bg-[#DBEAFE] text-[#1D4ED8]',
    badgeBg: 'bg-[#DBEAFE]',
    badgeText: 'text-[#1D4ED8]',
    dot: 'bg-[#1D4ED8]',
  },
  RESERVED: {
    label: 'Đã đặt',
    cardBg: 'bg-white border-[#FDE68A] hover:border-[#2E6F40]/60',
    iconWrap: 'bg-[#FEF3C7] text-[#B45309]',
    badgeBg: 'bg-[#FEF3C7]',
    badgeText: 'text-[#B45309]',
    dot: 'bg-[#B45309]',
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

  // Selected Table / Takeaway & Right Checkout Panel state
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [hasAutoSelected, setHasAutoSelected] = useState(false);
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

  // Auto-select first occupied table (or first table) so the right checkout panel is immediately ready
  useEffect(() => {
    if (!hasAutoSelected && tables.length > 0 && !selectedTableId && !selectedOrderId) {
      const firstOccupied =
        tables.find((t) => (activeOrdersByTable.get(t.id)?.length ?? 0) > 0) ??
        tables.find((t) => t.status === 'OCCUPIED') ??
        tables[0];
      if (firstOccupied) {
        setSelectedTableId(firstOccupied.id);
        const activeList = activeOrdersByTable.get(firstOccupied.id) ?? [];
        setSelectedOrderId(activeList[0]?.id ?? null);
        setHasAutoSelected(true);
      }
    }
  }, [tables, activeOrdersByTable, hasAutoSelected, selectedTableId, selectedOrderId]);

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

  function selectTable(table: TableItem) {
    setSelectedTableId(table.id);
    const activeList = activeOrdersByTable.get(table.id) ?? [];
    setSelectedOrderId(activeList[0]?.id ?? null);
    setPaymentMethod('QR_TRANSFER');
    setConfirmPay(false);
    setFeedback(null);
    setPaidInvoice(null);
  }

  function selectTakeawayOrder(order: BackendOrder) {
    setSelectedTableId(null);
    setSelectedOrderId(order.id);
    setPaymentMethod('QR_TRANSFER');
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
    .card { border: 2px solid #2E6F40; border-radius: 16px; padding: 28px 32px; text-align: center; width: 320px; }
    .brand { font-size: 20px; font-weight: 800; color: #1B3B2B; margin-bottom: 4px; }
    .table { font-size: 26px; font-weight: 800; margin: 4px 0 16px; color: #2E6F40; }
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
    <div className="space-y-4">
      {/* Page Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold text-slate-900">Sơ đồ bàn &amp; Thu ngân</h1>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Quản lý trạng thái bàn, duyệt chế biến và xác nhận thanh toán VietQR động
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openPosModal(selectedTable?.id ?? '')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-3.5 py-2 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#245833] cursor-pointer"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Tạo đơn POS</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setNewTableNumber('');
                setAddTableOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E6F40] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#2E6F40] transition-colors hover:bg-[#E8F5E9] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm bàn</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadAll(false)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-slate-700 transition-colors hover:border-[#2E6F40] hover:text-[#2E6F40] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {pageBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] font-medium ${
            pageBanner.type === 'success'
              ? 'border-[#BBF7D0] bg-[#DCFCE7]/70 text-[#15803D]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {pageBanner.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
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

      {/* Main Split Area: Left 65% Table Floor Map — Right 35% Table Detail & Checkout Panel */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,65%)_minmax(340px,35%)]">
        {/* LEFT COLUMN (65%): Status Legend + Takeaway Strip + 3-Column Table Grid */}
        <div className="space-y-4">
          {/* Status Legend & Filter Bar */}
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('ALL')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  filter === 'ALL'
                    ? 'bg-[#2E6F40] text-white'
                    : 'bg-[#F5F7F6] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span>Tất cả</span>
                <span className="tabular-nums opacity-85">({tables.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilter('AVAILABLE')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  filter === 'AVAILABLE'
                    ? 'bg-[#DCFCE7] text-[#15803D] ring-1 ring-[#15803D]/30'
                    : 'bg-[#F5F7F6] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-[#15803D]" />
                <span>Trống</span>
                <span className="tabular-nums text-[#64748B]">({availableCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilter('OCCUPIED')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  filter === 'OCCUPIED'
                    ? 'bg-[#DBEAFE] text-[#1D4ED8] ring-1 ring-[#1D4ED8]/30'
                    : 'bg-[#F5F7F6] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
                <span>Có khách</span>
                <span className="tabular-nums text-[#64748B]">({occupiedCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilter('RESERVED')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  filter === 'RESERVED'
                    ? 'bg-[#FEF3C7] text-[#B45309] ring-1 ring-[#B45309]/30'
                    : 'bg-[#F5F7F6] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-[#B45309]" />
                <span>Đã đặt</span>
                <span className="tabular-nums text-[#64748B]">({reservedCount})</span>
              </button>
            </div>
          </div>

          {/* Active Takeaway Orders Strip (if any) */}
          {activeTakeawayOrders.length > 0 && (
            <div className="surface-card p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-slate-900">
                  Đơn mang về đang xử lý ({activeTakeawayOrders.length})
                </h2>
                <span className="text-[12px] text-[#64748B]">Chọn để thu ngân bên phải</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeTakeawayOrders.map((o) => {
                  const st = ORDER_STATUS_META[o.status];
                  const isActiveTakeaway = !selectedTableId && selectedOrderId === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => selectTakeawayOrder(o)}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                        isActiveTakeaway
                          ? 'border-[#2E6F40] bg-[#E8F5E9]'
                          : 'border-[#E2E8F0] bg-[#F5F7F6] hover:border-[#2E6F40]/50'
                      }`}
                    >
                      <div>
                        <div className="text-[12px] font-bold text-slate-900 tabular-nums">
                          Mang về #{o.id.slice(-6).toUpperCase()}
                        </div>
                        <div className="text-[12px] text-[#64748B] tabular-nums">
                          {o.items.reduce((s, i) => s + i.quantity, 0)} món ·{' '}
                          <strong className="text-[#2E6F40]">{formatVND(o.finalAmount)}</strong>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.bg} ${st.text}`}
                      >
                        {st.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3-Column Table Grid */}
          {loading && tables.length === 0 ? (
            <div className="surface-card flex min-h-[300px] items-center justify-center">
              <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
                <Loader2 className="h-5 w-5 animate-spin text-[#2E6F40]" />
                <span>Đang tải sơ đồ bàn...</span>
              </div>
            </div>
          ) : filteredTables.length === 0 ? (
            <div className="surface-card flex min-h-[220px] items-center justify-center p-6 text-[13px] text-[#64748B]">
              Không có bàn nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              {filteredTables.map((table) => {
                const ui = TABLE_STATUS_UI[table.status] ?? TABLE_STATUS_UI.AVAILABLE;
                const activeList = activeOrdersByTable.get(table.id) ?? [];
                const totalDue = activeList.reduce((sum, o) => sum + Number(o.finalAmount), 0);
                const hasAwaiting = activeList.some(
                  (o) => o.paymentStatus === 'AWAITING_CONFIRMATION'
                );
                const isSelected = selectedTableId === table.id;

                return (
                  <div
                    key={table.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectTable(table)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') selectTable(table);
                    }}
                    className={`group relative flex flex-col items-center justify-center rounded-xl border p-5 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#2E6F40] bg-[#E8F5E9] ring-1 ring-[#2E6F40]'
                        : ui.cardBg
                    }`}
                  >
                    {/* Top-right QR Quick Button */}
                    <button
                      type="button"
                      title="Xem / In mã QR bàn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQrModalTableId(table.id);
                        setConfirmResetQr(false);
                        setCopiedUrl(false);
                      }}
                      className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white/90 text-slate-500 transition-colors hover:border-[#2E6F40] hover:text-[#2E6F40] cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                    </button>

                    {/* Centered Table Icon */}
                    <div
                      className={`mb-2.5 flex h-12 w-12 items-center justify-center rounded-full ${ui.iconWrap}`}
                    >
                      {table.status === 'OCCUPIED' ? (
                        <Users className="h-5 w-5" />
                      ) : table.status === 'RESERVED' ? (
                        <CalendarClock className="h-5 w-5" />
                      ) : (
                        <Armchair className="h-5 w-5" />
                      )}
                    </div>

                    {/* Table Code / Name */}
                    <div className="text-[16px] font-bold text-slate-900">{table.tableNumber}</div>

                    {/* Semantic Status Badge */}
                    <span
                      className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${ui.badgeBg} ${ui.badgeText}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${ui.dot}`} />
                      {ui.label}
                    </span>

                    {/* Compact Amount / Awaiting Payment Pill */}
                    {activeList.length > 0 && (
                      <div className="mt-2.5 w-full border-t border-[#E2E8F0]/80 pt-2">
                        <div className="text-[13px] font-bold text-[#2E6F40] tabular-nums">
                          {formatVND(totalDue)}
                        </div>
                        {hasAwaiting && (
                          <div className="mt-1 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                            Chờ duyệt CK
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

        {/* RIGHT COLUMN (35%): Sticky Table Detail & Checkout Panel */}
        <div className="surface-card flex flex-col overflow-hidden lg:sticky lg:top-20">
          {/* Panel Header */}
          <div className="border-b border-[#E2E8F0] px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <h2 className="truncate text-[16px] font-semibold text-slate-900">
                  {selectedTable
                    ? selectedTable.tableNumber
                    : currentOrder
                      ? `Mang về #${currentOrder.id.slice(-6).toUpperCase()}`
                      : 'Chi tiết bàn'}
                </h2>
                {selectedTable && (
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      TABLE_STATUS_UI[selectedTable.status].badgeBg
                    } ${TABLE_STATUS_UI[selectedTable.status].badgeText}`}
                  >
                    {TABLE_STATUS_UI[selectedTable.status].label}
                  </span>
                )}
              </div>

              {selectedTable && (
                <button
                  type="button"
                  onClick={() => {
                    setQrModalTableId(selectedTable.id);
                    setConfirmResetQr(false);
                    setCopiedUrl(false);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:border-[#2E6F40] hover:text-[#2E6F40] cursor-pointer"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>QR bàn</span>
                </button>
              )}
            </div>

            {/* Quick Status Switcher for Selected Table */}
            {selectedTable && (
              <div className="mt-3 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'AVAILABLE', label: 'Trống' },
                    { key: 'OCCUPIED', label: 'Có khách' },
                    { key: 'RESERVED', label: 'Đã đặt' },
                  ] as Array<{ key: TableItem['status']; label: string }>
                ).map((st) => {
                  const active = selectedTable.status === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      disabled={statusBusy}
                      onClick={() => void handleChangeTableStatus(selectedTable, st.key)}
                      className={`rounded-lg border py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2E6F40] bg-[#E8F5E9] text-[#2E6F40]'
                          : 'border-[#E2E8F0] bg-[#F5F7F6] text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Panel Body */}
          <div className="space-y-4 p-5">
            {feedback && (
              <div
                className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-[12px] font-medium ${
                  feedback.type === 'success'
                    ? 'border-[#BBF7D0] bg-[#DCFCE7]/70 text-[#15803D]'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div className="flex-1">
                  <p>{feedback.text}</p>
                  {paidInvoice && (
                    <button
                      type="button"
                      onClick={() => exportInvoiceToExcel(paidInvoice)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span>Tải hóa đơn {paidInvoice.invoiceNumber}.xlsx</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Multiple Active Orders Selector */}
            {selectedTable && tableActiveOrders.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {tableActiveOrders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setSelectedOrderId(o.id);
                      setConfirmPay(false);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold tabular-nums cursor-pointer ${
                      currentOrder?.id === o.id
                        ? 'border-[#2E6F40] bg-[#E8F5E9] text-[#2E6F40]'
                        : 'border-[#E2E8F0] bg-[#F5F7F6] text-slate-700'
                    }`}
                  >
                    #{o.id.slice(-4).toUpperCase()} · {formatVND(o.finalAmount)}
                  </button>
                ))}
              </div>
            )}

            {!currentOrder ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F5F7F6]/60 px-4 py-8 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F5E9] text-[#2E6F40]">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div className="text-[14px] font-semibold text-slate-900">
                  {selectedTable
                    ? `${selectedTable.tableNumber} chưa có đơn đang phục vụ`
                    : 'Chọn một bàn bên trái để xem chi tiết'}
                </div>
                <p className="mt-1 text-[12px] text-[#64748B]">
                  Khách có thể tự quét mã QR tại bàn hoặc thu ngân tạo đơn trực tiếp.
                </p>
                {selectedTable && (
                  <button
                    type="button"
                    onClick={() => openPosModal(selectedTable.id)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tạo đơn cho {selectedTable.tableNumber}</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Order Meta & Items List */}
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-slate-900">
                      Danh sách món gọi
                    </span>
                    <div className="flex items-center gap-1.5 text-[12px] text-[#64748B]">
                      <Clock className="h-3.5 w-3.5" />
                      <span className="tabular-nums">
                        #DH{currentOrder.id.slice(-4).toUpperCase()}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          ORDER_STATUS_META[currentOrder.status].bg
                        } ${ORDER_STATUS_META[currentOrder.status].text}`}
                      >
                        {ORDER_STATUS_META[currentOrder.status].label}
                      </span>
                    </div>
                  </div>

                  <div className="max-h-[220px] divide-y divide-[#E2E8F0] overflow-y-auto pr-1">
                    {currentOrder.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 py-2.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F5F7F6]">
                          {item.product?.imageUrl ? (
                            <img
                              src={item.product.imageUrl}
                              alt={item.product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <UtensilsCrossed className="h-4 w-4 text-[#64748B]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-medium text-slate-900">
                            {item.product?.name ?? 'Món ăn'}
                          </div>
                          {item.note && (
                            <div className="truncate text-[11px] text-[#64748B]">
                              Ghi chú: {item.note}
                            </div>
                          )}
                        </div>
                        <div className="shrink-0 text-[12px] font-semibold text-[#64748B] tabular-nums">
                          x{item.quantity}
                        </div>
                        <div className="w-20 shrink-0 text-right text-[13px] font-semibold text-slate-900 tabular-nums">
                          {formatVND(item.subtotal)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Kitchen Progress Buttons */}
                  {(currentOrder.status === 'PENDING' || currentOrder.status === 'CONFIRMED') && (
                    <div className="mt-3 flex gap-2">
                      {currentOrder.status === 'PENDING' && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleStatusUpdate(currentOrder.id, 'CONFIRMED')}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#DBEAFE] py-2 text-[12px] font-semibold text-[#1D4ED8] hover:bg-blue-200/70 disabled:opacity-60 cursor-pointer"
                        >
                          <ChefHat className="h-3.5 w-3.5" />
                          <span>Duyệt chế biến</span>
                        </button>
                      )}
                      {currentOrder.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleStatusUpdate(currentOrder.id, 'COMPLETED')}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] py-2 text-[12px] font-semibold text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-60 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Hoàn tất món &amp; Trừ kho BOM</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Subtotal Row */}
                  <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                    <span className="text-[13px] font-semibold text-slate-700">Tổng tạm tính</span>
                    <span className="text-[18px] font-bold text-slate-900 tabular-nums">
                      {formatVND(currentOrder.finalAmount)}
                    </span>
                  </div>
                </div>

                {/* Payment Method Tabs */}
                <div className="space-y-3 border-t border-[#E2E8F0] pt-3.5">
                  <div className="text-[13px] font-semibold text-slate-900">Thanh toán</div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F5F7F6] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('QR_TRANSFER');
                        setConfirmPay(false);
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'QR_TRANSFER'
                          ? 'bg-[#2E6F40] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>VietQR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('CASH');
                        setConfirmPay(false);
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'CASH'
                          ? 'bg-[#2E6F40] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Banknote className="h-3.5 w-3.5" />
                      <span>Tiền mặt</span>
                    </button>
                  </div>

                  {/* VietQR Dynamic Box */}
                  {paymentMethod === 'QR_TRANSFER' && (
                    <div className="space-y-2.5">
                      {bankAccounts.length > 1 && (
                        <select
                          value={selectedBankId ?? ''}
                          onChange={(e) => setSelectedBankId(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[12px] font-medium text-slate-700 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                        >
                          {bankAccounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.bankName} · **** {acc.accountNo.slice(-4)}
                              {acc.isDefault ? ' (Mặc định)' : ''}
                            </option>
                          ))}
                        </select>
                      )}

                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F7F6]/70 p-3.5">
                        {qrLoading ? (
                          <div className="flex h-36 items-center justify-center gap-2 text-[12px] text-[#64748B]">
                            <Loader2 className="h-4 w-4 animate-spin text-[#2E6F40]" />
                            <span>Đang tạo mã VietQR động...</span>
                          </div>
                        ) : qrError ? (
                          <div className="py-6 text-center text-[12px] text-red-600">{qrError}</div>
                        ) : qrInfo ? (
                          <div className="flex items-center gap-3.5">
                            <div className="shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white p-1.5">
                              <img
                                src={qrInfo.qrUrl}
                                alt="Mã VietQR thanh toán"
                                className="h-32 w-32 object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-extrabold tracking-tight text-red-600 ring-1 ring-[#E2E8F0]">
                                <span>VIET</span>
                                <span className="text-[#1D4ED8]">QR</span>
                              </div>
                              <div className="text-[12px] text-[#64748B]">
                                Quét mã để thanh toán
                              </div>
                              <div className="truncate text-[13px] font-bold text-slate-900">
                                {qrInfo.bankName || qrInfo.bankId}
                              </div>
                              <div className="truncate text-[11px] font-medium text-[#64748B] tabular-nums">
                                {formatAccountNoGroups(qrInfo.accountNo)}
                              </div>
                              <div className="text-[15px] font-bold text-[#2E6F40] tabular-nums">
                                {formatVND(qrInfo.amount)}
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {/* Confirm Payment CTA */}
                  {confirmPay ? (
                    <div className="space-y-2.5 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] p-3.5">
                      <div className="text-[12px] font-medium text-slate-800">
                        Xác nhận đã nhận đủ{' '}
                        <strong className="text-[#2E6F40] tabular-nums">
                          {formatVND(currentOrder.finalAmount)}
                        </strong>{' '}
                        ({paymentMethod === 'QR_TRANSFER' ? 'VietQR' : 'Tiền mặt'})?
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => setConfirmPay(false)}
                          className="flex-1 rounded-lg border border-[#E2E8F0] bg-white py-2 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Quay lại
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleConfirmPayment()}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2E6F40] py-2 text-[12px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
                        >
                          {actionBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Chốt thanh toán</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setConfirmPay(true)}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#2E6F40] text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
                    >
                      <span>Xác nhận thanh toán</span>
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modal 1: Add New Table (ADMIN) */}
      {addTableOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[420px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-[16px] font-semibold text-slate-900">Thêm bàn ăn mới</h3>
              <button
                type="button"
                onClick={() => setAddTableOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateTable(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Tên / Số bàn
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  placeholder="VD: B06, Bàn VIP 1..."
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 text-[14px] font-medium text-slate-900 placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[12px] text-[#64748B]">
                  Hệ thống sẽ tự động sinh mã QR token riêng cho bàn mới.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddTableOpen(false)}
                  className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={addingTable}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[440px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900">
                  Mã QR đặt món — {qrModalTable.tableNumber}
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  In hoặc tải ảnh QR đặt tại bàn để khách tự quét gọi món
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalTableId(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-[#E2E8F0] bg-[#F5F7F6] p-4">
              <div className="text-[13px] font-bold text-[#1B3B2B]">ALNrestaurant</div>
              <div className="mb-3 text-[16px] font-bold text-[#2E6F40]">
                {qrModalTable.tableNumber}
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5 shadow-xs">
                <img
                  src={buildQrImageUrl(buildGuestOrderUrl(qrModalTable))}
                  alt={`QR ${qrModalTable.tableNumber}`}
                  className="h-52 w-52 object-contain"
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
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2E6F40] py-2.5 text-[13px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>In mã QR</span>
              </button>
              <button
                type="button"
                disabled={downloadingQr}
                onClick={() => void handleDownloadQrImage(qrModalTable)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white py-2.5 text-[13px] font-semibold text-slate-700 hover:border-[#2E6F40] hover:text-[#2E6F40] cursor-pointer"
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
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] py-2 text-[12px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#15803D]" />
                    <span className="text-[#15803D]">Đã sao chép link</span>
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-[12px] font-semibold text-[#B45309] hover:bg-amber-200/70 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Đổi token QR</span>
                </button>
              )}
            </div>

            {isAdmin && confirmResetQr && (
              <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FEF3C7]/70 p-3">
                <div className="text-[12px] font-semibold text-[#B45309]">
                  Tạo lại token QR sẽ vô hiệu hóa mã QR cũ đang dán tại bàn. Tiếp tục?
                </div>
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={resettingQr}
                    onClick={() => setConfirmResetQr(false)}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-[12px] font-semibold text-slate-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={resettingQr}
                    onClick={() => void handleResetQrToken(qrModalTable)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2E6F40] px-3 py-1 text-[12px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="flex max-h-[90vh] w-full max-w-[920px] flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F5F7F6] shadow-2xl">
            {/* POS Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-5 py-4">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900">
                  Tạo đơn mới tại quầy (POS)
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  Chọn bàn phục vụ hoặc khách mang về, chọn món từ thực đơn và gửi trực tiếp vào bếp
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPosModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* POS Body: 2 Columns */}
            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
              {/* Left: Menu Picker */}
              <div className="flex min-h-0 flex-col border-b border-[#E2E8F0] bg-white p-4 lg:col-span-7 lg:border-b-0 lg:border-r">
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="Tìm món ăn theo tên hoặc danh mục..."
                    className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] pl-9 pr-4 text-[13px] text-slate-900 placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:bg-white focus:outline-none"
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
                            className={`flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                              inCart
                                ? 'border-[#2E6F40] bg-[#E8F5E9]/70'
                                : 'border-[#E2E8F0] bg-white hover:border-[#2E6F40]/40 hover:bg-[#F5F7F6]'
                            }`}
                          >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F5F7F6]">
                              {p.imageUrl ? (
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <UtensilsCrossed className="h-4 w-4 text-[#94A3B8]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-semibold text-slate-900">
                                {p.name}
                              </div>
                              <div className="text-[12px] font-semibold text-[#2E6F40] tabular-nums">
                                {formatVND(p.sellingPrice)}
                              </div>
                            </div>
                            {inCart ? (
                              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#2E6F40] px-1.5 text-[11px] font-bold text-white tabular-nums">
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
              <div className="flex min-h-0 flex-col p-4 lg:col-span-5">
                <div className="mb-3.5 grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-slate-700">
                      Phục vụ tại
                    </label>
                    <select
                      value={posTableId}
                      onChange={(e) => setPosTableId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[13px] font-medium text-slate-900 focus:border-[#2E6F40] focus:outline-none"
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
                    <label className="mb-1 block text-[12px] font-medium text-slate-700">
                      Thanh toán dự kiến
                    </label>
                    <select
                      value={posPaymentMethod}
                      onChange={(e) =>
                        setPosPaymentMethod(e.target.value as 'CASH' | 'TRANSFER')
                      }
                      className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[13px] font-medium text-slate-900 focus:border-[#2E6F40] focus:outline-none"
                    >
                      <option value="CASH">Tiền mặt</option>
                      <option value="TRANSFER">VietQR</option>
                    </select>
                  </div>
                </div>

                {/* Cart Items */}
                <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                  {posCart.length === 0 ? (
                    <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white text-center text-[13px] text-[#64748B]">
                      <ShoppingCart className="mb-2 h-6 w-6 text-[#94A3B8]" />
                      <span>Chọn món bên trái để thêm vào đơn</span>
                    </div>
                  ) : (
                    posCart.map((item) => (
                      <div
                        key={item.product.id}
                        className="space-y-2 rounded-lg border border-[#E2E8F0] bg-white p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold text-slate-900">
                              {item.product.name}
                            </div>
                            <div className="text-[12px] text-[#64748B] tabular-nums">
                              {formatVND(item.product.sellingPrice)} × {item.quantity} ={' '}
                              <strong className="text-slate-900">
                                {formatVND(Number(item.product.sellingPrice) * item.quantity)}
                              </strong>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updatePosCartQty(item.product.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-[13px] font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updatePosCartQty(item.product.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] text-slate-700 hover:bg-slate-200/70 cursor-pointer"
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
                          className="h-8 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-2.5 text-[12px] text-slate-900 placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                        />
                      </div>
                    ))
                  )}
                </div>

                {/* Summary & Submit CTA */}
                <div className="mt-3.5 border-t border-[#E2E8F0] pt-3">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[13px] font-medium text-slate-700">
                      Tổng cộng ({posCart.reduce((s, c) => s + c.quantity, 0)} món)
                    </span>
                    <span className="text-[18px] font-bold text-[#2E6F40] tabular-nums">
                      {formatVND(posTotalAmount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={posCart.length === 0 || submittingPos}
                    onClick={() => void handleSubmitPosOrder()}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2E6F40] text-[13px] font-semibold text-white shadow-xs hover:bg-[#245833] disabled:opacity-50 cursor-pointer"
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
