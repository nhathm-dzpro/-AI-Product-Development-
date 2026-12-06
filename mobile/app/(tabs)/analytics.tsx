import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '~/components/Header';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card } from '../../components/ui/Card';
import { BarChart } from '~/components/charts/BarChart';
import { LineChart } from '~/components/charts/LineChart';
import { Colors } from '~/constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import { analyticsService, type BackendAnalyticsOverview } from '../../services';
import { formatCompactCurrency } from '../../utils/format';

const FILTERS = [
  { label: '7 ngày', days: 7 },
  { label: '30 ngày', days: 30 },
  { label: '3 tháng', days: 90 },
  { label: '1 năm', days: 365 },
] as const;

export default function AnalyticsScreen() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [activeFilter, setActiveFilter] = useState(0);
  const [data, setData] = useState<BackendAnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedDays = FILTERS[activeFilter]?.days ?? 7;

  const fetchAnalytics = useCallback(async () => {
    if (isStaff) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await analyticsService.overview(selectedDays);
      setData(res);
      setErrorMsg(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải báo cáo phân tích';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isStaff, selectedDays]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchAnalytics();
  };

  if (isStaff) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Ionicons name="lock-closed" size={64} color={Colors.danger} />
        <Text style={{ fontSize: 20, fontWeight: '800', color: Colors.text, marginTop: 16 }}>
          Truy cập bị từ chối
        </Text>
        <Text style={{ fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>
          Màn hình thống kê doanh thu và báo cáo tài chính chỉ dành riêng cho Quản trị viên (ADMIN).
        </Text>
        <TouchableOpacity
          onPress={() => router.replace('/(tabs)/orders')}
          style={{
            backgroundColor: Colors.primary,
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderRadius: 12,
            marginTop: 20,
          }}
        >
          <Text style={{ color: Colors.white, fontWeight: '700' }}>Về màn hình Đơn hàng</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const totalRevenue = data?.totalRevenue ?? 0;
  const totalExpenses = data?.totalExpenses ?? 0;
  const netProfit = data?.netProfit ?? 0;
  const totalOrders = data?.totalOrders ?? 0;
  const dailyTrend = data?.dailyTrend ?? [];
  const topProducts = data?.topProducts ?? [];
  const profitMarginPct = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;
  const maxTopRevenue = topProducts[0]?.revenue ?? 1;

  return (
    <View style={styles.container}>
      <Header title="Phân tích" subtitle="Hiệu suất kinh doanh thực tế" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {/* Date filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          <View style={styles.filters}>
            {FILTERS.map((f, i) => (
              <TouchableOpacity
                key={f.days}
                onPress={() => setActiveFilter(i)}
                style={[styles.filterBtn, activeFilter === i && styles.filterActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterText, activeFilter === i && styles.filterTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={Colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={{ paddingVertical: 50, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={{ marginTop: 10, color: Colors.textSecondary }}>Đang tính toán số liệu tài chính...</Text>
          </View>
        ) : (
          <>
            {/* Summary stats */}
            <View style={styles.statsGrid}>
              <StatCard
                title="Doanh thu"
                value={formatCompactCurrency(totalRevenue)}
                change={`${data?.completedOrdersCount ?? 0} đơn xong`}
                changePositive
                icon="cash"
                iconColor={Colors.success}
                iconBg={Colors.successLight}
                style={styles.statHalf}
              />
              <StatCard
                title="Chi phí"
                value={formatCompactCurrency(totalExpenses)}
                change={FILTERS[activeFilter]?.label ?? '7 ngày'}
                changePositive={false}
                icon="trending-down"
                iconColor={Colors.danger}
                iconBg={Colors.dangerLight}
                style={styles.statHalf}
              />
            </View>
            <View style={styles.statsGrid}>
              <StatCard
                title="Lợi nhuận ròng"
                value={formatCompactCurrency(netProfit)}
                change={`${profitMarginPct}% biên LN`}
                changePositive={netProfit >= 0}
                icon="trending-up"
                iconColor={Colors.ai}
                iconBg={Colors.aiLight}
                style={styles.statHalf}
              />
              <StatCard
                title="Tổng đơn"
                value={`${totalOrders}`}
                change={`Hôm nay: ${data?.today?.orders ?? 0}`}
                changePositive
                icon="receipt"
                iconColor={Colors.primary}
                iconBg={Colors.primaryLight}
                style={styles.statHalf}
              />
            </View>

            {/* Revenue Bar Chart */}
            {dailyTrend.length > 0 ? (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>Doanh thu theo ngày</Text>
                <Text style={styles.cardSubtitle}>{dailyTrend.length} ngày gần nhất</Text>
                <View style={{ marginTop: 16 }}>
                  <BarChart
                    data={dailyTrend.map((d) => ({ label: d.day, value: d.revenue, color: Colors.primary }))}
                    height={140}
                    showValues={false}
                    activeIndex={dailyTrend.length - 1}
                  />
                </View>
              </Card>
            ) : null}

            {/* Profit Line Chart */}
            {dailyTrend.length >= 2 ? (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>Lợi nhuận theo ngày</Text>
                <Text style={styles.cardSubtitle}>Xu hướng {dailyTrend.length} ngày</Text>
                <View style={{ marginTop: 8 }}>
                  <LineChart
                    data={dailyTrend.map((d) => ({ label: d.day, value: d.revenue - d.expenses }))}
                    color={Colors.success}
                    height={140}
                  />
                </View>
              </Card>
            ) : null}

            {/* Order trend */}
            {dailyTrend.length > 0 ? (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>Số đơn hoàn thành</Text>
                <Text style={styles.cardSubtitle}>Theo từng ngày</Text>
                <View style={{ marginTop: 16 }}>
                  <BarChart data={dailyTrend.map((d) => ({ label: d.day, value: d.orders }))} height={120} />
                </View>
              </Card>
            ) : null}

            {/* Top Products */}
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Top món bán chạy</Text>
              <Text style={styles.cardSubtitle}>Doanh thu từ đơn COMPLETED / PAID</Text>
              {topProducts.length === 0 ? (
                <Text style={{ marginTop: 12, fontSize: 13, color: Colors.textSecondary }}>
                  Chưa có dữ liệu bán hàng trong khoảng thời gian này.
                </Text>
              ) : (
                <View style={{ marginTop: 12, gap: 12 }}>
                  {topProducts.map((p, i) => {
                    const pct = maxTopRevenue > 0 ? (p.revenue / maxTopRevenue) * 100 : 0;
                    return (
                      <View key={p.productId}>
                        <View style={styles.productRow}>
                          <View style={styles.productRank}>
                            <Text style={styles.rankText}>#{i + 1}</Text>
                          </View>
                          <Text style={styles.productName} numberOfLines={1}>
                            {p.name}
                          </Text>
                          <Text style={styles.productRevenue}>{formatCompactCurrency(p.revenue)}</Text>
                        </View>
                        <View style={styles.progressBg}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${pct}%`,
                                backgroundColor:
                                  i === 0 ? Colors.primary : i === 1 ? Colors.primaryLight : Colors.gray200,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.productOrders}>
                          {p.quantity} phần ({p.orders} lượt gọi)
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>

            {/* Profit margin */}
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Biên lợi nhuận</Text>
              <View style={styles.marginRow}>
                <View style={styles.marginCircle}>
                  <Text style={styles.marginPct}>{profitMarginPct}%</Text>
                  <Text style={styles.marginLabel}>Lợi nhuận</Text>
                </View>
                <View style={styles.marginDetails}>
                  <View style={styles.marginItem}>
                    <View style={[styles.marginDot, { backgroundColor: Colors.success }]} />
                    <Text style={styles.marginItemLabel}>Doanh thu</Text>
                    <Text style={styles.marginItemValue}>{formatCompactCurrency(totalRevenue)}</Text>
                  </View>
                  <View style={styles.marginItem}>
                    <View style={[styles.marginDot, { backgroundColor: Colors.danger }]} />
                    <Text style={styles.marginItemLabel}>Chi phí</Text>
                    <Text style={styles.marginItemValue}>{formatCompactCurrency(totalExpenses)}</Text>
                  </View>
                  <View
                    style={[
                      styles.marginItem,
                      { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 8, marginTop: 4 },
                    ]}
                  >
                    <View style={[styles.marginDot, { backgroundColor: Colors.primary }]} />
                    <Text style={[styles.marginItemLabel, { fontWeight: '700' }]}>Lợi nhuận</Text>
                    <Text
                      style={[
                        styles.marginItemValue,
                        { color: netProfit >= 0 ? Colors.success : Colors.danger, fontWeight: '800' },
                      ]}
                    >
                      {formatCompactCurrency(netProfit)}
                    </Text>
                  </View>
                </View>
              </View>
            </Card>
          </>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 14 },
  filterScroll: { marginBottom: 2 },
  filters: { flexDirection: 'row', gap: 8, paddingRight: 16 },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  filterTextActive: { color: Colors.white },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    padding: 12,
    borderRadius: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: Colors.danger, fontWeight: '600' },
  statsGrid: { flexDirection: 'row', gap: 12 },
  statHalf: { flex: 1 },
  card: {},
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  cardSubtitle: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  productRank: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
  productName: { flex: 1, fontSize: 13, fontWeight: '600', color: Colors.text },
  productRevenue: { fontSize: 13, fontWeight: '700', color: Colors.text },
  progressBg: { height: 5, backgroundColor: Colors.gray100, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  productOrders: { fontSize: 11, color: Colors.textSecondary, marginTop: 3 },
  marginRow: { flexDirection: 'row', gap: 16, marginTop: 12, alignItems: 'center' },
  marginCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 6,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marginPct: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  marginLabel: { fontSize: 10, color: Colors.textSecondary },
  marginDetails: { flex: 1, gap: 8 },
  marginItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  marginDot: { width: 8, height: 8, borderRadius: 4 },
  marginItemLabel: { flex: 1, fontSize: 13, color: Colors.text },
  marginItemValue: { fontSize: 13, fontWeight: '600', color: Colors.text },
});
