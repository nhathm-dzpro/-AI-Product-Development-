import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  ShoppingBag,
  Grid2x2,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { analyticsService, dashboardService, orderService, tableService } from '../services';
import type {
  BackendAnalyticsOverview,
  BackendDashboardSummary,
  BackendOrder,
  TableItem,
} from '../types/api';
import {
  extractErrorMessage,
  formatDateTime,
  formatVND,
  ORDER_STATUS_META,
} from '../utils/format';

export function DashboardPage() {
  const { isAdmin } = useAuth();
  const [summary, setSummary] = useState<BackendDashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<BackendAnalyticsOverview | null>(null);
  const [staffOrders, setStaffOrders] = useState<BackendOrder[]>([]);
  const [staffTables, setStaffTables] = useState<TableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isAdmin) {
        const [sum, ana] = await Promise.all([
          dashboardService.summary(),
          analyticsService.overview(7),
        ]);
        setSummary(sum);
        setAnalytics(ana);
      } else {
        const [ordersRes, tablesRes] = await Promise.all([
          orderService.list({ limit: 30 }),
          tableService.list(),
        ]);
        setStaffOrders(ordersRes.orders);
        setStaffTables(tablesRes);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tải dữ liệu tổng quan.'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Derived metrics for both ADMIN and STAFF
  const recentOrders = isAdmin ? summary?.recentOrders ?? [] : staffOrders.slice(0, 8);
  const occupiedTables = isAdmin
    ? summary?.occupiedTables ?? 0
    : staffTables.filter((t) => t.status === 'OCCUPIED').length;
  const totalTables = isAdmin ? summary?.totalTables ?? 0 : staffTables.length;
  const availableTables = Math.max(0, totalTables - occupiedTables);
  const completedCount = isAdmin
    ? analytics?.completedOrdersCount ?? 0
    : staffOrders.filter((o) => o.status === 'PAID' || o.status === 'COMPLETED').length;
  const pendingCount = isAdmin
    ? (summary?.pendingOrdersCount ?? 0) + (summary?.cookingOrdersCount ?? 0)
    : staffOrders.filter((o) => o.status === 'PENDING' || o.status === 'CONFIRMED').length;

  const weeklyMax = Math.max(1, ...(summary?.weeklyRevenue.map((d) => d.revenue) ?? [1]));
  const topMax = Math.max(1, ...(analytics?.topProducts.map((p) => p.revenue) ?? [1]));

  return (
    <div className="space-y-6">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13px] text-[#64748B]">
            Số liệu được đồng bộ trực tiếp từ cơ sở dữ liệu PostgreSQL
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#334155] transition-colors hover:border-[#E85D2A] hover:text-[#E85D2A] disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-800">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Bạn đang đăng nhập với quyền <strong>STAFF (Thu ngân)</strong>. Số liệu doanh thu chi
            tiết và cảnh báo kho nguyên liệu chỉ hiển thị với tài khoản <strong>ADMIN</strong>.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
          {error}
        </div>
      )}

      {loading && !summary && staffOrders.length === 0 ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center gap-2.5 text-[14px] text-[#64748B]">
            <Loader2 className="h-5 w-5 animate-spin text-[#E85D2A]" />
            <span>Đang tải dữ liệu tổng quan...</span>
          </div>
        </div>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* KPI 1: Revenue */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#334155]">
                  {isAdmin ? 'Doanh thu hôm nay' : 'Tổng giá trị đơn gần đây'}
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1EB] text-[#E85D2A]">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-[24px] font-bold tracking-tight text-[#0F172A]">
                {isAdmin
                  ? formatVND(summary?.todayRevenue ?? 0)
                  : formatVND(
                      staffOrders
                        .filter((o) => o.status === 'PAID' || o.status === 'COMPLETED')
                        .reduce((acc, o) => acc + Number(o.finalAmount), 0)
                    )}
              </div>
              <div className="mt-1.5 text-[12px] text-[#64748B]">
                {isAdmin
                  ? `7 ngày qua: ${formatVND(analytics?.totalRevenue ?? 0)}`
                  : 'Tính trên các đơn đã hoàn thành / thanh toán'}
              </div>
            </div>

            {/* KPI 2: Orders */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#334155]">Số đơn hoàn thành</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <ShoppingBag className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-[24px] font-bold tracking-tight text-[#0F172A]">
                {completedCount}
                <span className="ml-1.5 text-[13px] font-medium text-[#64748B]">
                  / {isAdmin ? analytics?.totalOrders ?? summary?.todayOrdersCount ?? 0 : staffOrders.length} đơn
                </span>
              </div>
              <div className="mt-1.5 text-[12px] text-[#64748B]">
                Đang chờ / chế biến: <strong className="text-[#0F172A]">{pendingCount}</strong> đơn
              </div>
            </div>

            {/* KPI 3: Tables */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#334155]">Tình trạng bàn ăn</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Grid2x2 className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-[24px] font-bold tracking-tight text-[#0F172A]">
                {occupiedTables}
                <span className="ml-1 text-[15px] font-semibold text-[#64748B]">
                  / {totalTables} đang phục vụ
                </span>
              </div>
              <div className="mt-1.5 text-[12px] text-[#64748B]">
                Còn trống: <strong className="text-emerald-700">{availableTables} bàn</strong>
              </div>
            </div>

            {/* KPI 4: Low Stock */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#334155]">Nguyên liệu sắp hết</span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    (summary?.lowStockItems.length ?? 0) > 0
                      ? 'bg-red-50 text-red-600'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-[24px] font-bold tracking-tight text-[#0F172A]">
                {isAdmin ? summary?.lowStockItems.length ?? 0 : '—'}
                {isAdmin && (
                  <span className="ml-1.5 text-[13px] font-medium text-[#64748B]">mặt hàng</span>
                )}
              </div>
              <div className="mt-1.5 truncate text-[12px] text-[#64748B]">
                {isAdmin
                  ? summary?.lowStockItems.length
                    ? summary.lowStockItems
                        .slice(0, 2)
                        .map((i) => i.name)
                        .join(', ')
                    : 'Tất cả nguyên liệu đang đủ tồn kho'
                  : 'Chỉ hiển thị với tài khoản ADMIN'}
              </div>
            </div>
          </div>

          {/* 7-day Revenue Chart (ADMIN) */}
          {isAdmin && summary && summary.weeklyRevenue.length > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-bold text-[#0F172A]">Doanh thu 7 ngày gần nhất</h2>
                  <p className="text-[12px] text-[#64748B]">
                    Tổng hợp từ các đơn đã hoàn tất &amp; thanh toán
                  </p>
                </div>
                <div className="text-[13px] font-semibold text-[#334155]">
                  Lợi nhuận 7 ngày:{' '}
                  <span className="text-[#E85D2A]">{formatVND(analytics?.netProfit ?? 0)}</span>
                </div>
              </div>
              <div className="grid h-44 grid-cols-7 items-end gap-3 pt-4">
                {summary.weeklyRevenue.map((item) => {
                  const pct = Math.max(6, Math.round((item.revenue / weeklyMax) * 100));
                  return (
                    <div key={item.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                      <div className="text-[11px] font-semibold text-[#64748B]">
                        {item.revenue > 0 ? `${Math.round(item.revenue / 1000)}k` : '0'}
                      </div>
                      <div className="flex w-full max-w-[44px] flex-1 items-end">
                        <div
                          className="w-full rounded-t-lg bg-[#E85D2A] transition-all hover:bg-[#C9491B]"
                          style={{ height: `${pct}%` }}
                          title={`${item.date}: ${formatVND(item.revenue)} (${item.orders} đơn)`}
                        />
                      </div>
                      <div className="text-[12px] font-semibold text-[#334155]">{item.day}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main 2-column Grid: Recent Orders & Top Products + Low Stock */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Recent Orders Table */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white xl:col-span-7">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
                <div>
                  <h2 className="text-[16px] font-bold text-[#0F172A]">Đơn hàng gần đây</h2>
                  <p className="text-[12px] text-[#64748B]">Các đơn mới nhất từ QR bàn &amp; quầy</p>
                </div>
                <Link
                  to="/orders"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#E85D2A] hover:text-[#C9491B]"
                >
                  <span>Xem tất cả</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
                    <tr>
                      <th className="px-5 py-3">Mã đơn</th>
                      <th className="px-5 py-3">Bàn</th>
                      <th className="px-5 py-3">Thời gian</th>
                      <th className="px-5 py-3">Trạng thái</th>
                      <th className="px-5 py-3 text-right">Tổng tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {recentOrders.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-[#64748B]">
                          Chưa có đơn hàng nào.
                        </td>
                      </tr>
                    ) : (
                      recentOrders.map((order) => {
                        const st = ORDER_STATUS_META[order.status];
                        return (
                          <tr key={order.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-5 py-3.5 font-bold text-[#0F172A]">
                              #{order.id.slice(-6).toUpperCase()}
                            </td>
                            <td className="px-5 py-3.5 font-medium text-[#334155]">
                              {order.table?.tableNumber ?? 'Mang về'}
                            </td>
                            <td className="px-5 py-3.5 text-[12px] text-[#64748B]">
                              {formatDateTime(order.createdAt)}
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
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right column: Top Products + Low Stock */}
            <div className="space-y-6 xl:col-span-5">
              {/* Top Selling Products */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-white">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
                  <div>
                    <h2 className="text-[16px] font-bold text-[#0F172A]">Top món bán chạy</h2>
                    <p className="text-[12px] text-[#64748B]">Xếp hạng theo doanh thu 7 ngày qua</p>
                  </div>
                  <Link
                    to="/menu"
                    className="text-[13px] font-semibold text-[#E85D2A] hover:text-[#C9491B]"
                  >
                    Thực đơn
                  </Link>
                </div>
                <div className="p-5">
                  {!isAdmin ? (
                    <p className="py-4 text-center text-[13px] text-[#64748B]">
                      Thống kê món bán chạy chỉ khả dụng với quyền ADMIN.
                    </p>
                  ) : !analytics?.topProducts.length ? (
                    <p className="py-4 text-center text-[13px] text-[#64748B]">
                      Chưa có dữ liệu món bán chạy trong 7 ngày qua.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {analytics.topProducts.slice(0, 5).map((item, idx) => {
                        const widthPct = Math.max(10, Math.round((item.revenue / topMax) * 100));
                        return (
                          <div key={item.productId} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[13px]">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#FFF1EB] text-[11px] font-bold text-[#C9491B]">
                                  {idx + 1}
                                </span>
                                <span className="truncate font-semibold text-[#0F172A]">
                                  {item.name}
                                </span>
                              </div>
                              <span className="shrink-0 font-bold text-[#0F172A]">
                                {formatVND(item.revenue)}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-[#E85D2A]"
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                              <span className="w-16 shrink-0 text-right text-[12px] text-[#64748B]">
                                {item.quantity} phần
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Low Stock Alert List */}
              {isAdmin && summary && summary.lowStockItems.length > 0 && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
                    <h2 className="text-[16px] font-bold text-[#0F172A]">Cảnh báo kho nguyên liệu</h2>
                    <Link
                      to="/menu"
                      className="text-[13px] font-semibold text-[#E85D2A] hover:text-[#C9491B]"
                    >
                      Nhập kho
                    </Link>
                  </div>
                  <div className="divide-y divide-[#E2E8F0] px-5">
                    {summary.lowStockItems.slice(0, 5).map((ing) => (
                      <div key={ing.id} className="flex items-center justify-between py-3">
                        <div>
                          <div className="text-[14px] font-semibold text-[#0F172A]">{ing.name}</div>
                          <div className="text-[12px] text-[#64748B]">
                            Ngưỡng tối thiểu: {ing.minimumStock} {ing.unit}
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                            ing.status === 'out_of_stock'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          Còn {ing.stockQuantity} {ing.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
