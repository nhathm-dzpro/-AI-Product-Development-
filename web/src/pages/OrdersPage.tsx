import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Loader2,
  ReceiptText,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Calendar,
  X,
} from 'lucide-react';
import { invoiceService, orderService } from '../services';
import type { BackendOrder, OrderStatus } from '../types/api';
import {
  extractErrorMessage,
  formatDateTime,
  formatVND,
  ORDER_STATUS_META,
  paymentMethodLabel,
} from '../utils/format';
import {
  exportInvoiceToExcel,
  exportOrdersToCSV,
  exportOrdersToExcel,
} from '../utils/exportExcel';

type StatusFilter = 'ALL' | OrderStatus;

const STATUS_TABS: Array<{ key: StatusFilter; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ xác nhận' },
  { key: 'CONFIRMED', label: 'Đang chế biến' },
  { key: 'COMPLETED', label: 'Chờ thanh toán' },
  { key: 'PAID', label: 'Đã thanh toán' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

export function OrdersPage() {
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  const [loading, setLoading] = useState(true);
  const [exportingOrderId, setExportingOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Debounce search input cleanly
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAppliedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await orderService.list({
        status: statusFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        search: appliedSearch || undefined,
        page,
        limit,
      });
      setOrders(res.orders);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tải danh sách đơn hàng.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, fromDate, toDate, appliedSearch, page, limit]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const pageTotalAmount = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + Number(o.finalAmount), 0),
    [orders]
  );

  async function handleExportSingleInvoice(order: BackendOrder) {
    setExportingOrderId(order.id);
    setError(null);
    try {
      const invoice = await invoiceService.getByOrderId(order.id);
      exportInvoiceToExcel(invoice);
    } catch (err) {
      setError(extractErrorMessage(err, 'Đơn hàng này chưa có hóa đơn điện tử để xuất.'));
    } finally {
      setExportingOrderId(null);
    }
  }

  const startIdx = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endIdx = Math.min(pagination.total, pagination.page * pagination.limit);

  // Build visible page numbers
  const pageNumbers = useMemo(() => {
    const total = Math.max(1, pagination.totalPages);
    const current = pagination.page;
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [pagination.page, pagination.totalPages]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-[#E85D2A] text-white'
                    : 'bg-[#F8FAFC] text-[#334155] hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Export Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportOrdersToExcel(orders)}
              disabled={orders.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85D2A] px-3.5 py-2 text-[13px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Xuất Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => exportOrdersToCSV(orders)}
              disabled={orders.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Xuất CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void loadOrders()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-semibold text-[#334155] hover:bg-slate-50 cursor-pointer"
              aria-label="Làm mới"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Search + Date Range + Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3.5">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm mã đơn, tên bàn hoặc tên món..."
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Date Range Inputs */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 h-10">
                <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
                <span className="text-[12px] font-semibold text-[#64748B]">Từ:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent text-[13px] font-semibold text-[#0F172A] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 h-10">
                <span className="text-[12px] font-semibold text-[#64748B]">Đến:</span>
                <input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent text-[13px] font-semibold text-[#0F172A] focus:outline-none"
                />
              </div>

              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setPage(1);
                  }}
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-semibold text-[#64748B] hover:border-red-200 hover:text-red-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Xóa ngày</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-5 text-[13px]">
            <span className="text-[#64748B]">
              Tổng cộng: <strong className="text-[#0F172A]">{pagination.total} đơn</strong>
            </span>
            <span className="text-[#64748B]">
              Trang này:{' '}
              <strong className="text-[#E85D2A]">{formatVND(pageTotalAmount)}</strong>
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders Table */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white">
        {loading && orders.length === 0 ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[#E85D2A]" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Mã đơn</th>
                  <th className="px-5 py-3">Bàn</th>
                  <th className="px-5 py-3">Thời gian</th>
                  <th className="px-5 py-3">Chi tiết món</th>
                  <th className="px-5 py-3">Thanh toán</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Tổng tiền</th>
                  <th className="px-5 py-3 text-right">Hóa đơn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-[#64748B]">
                      Không có đơn hàng nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const st = ORDER_STATUS_META[order.status];
                    const itemSummary = order.items
                      .map((i) => `${i.product?.name ?? 'Món'} ×${i.quantity}`)
                      .join(', ');

                    return (
                      <tr key={order.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3.5 font-bold text-[#0F172A]">
                          #{order.id.slice(-6).toUpperCase()}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-[#334155]">
                          {order.table?.tableNumber ?? 'Mang về'}
                        </td>
                        <td className="px-5 py-3.5 text-[12px] text-[#64748B]">
                          {formatDateTime(order.createdAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="max-w-[300px] truncate text-[#334155]" title={itemSummary}>
                            {itemSummary || '—'}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-[12px] font-medium text-[#334155]">
                          {paymentMethodLabel(order.paymentMethod)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${st.bg} ${st.text}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-[#0F172A]">
                          {formatVND(order.finalAmount)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {order.status === 'PAID' ? (
                            <button
                              type="button"
                              disabled={exportingOrderId === order.id}
                              onClick={() => void handleExportSingleInvoice(order)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] disabled:opacity-60 cursor-pointer"
                            >
                              {exportingOrderId === order.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ReceiptText className="h-3.5 w-3.5" />
                              )}
                              <span>Xuất .xlsx</span>
                            </button>
                          ) : (
                            <span className="text-[12px] text-[#94A3B8]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-5 py-3.5">
          <div className="flex items-center gap-3 text-[12px] text-[#64748B]">
            <span>
              Hiển thị <strong className="text-[#0F172A]">{startIdx}–{endIdx}</strong> trên tổng{' '}
              <strong className="text-[#0F172A]">{pagination.total}</strong> đơn hàng
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-[12px] font-semibold text-[#334155] focus:border-[#E85D2A] focus:outline-none"
            >
              <option value={10}>10 / trang</option>
              <option value={20}>20 / trang</option>
              <option value={50}>50 / trang</option>
              <option value={100}>100 / trang</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-semibold text-[#334155] hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Trước</span>
            </button>

            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                disabled={loading}
                onClick={() => setPage(num)}
                className={`h-8 min-w-8 rounded-lg px-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                  num === pagination.page
                    ? 'bg-[#E85D2A] text-white'
                    : 'border border-[#E2E8F0] bg-white text-[#334155] hover:bg-slate-50'
                }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              disabled={pagination.page >= Math.max(1, pagination.totalPages) || loading}
              onClick={() => setPage((p) => Math.min(Math.max(1, pagination.totalPages), p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-semibold text-[#334155] hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <span>Sau</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
