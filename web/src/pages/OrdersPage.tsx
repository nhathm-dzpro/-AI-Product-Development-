import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Loader2,
  ReceiptText,
  AlertCircle,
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
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [exportingOrderId, setExportingOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await orderService.list({ limit: 150 });
      setOrders(res.orders);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tải danh sách đơn hàng.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (q) {
        const idHit = o.id.toLowerCase().includes(q);
        const tableHit = (o.table?.tableNumber ?? '').toLowerCase().includes(q);
        const itemHit = o.items.some((i) => (i.product?.name ?? '').toLowerCase().includes(q));
        if (!idHit && !tableHit && !itemHit) return false;
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  const totalRevenueFiltered = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + Number(o.finalAmount), 0),
    [filteredOrders]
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
                onClick={() => setStatusFilter(tab.key)}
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
              onClick={() => exportOrdersToExcel(filteredOrders)}
              disabled={filteredOrders.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85D2A] px-3.5 py-2 text-[13px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Xuất Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => exportOrdersToCSV(filteredOrders)}
              disabled={filteredOrders.length === 0}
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

        {/* Search & Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3.5">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã đơn, tên bàn hoặc tên món..."
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-5 text-[13px]">
            <span className="text-[#64748B]">
              Hiển thị: <strong className="text-[#0F172A]">{filteredOrders.length} đơn</strong>
            </span>
            <span className="text-[#64748B]">
              Tổng giá trị:{' '}
              <strong className="text-[#E85D2A]">{formatVND(totalRevenueFiltered)}</strong>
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
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-[#64748B]">
                      Không có đơn hàng nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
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
      </div>
    </div>
  );
}
