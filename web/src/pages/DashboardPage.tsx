import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  FileCheck2,
  Armchair,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  Loader2,
  ShieldAlert,
  Bot,
  UtensilsCrossed,
  TrendingUp,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  analyticsService,
  dashboardService,
  orderService,
  productService,
  tableService,
} from '../services';
import type {
  BackendAnalyticsOverview,
  BackendDashboardSummary,
  BackendOrder,
  BackendProduct,
  TableItem,
} from '../types/api';
import {
  extractErrorMessage,
  formatTimeOnly,
  formatVietnameseToday,
  formatVND,
  ORDER_STATUS_META,
} from '../utils/format';

interface ChartPoint {
  day: string;
  date: string;
  revenue: number;
  orders: number;
}

function RevenueAreaChart({ data }: { data: ChartPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-[210px] items-center justify-center text-[13px] text-[#64748B]">
        Chưa có dữ liệu doanh thu trong khoảng thời gian này.
      </div>
    );
  }

  const width = 560;
  const height = 210;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const rawMax = Math.max(...data.map((d) => d.revenue), 100000);
  const stepUnit = rawMax >= 1_000_000 ? 1_000_000 : 100_000;
  const maxVal = Math.ceil(rawMax / stepUnit) * stepUnit;
  const yTicks = [0, maxVal / 3, (maxVal * 2) / 3, maxVal];

  const points = data.map((item, idx) => {
    const x =
      data.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (data.length - 1)) * innerW;
    const y = padTop + innerH - (item.revenue / maxVal) * innerH;
    return { ...item, x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  function formatAxisValue(val: number): string {
    if (val === 0) return '0';
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(val % 1_000_000 === 0 ? 0 : 1)}M`;
    return `${Math.round(val / 1000)}k`;
  }

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const labelStep = data.length > 10 ? Math.ceil(data.length / 7) : 1;

  return (
    <div className="relative w-full">
      {hovered && (
        <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] shadow-sm">
          <div className="font-semibold text-slate-900">
            {hovered.day} ({hovered.date})
          </div>
          <div className="font-bold text-[#2E6F40] tabular-nums">
            {formatVND(hovered.revenue)} · {hovered.orders} đơn
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[210px] w-full overflow-visible"
        role="img"
        aria-label="Biểu đồ doanh thu"
      >
        <defs>
          <linearGradient id="forestAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2E6F40" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2E6F40" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Y Labels */}
        {yTicks.map((tick, i) => {
          const y = padTop + innerH - (tick / maxVal) * innerH;
          return (
            <g key={i}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#64748B] text-[10px] font-medium tabular-nums"
              >
                {formatAxisValue(tick)}
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        <path d={areaPath} fill="url(#forestAreaGrad)" />

        {/* Line Path */}
        <path
          d={linePath}
          fill="none"
          stroke="#2E6F40"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Data Points & X Labels */}
        {points.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          const showLabel = idx % labelStep === 0 || idx === points.length - 1;
          return (
            <g
              key={pt.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5 : 3.5}
                fill="#FFFFFF"
                stroke="#2E6F40"
                strokeWidth={isHovered ? 2.5 : 2}
              />
              {showLabel && (
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[#64748B] text-[11px] font-medium"
                >
                  {pt.day}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function DashboardPage() {
  const { isAdmin } = useAuth();
  const [daysRange, setDaysRange] = useState<number>(7);
  const [summary, setSummary] = useState<BackendDashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<BackendAnalyticsOverview | null>(null);
  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [staffOrders, setStaffOrders] = useState<BackendOrder[]>([]);
  const [staffTables, setStaffTables] = useState<TableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isAdmin) {
        const [sum, ana, prods] = await Promise.all([
          dashboardService.summary(),
          analyticsService.overview(daysRange),
          productService.list().catch(() => [] as BackendProduct[]),
        ]);
        setSummary(sum);
        setAnalytics(ana);
        setProducts(prods);
      } else {
        const [ordersRes, tablesRes, prods] = await Promise.all([
          orderService.list({ limit: 30 }),
          tableService.list(),
          productService.list().catch(() => [] as BackendProduct[]),
        ]);
        setStaffOrders(ordersRes.orders);
        setStaffTables(tablesRes);
        setProducts(prods);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể tải dữ liệu tổng quan.'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, daysRange]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const productImageMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      if (p.imageUrl) map.set(p.id, p.imageUrl);
    }
    return map;
  }, [products]);

  // Derived metrics for both ADMIN and STAFF
  const recentOrders = isAdmin ? summary?.recentOrders ?? [] : staffOrders.slice(0, 6);
  const occupiedTables = isAdmin
    ? summary?.occupiedTables ?? 0
    : staffTables.filter((t) => t.status === 'OCCUPIED').length;
  const totalTables = isAdmin ? summary?.totalTables ?? 0 : staffTables.length;
  const occupancyPct = totalTables > 0 ? Math.round((occupiedTables / totalTables) * 100) : 0;

  const completedCount = isAdmin
    ? analytics?.completedOrdersCount ?? summary?.todayOrdersCount ?? 0
    : staffOrders.filter((o) => o.status === 'PAID' || o.status === 'COMPLETED').length;

  const pendingCount = isAdmin
    ? (summary?.pendingOrdersCount ?? 0) + (summary?.cookingOrdersCount ?? 0)
    : staffOrders.filter((o) => o.status === 'PENDING' || o.status === 'CONFIRMED').length;

  const lowStockCount = isAdmin ? summary?.lowStockItems.length ?? 0 : 0;

  const revenueDisplay = isAdmin
    ? (summary?.todayRevenue ?? 0) > 0
      ? summary?.todayRevenue ?? 0
      : analytics?.totalRevenue ?? 0
    : staffOrders
        .filter((o) => o.status === 'PAID' || o.status === 'COMPLETED')
        .reduce((acc, o) => acc + Number(o.finalAmount), 0);

  const revenueCaption = isAdmin
    ? (summary?.todayRevenue ?? 0) > 0
      ? `Hôm nay · ${daysRange} ngày: ${formatVND(analytics?.totalRevenue ?? 0)}`
      : `Tổng ${daysRange} ngày qua`
    : 'Tổng đơn đã hoàn tất gần đây';

  const chartData: ChartPoint[] = useMemo(() => {
    if (analytics?.dailyTrend?.length) {
      return analytics.dailyTrend.map((d) => ({
        day: d.day,
        date: d.date,
        revenue: d.revenue,
        orders: d.orders,
      }));
    }
    if (summary?.weeklyRevenue?.length) {
      return summary.weeklyRevenue;
    }
    return [];
  }, [analytics, summary]);

  // Growth indicator from daily trend
  const revenueGrowthText = useMemo(() => {
    if (chartData.length < 2) return '+0.0%';
    const last = chartData[chartData.length - 1].revenue;
    const prev = chartData[chartData.length - 2].revenue;
    if (prev <= 0) return last > 0 ? '+100%' : '0.0%';
    const pct = ((last - prev) / prev) * 100;
    return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
  }, [chartData]);

  const topDishes = useMemo(() => {
    if (isAdmin && analytics?.topProducts?.length) {
      return analytics.topProducts.slice(0, 3);
    }
    // Fallback preview from active menu if no sales yet
    return [];
  }, [isAdmin, analytics]);

  return (
    <div className="space-y-5">
      {/* Page Title & Date Subtitle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold text-slate-900">Tổng quan kinh doanh</h1>
          <p className="mt-0.5 text-[12px] text-[#64748B]">{formatVietnameseToday()}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-slate-700 transition-colors hover:border-[#2E6F40] hover:text-[#2E6F40] disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/60 px-4 py-3 text-[13px] font-medium text-[#B45309]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            Bạn đang đăng nhập với vai trò <strong>STAFF</strong>. Biểu đồ doanh thu chi tiết và
            cảnh báo tồn kho nguyên liệu chỉ khả dụng cho tài khoản <strong>ADMIN</strong>.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
          {error}
        </div>
      )}

      {loading && !summary && staffOrders.length === 0 ? (
        <div className="surface-card flex min-h-[280px] items-center justify-center">
          <div className="flex items-center gap-2.5 text-[13px] text-[#64748B]">
            <Loader2 className="h-5 w-5 animate-spin text-[#2E6F40]" />
            <span>Đang tải dữ liệu tổng quan...</span>
          </div>
        </div>
      ) : (
        <>
          {/* ROW 1: 4 Equal KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* KPI 1: Revenue */}
            <div className="surface-card p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                  <DollarSign className="h-4 w-4" />
                </div>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums">
                  ↑ {revenueGrowthText}
                </span>
              </div>
              <div className="mt-3 text-[12px] font-medium text-[#64748B]">Doanh thu</div>
              <div className="mt-1 text-[20px] font-bold tracking-tight text-slate-900 tabular-nums">
                {formatVND(revenueDisplay)}
              </div>
              <div className="mt-1 truncate text-[12px] text-[#64748B]">{revenueCaption}</div>
            </div>

            {/* KPI 2: Completed Orders */}
            <div className="surface-card p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DBEAFE] text-[#1D4ED8]">
                  <FileCheck2 className="h-4 w-4" />
                </div>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums">
                  {pendingCount > 0 ? `${pendingCount} đang xử lý` : 'Ổn định'}
                </span>
              </div>
              <div className="mt-3 text-[12px] font-medium text-[#64748B]">Số đơn hoàn thành</div>
              <div className="mt-1 text-[20px] font-bold tracking-tight text-slate-900 tabular-nums">
                {completedCount}
                <span className="ml-1.5 text-[12px] font-medium text-[#64748B]">
                  / {isAdmin ? analytics?.totalOrders ?? 0 : staffOrders.length} đơn
                </span>
              </div>
              <div className="mt-1 text-[12px] text-[#64748B]">
                Trong {daysRange} ngày gần nhất
              </div>
            </div>

            {/* KPI 3: Tables In Use */}
            <div className="surface-card p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3E8FF] text-[#7C3AED]">
                  <Armchair className="h-4 w-4" />
                </div>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums">
                  ↑ {occupancyPct}%
                </span>
              </div>
              <div className="mt-3 text-[12px] font-medium text-[#64748B]">Bàn đang sử dụng</div>
              <div className="mt-1 text-[20px] font-bold tracking-tight text-slate-900 tabular-nums">
                {occupiedTables} / {totalTables}
              </div>
              <div className="mt-1 text-[12px] text-[#64748B]">
                Còn trống {Math.max(0, totalTables - occupiedTables)} bàn
              </div>
            </div>

            {/* KPI 4: Low Stock Alert */}
            <div className="surface-card p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                {isAdmin && lowStockCount > 0 && (
                  <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                    Cần nhập
                  </span>
                )}
              </div>
              <div className="mt-3 text-[12px] font-medium text-[#64748B]">Cảnh báo nguyên liệu</div>
              <div className="mt-1 text-[20px] font-bold tracking-tight text-[#B45309] tabular-nums">
                {isAdmin ? `${lowStockCount} loại` : '—'}
              </div>
              <div className="mt-1">
                {isAdmin ? (
                  <Link
                    to="/menu?tab=inventory"
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2E6F40] hover:text-[#245833]"
                  >
                    <span>Xem chi tiết</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className="text-[12px] text-[#64748B]">Dành cho ADMIN</span>
                )}
              </div>
            </div>
          </div>

          {/* ROW 2: 60% / 40% Split — Revenue Area Chart + Recent Orders */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Left (60%): Area/Line Revenue Chart */}
            <div className="surface-card flex flex-col justify-between p-5 xl:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold text-slate-900">
                    Doanh thu {daysRange} ngày qua
                  </h2>
                  <p className="text-[12px] text-[#64748B]">
                    {isAdmin
                      ? `Lợi nhuận ước tính: ${formatVND(analytics?.netProfit ?? 0)}`
                      : 'Tổng hợp theo ngày từ hệ thống POS'}
                  </p>
                </div>
                {isAdmin && (
                  <select
                    value={daysRange}
                    onChange={(e) => setDaysRange(Number(e.target.value))}
                    className="h-8 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-2.5 text-[12px] font-medium text-slate-700 focus:border-[#2E6F40] focus:bg-white focus:outline-none cursor-pointer"
                  >
                    <option value={7}>7 ngày</option>
                    <option value={14}>14 ngày</option>
                    <option value={30}>30 ngày</option>
                  </select>
                )}
              </div>

              {isAdmin ? (
                <RevenueAreaChart data={chartData} />
              ) : (
                <div className="flex h-[210px] flex-col items-center justify-center rounded-lg border border-dashed border-[#E2E8F0] bg-[#F5F7F6]/60 text-center">
                  <TrendingUp className="mb-2 h-6 w-6 text-[#2E6F40]/60" />
                  <p className="text-[13px] font-medium text-slate-600">
                    Biểu đồ xu hướng doanh thu chỉ hiển thị cho Quản trị viên.
                  </p>
                </div>
              )}
            </div>

            {/* Right (40%): Recent Orders List */}
            <div className="surface-card flex flex-col p-5 xl:col-span-5">
              <div className="mb-3.5 flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-slate-900">Đơn hàng gần đây</h2>
                <Link
                  to="/orders"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2E6F40] hover:text-[#245833]"
                >
                  <span>Xem tất cả</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <div className="flex flex-1 items-center justify-center py-10 text-[13px] text-[#64748B]">
                  Chưa có đơn hàng nào gần đây.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {recentOrders.slice(0, 5).map((order) => {
                    const st = ORDER_STATUS_META[order.status];
                    const firstImg = order.items[0]?.product?.imageUrl;
                    return (
                      <div
                        key={order.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E2E8F0] bg-[#F5F7F6]">
                            {firstImg ? (
                              <img
                                src={firstImg}
                                alt="Món ăn"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <UtensilsCrossed className="h-4 w-4 text-[#64748B]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[13px] font-bold text-slate-900 tabular-nums">
                                #DH{order.id.slice(-4).toUpperCase()}
                              </span>
                              <span className="text-[12px] text-[#64748B] tabular-nums">
                                {formatTimeOnly(order.createdAt)}
                              </span>
                            </div>
                            <div className="truncate text-[12px] text-[#64748B]">
                              {order.table?.tableNumber ?? 'Mang về'} · {order.items.length} món
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="text-[13px] font-bold text-slate-900 tabular-nums">
                            {formatVND(order.finalAmount)}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.bg} ${st.text}`}
                          >
                            {st.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ROW 3: 60% / 40% Split — Top Selling Dishes + AI Restaurant Copilot */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Left (60%): Best Selling Dishes */}
            <div className="surface-card p-5 xl:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-slate-900">Món bán chạy</h2>
                <Link
                  to="/menu"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2E6F40] hover:text-[#245833]"
                >
                  <span>Xem chi tiết</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {topDishes.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E2E8F0] bg-[#F5F7F6]/60 px-4 py-7 text-center text-[13px] text-[#64748B]">
                  {isAdmin
                    ? 'Chưa có dữ liệu món bán chạy trong khoảng thời gian đã chọn.'
                    : 'Thống kê món bán chạy chỉ khả dụng với quyền ADMIN.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {topDishes.map((dish) => {
                    const img = productImageMap.get(dish.productId);
                    return (
                      <div
                        key={dish.productId}
                        className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F5F7F6]/60 p-3 transition-colors hover:border-[#2E6F40]/40 hover:bg-white"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E2E8F0] bg-white">
                          {img ? (
                            <img
                              src={img}
                              alt={dish.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <UtensilsCrossed className="h-5 w-5 text-[#2E6F40]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-semibold text-slate-900">
                            {dish.name}
                          </div>
                          <div className="mt-0.5 text-[12px] font-medium text-[#2E6F40] tabular-nums">
                            {dish.quantity} suất
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right (40%): AI Restaurant Copilot Banner */}
            <div className="flex flex-col justify-between rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] xl:col-span-5">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-[#2E6F40] shadow-xs ring-1 ring-[#BBF7D0]">
                  <Bot className="h-8 w-8" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] font-semibold text-[#1B3B2B]">
                      AI Restaurant Copilot
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                      Sẵn sàng
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#1B3B2B]/75">
                    Phân tích nhanh doanh thu, biên lợi nhuận món ăn và cảnh báo tồn kho nguyên liệu
                    từ dữ liệu thực.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#BBF7D0]/80 pt-3.5">
                <span className="text-[12px] font-medium text-[#15803D]">
                  {isAdmin && lowStockCount > 0
                    ? `Phát hiện ${lowStockCount} nguyên liệu cần bổ sung`
                    : 'Dữ liệu vận hành đã sẵn sàng phân tích'}
                </span>
                <button
                  type="button"
                  onClick={() => setCopilotOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2E6F40] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#245833] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Mở trợ lý AI</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Grounded AI Copilot Quick Insights Modal */}
      {copilotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[520px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#2E6F40]">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-slate-900">
                    AI Restaurant Copilot
                  </h3>
                  <p className="text-[12px] text-[#64748B]">
                    Tóm tắt trực tiếp từ dữ liệu PostgreSQL hiện tại
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCopilotOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-[13px]">
              <div className="rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] p-3.5">
                <div className="font-semibold text-[#1B3B2B]">1. Hiệu suất kinh doanh ({daysRange} ngày)</div>
                <p className="mt-1 text-slate-700">
                  Doanh thu ghi nhận{' '}
                  <strong className="tabular-nums text-[#2E6F40]">
                    {formatVND(isAdmin ? analytics?.totalRevenue ?? 0 : revenueDisplay)}
                  </strong>
                  {isAdmin && (
                    <>
                      , lợi nhuận ước tính{' '}
                      <strong className="tabular-nums text-[#2E6F40]">
                        {formatVND(analytics?.netProfit ?? 0)}
                      </strong>
                    </>
                  )}{' '}
                  với <strong className="tabular-nums">{completedCount}</strong> đơn hoàn thành.
                </p>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] p-3.5">
                <div className="font-semibold text-slate-900">2. Công suất bàn hiện tại</div>
                <p className="mt-1 text-slate-700">
                  Đang phục vụ{' '}
                  <strong className="tabular-nums">
                    {occupiedTables}/{totalTables}
                  </strong>{' '}
                  bàn ({occupancyPct}% công suất), còn{' '}
                  <strong className="tabular-nums">{Math.max(0, totalTables - occupiedTables)}</strong>{' '}
                  bàn trống sẵn sàng đón khách.
                </p>
              </div>

              {isAdmin && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FEF3C7]/50 p-3.5">
                  <div className="font-semibold text-[#B45309]">3. Cảnh báo tồn kho BOM</div>
                  {summary?.lowStockItems.length ? (
                    <ul className="mt-1.5 space-y-1 text-[12px] text-slate-700">
                      {summary.lowStockItems.slice(0, 4).map((ing) => (
                        <li key={ing.id} className="flex items-center justify-between">
                          <span>• {ing.name}</span>
                          <span className="font-semibold text-[#B45309] tabular-nums">
                            Còn {ing.stockQuantity} / {ing.minimumStock} {ing.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-slate-700">
                      Tất cả nguyên liệu hiện đều đạt trên mức tồn kho tối thiểu.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Link
                to="/menu?tab=inventory"
                onClick={() => setCopilotOpen(false)}
                className="rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Xem kho nguyên liệu
              </Link>
              <button
                type="button"
                onClick={() => setCopilotOpen(false)}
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
