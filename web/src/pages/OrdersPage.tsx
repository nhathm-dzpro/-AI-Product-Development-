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
  ChevronDown,
  Calendar,
  X,
  MoreHorizontal,
  Eye,
  TrendingUp,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { analyticsService, invoiceService, orderService } from '../services';
import type { BackendAnalyticsOverview, BackendOrder, OrderStatus } from '../types/api';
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
type DatePreset = 'ALL' | 'TODAY' | '7D' | '30D' | 'CUSTOM';

function toISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function OrdersPage() {
  const { isAdmin } = useAuth();
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [analytics, setAnalytics] = useState<BackendAnalyticsOverview | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  const [loading, setLoading] = useState(true);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [detailOrder, setDetailOrder] = useState<BackendOrder | null>(null);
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

  function handleDatePresetChange(preset: DatePreset) {
    setDatePreset(preset);
    setPage(1);
    const today = new Date();
    if (preset === 'ALL') {
      setFromDate('');
      setToDate('');
    } else if (preset === 'TODAY') {
      const iso = toISODate(today);
      setFromDate(iso);
      setToDate(iso);
    } else if (preset === '7D') {
      const start = new Date(today);
      start.setDate(today.getDate() - 6);
      setFromDate(toISODate(start));
      setToDate(toISODate(today));
    } else if (preset === '30D') {
      const start = new Date(today);
      start.setDate(today.getDate() - 29);
      setFromDate(toISODate(start));
      setToDate(toISODate(today));
    }
  }

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, ana] = await Promise.all([
        orderService.list({
          status: statusFilter,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          search: appliedSearch || undefined,
          page,
          limit,
        }),
        isAdmin ? analyticsService.overview(30).catch(() => null) : Promise.resolve(null),
      ]);
      setOrders(res.orders);
      setPagination(res.pagination);
      if (ana) setAnalytics(ana);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tải danh sách đơn hàng.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, fromDate, toDate, appliedSearch, page, limit, isAdmin]);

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
    setOpenRowMenuId(null);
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

  const pageNumbers = useMemo(() => {
    const total = Math.max(1, pagination.totalPages);
    const current = pagination.page;
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [pagination.page, pagination.totalPages]);

  const totalRevenueMetric =
    isAdmin && !fromDate && !toDate && !appliedSearch && statusFilter === 'ALL' && analytics
      ? analytics.totalRevenue
      : pageTotalAmount;

  const estimatedProfitMetric =
    isAdmin && !fromDate && !toDate && !appliedSearch && statusFilter === 'ALL' && analytics
      ? analytics.netProfit
      : Math.round(pageTotalAmount * 0.7);

  return (
    <div className="space-y-4">
      {/* Page Title & Export Report Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold text-slate-900">Hóa đơn &amp; Báo cáo</h1>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Tra cứu lịch sử đơn hàng, xem chi tiết phiếu thu và xuất báo cáo Excel / CSV
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOrders()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-[#2E6F40] hover:text-[#2E6F40] cursor-pointer"
            aria-label="Làm mới"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          {/* Export Report Dropdown CTA */}
          <div className="relative">
            <button
              type="button"
              disabled={orders.length === 0}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2E6F40] px-4 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#245833] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Xuất báo cáo</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 top-10 z-20 w-48 rounded-lg border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    exportOrdersToExcel(orders);
                    setExportMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#E8F5E9] hover:text-[#2E6F40] cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#2E6F40]" />
                  <span>Xuất Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportOrdersToCSV(orders);
                    setExportMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#E8F5E9] hover:text-[#2E6F40] cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#2E6F40]" />
                  <span>Xuất CSV (.csv)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="surface-card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm mã đơn, tên món..."
              className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] pl-9 pr-4 text-[13px] text-slate-900 placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Status Select */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StatusFilter);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] font-medium text-slate-700 focus:border-[#2E6F40] focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PAID">Hoàn thành</option>
            <option value="CONFIRMED">Đang phục vụ</option>
            <option value="COMPLETED">Chờ thanh toán</option>
            <option value="PENDING">Chờ xác nhận</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>

          {/* Date Range Preset Select */}
          <div className="flex items-center gap-2">
            <select
              value={datePreset}
              onChange={(e) => handleDatePresetChange(e.target.value as DatePreset)}
              className="h-10 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] font-medium text-slate-700 focus:border-[#2E6F40] focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="ALL">Tất cả thời gian</option>
              <option value="TODAY">Hôm nay</option>
              <option value="7D">7 ngày qua</option>
              <option value="30D">30 ngày qua</option>
              <option value="CUSTOM">Chọn khoảng ngày</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setDatePreset((prev) => (prev === 'CUSTOM' ? 'ALL' : 'CUSTOM'))
              }
              title="Chọn khoảng ngày tùy chỉnh"
              className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                datePreset === 'CUSTOM' || fromDate || toDate
                  ? 'border-[#2E6F40] bg-[#E8F5E9] text-[#2E6F40]'
                  : 'border-[#E2E8F0] bg-[#F5F7F6] text-slate-600 hover:border-slate-300'
              }`}
            >
              <Calendar className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Custom Date Range Pickers */}
        {(datePreset === 'CUSTOM' || fromDate || toDate) && (
          <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E2E8F0] pt-3">
            <div className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3">
              <span className="text-[12px] font-medium text-[#64748B]">Từ:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setDatePreset('CUSTOM');
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-[12px] font-semibold text-slate-900 tabular-nums focus:outline-none"
              />
            </div>
            <div className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3">
              <span className="text-[12px] font-medium text-[#64748B]">Đến:</span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => {
                  setDatePreset('CUSTOM');
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-[12px] font-semibold text-slate-900 tabular-nums focus:outline-none"
              />
            </div>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => handleDatePresetChange('ALL')}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-medium text-[#64748B] hover:border-red-200 hover:text-red-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Xóa lọc ngày</span>
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders Table Card */}
      <div className="surface-card overflow-hidden">
        {loading && orders.length === 0 ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[#2E6F40]" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F5F7F6] text-[12px] font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Mã đơn</th>
                  <th className="px-5 py-3">Thời gian</th>
                  <th className="px-5 py-3">Bàn</th>
                  <th className="px-5 py-3 text-right">Tổng tiền</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-[#64748B]">
                      Không có đơn hàng nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const st = ORDER_STATUS_META[order.status];
                    return (
                      <tr key={order.id} className="hover:bg-[#F5F7F6]/70">
                        <td className="px-5 py-3.5 font-bold text-slate-900 tabular-nums">
                          #DH{order.id.slice(-4).toUpperCase()}
                        </td>
                        <td className="px-5 py-3.5 text-[12px] text-[#64748B] tabular-nums">
                          {formatDateTime(order.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-700">
                          {order.table?.tableNumber ?? 'Mang về'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                          {formatVND(order.finalAmount)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${st.bg} ${st.text}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </td>
                        <td className="relative px-5 py-3.5 text-right">
                          <div className="relative inline-block">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenRowMenuId((prev) => (prev === order.id ? null : order.id))
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              aria-label="Thao tác đơn hàng"
                            >
                              {exportingOrderId === order.id ? (
                                <Loader2 className="h-4 w-4 animate-spin text-[#2E6F40]" />
                              ) : (
                                <MoreHorizontal className="h-4 w-4" />
                              )}
                            </button>

                            {openRowMenuId === order.id && (
                              <div className="absolute right-0 top-9 z-20 w-44 rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-left shadow-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailOrder(order);
                                    setOpenRowMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-[#F5F7F6] cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5 text-[#2E6F40]" />
                                  <span>Xem chi tiết đơn</span>
                                </button>
                                {order.status === 'PAID' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleExportSingleInvoice(order)}
                                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-[#F5F7F6] cursor-pointer"
                                  >
                                    <ReceiptText className="h-3.5 w-3.5 text-[#2E6F40]" />
                                    <span>Xuất hóa đơn .xlsx</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-5 py-3">
          <div className="flex items-center gap-3 text-[12px] text-[#64748B]">
            <span>
              Hiển thị <strong className="text-slate-900 tabular-nums">{startIdx}–{endIdx}</strong>{' '}
              / <strong className="text-slate-900 tabular-nums">{pagination.total}</strong> đơn
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-2 text-[12px] font-medium text-slate-700 focus:border-[#2E6F40] focus:outline-none"
            >
              <option value={10}>10 / trang</option>
              <option value={20}>20 / trang</option>
              <option value={50}>50 / trang</option>
              <option value={100}>100 / trang</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              aria-label="Trang trước"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                disabled={loading}
                onClick={() => setPage(num)}
                className={`h-8 min-w-8 rounded-lg px-2 text-[12px] font-semibold tabular-nums transition-colors cursor-pointer ${
                  num === pagination.page
                    ? 'bg-[#2E6F40] text-white'
                    : 'border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              disabled={pagination.page >= Math.max(1, pagination.totalPages) || loading}
              onClick={() => setPage((p) => Math.min(Math.max(1, pagination.totalPages), p + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              aria-label="Trang sau"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: 3 Summary Metric Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Total Revenue */}
        <div className="surface-card p-4">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
            <TrendingUp className="h-4 w-4 text-[#2E6F40]" />
            <span>Tổng doanh thu</span>
          </div>
          <div className="mt-2 text-[20px] font-bold text-slate-900 tabular-nums">
            {formatVND(totalRevenueMetric)}
          </div>
          <div className="mt-1 text-[12px] font-semibold text-[#15803D]">
            ↑ {isAdmin && analytics ? 'Đồng bộ 30 ngày gần nhất' : 'Tổng hợp theo bộ lọc hiện tại'}
          </div>
        </div>

        {/* Card 2: Total Orders */}
        <div className="surface-card p-4">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
            <ShoppingBag className="h-4 w-4 text-[#1D4ED8]" />
            <span>Tổng số đơn</span>
          </div>
          <div className="mt-2 text-[20px] font-bold text-slate-900 tabular-nums">
            {pagination.total}
          </div>
          <div className="mt-1 text-[12px] font-semibold text-[#15803D]">
            ↑ {isAdmin && analytics ? `${analytics.completedOrdersCount} đơn đã hoàn thành` : `${orders.filter((o) => o.status === 'PAID').length} đơn hoàn thành trang này`}
          </div>
        </div>

        {/* Card 3: Estimated Profit */}
        <div className="surface-card p-4">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
            <Wallet className="h-4 w-4 text-[#D97706]" />
            <span>Lợi nhuận ước tính</span>
          </div>
          <div className="mt-2 text-[20px] font-bold text-slate-900 tabular-nums">
            {formatVND(estimatedProfitMetric)}
          </div>
          <div className="mt-1 text-[12px] font-semibold text-[#15803D]">
            ↑ {isAdmin && analytics ? 'Đã trừ chi phí nguyên liệu nhập kho' : 'Ước tính biên lợi nhuận gộp (~70%)'}
          </div>
        </div>
      </div>

      {/* Order Detail Preview Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[480px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900 tabular-nums">
                  Chi tiết đơn #DH{detailOrder.id.slice(-4).toUpperCase()}
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  {detailOrder.table?.tableNumber ?? 'Khách mang về'} ·{' '}
                  {formatDateTime(detailOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[260px] divide-y divide-[#E2E8F0] overflow-y-auto">
              {detailOrder.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2.5 text-[13px]">
                  <div className="min-w-0 pr-3">
                    <div className="font-medium text-slate-900">
                      {item.product?.name ?? 'Món ăn'} × {item.quantity}
                    </div>
                    {item.note && (
                      <div className="text-[11px] text-[#64748B]">Ghi chú: {item.note}</div>
                    )}
                  </div>
                  <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                    {formatVND(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-[13px]">
              <div className="flex justify-between text-[#64748B]">
                <span>Phương thức thanh toán</span>
                <span className="font-medium text-slate-800">
                  {paymentMethodLabel(detailOrder.paymentMethod)}
                </span>
              </div>
              <div className="flex justify-between text-[15px] font-bold text-slate-900">
                <span>Tổng thanh toán</span>
                <span className="text-[#2E6F40] tabular-nums">
                  {formatVND(detailOrder.finalAmount)}
                </span>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              {detailOrder.status === 'PAID' && (
                <button
                  type="button"
                  onClick={() => void handleExportSingleInvoice(detailOrder)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E6F40] px-3.5 py-2 text-[13px] font-semibold text-[#2E6F40] hover:bg-[#E8F5E9] cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Xuất hóa đơn .xlsx</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="rounded-lg bg-[#2E6F40] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
