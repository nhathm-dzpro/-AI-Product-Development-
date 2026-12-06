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
import { Badge } from '~/components/Badge';
import { Colors } from '~/constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import {
  dashboardService,
  orderService,
  tableService,
  type BackendDashboardSummary,
  type BackendOrder,
  type TableItem,
} from '../../services';
import { formatCompactCurrency, formatCurrency, formatDateTime } from '../../utils/format';

export default function DashboardScreen() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Admin state from /api/dashboard
  const [summary, setSummary] = useState<BackendDashboardSummary | null>(null);

  // Staff operational state from /api/orders & /api/tables (zero financial leak)
  const [staffOrders, setStaffOrders] = useState<BackendOrder[]>([]);
  const [staffTables, setStaffTables] = useState<TableItem[]>([]);

  const fetchDashboard = useCallback(async () => {
    try {
      if (isStaff) {
        const [ordersRes, tablesRes] = await Promise.all([
          orderService.list(),
          tableService.list(),
        ]);
        setStaffOrders(ordersRes.orders || []);
        setStaffTables(tablesRes || []);
      } else {
        const data = await dashboardService.summary();
        setSummary(data);
      }
      setErrorMsg(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isStaff]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchDashboard();
  };

  const quickActions = [
    { label: 'Đơn hàng', icon: 'receipt' as const, color: Colors.primary, bg: Colors.primaryLight, route: '/(tabs)/orders' },
    { label: 'Thực đơn', icon: 'restaurant' as const, color: Colors.success, bg: Colors.successLight, route: '/(tabs)/menu' },
    ...(!isStaff
      ? [
          { label: 'Kho hàng', icon: 'cube' as const, color: Colors.warning, bg: Colors.warningLight, route: '/(tabs)/inventory' },
          { label: 'AI Copilot', icon: 'sparkles' as const, color: Colors.ai, bg: Colors.aiLight, route: '/ai-copilot' },
        ]
      : [
          { label: 'Bàn QR', icon: 'qr-code' as const, color: Colors.warning, bg: Colors.warningLight, route: '/(tabs)/orders' },
          { label: 'Cài đặt', icon: 'settings' as const, color: Colors.ai, bg: Colors.aiLight, route: '/(tabs)/settings' },
        ]),
  ];

  // Computed metrics
  const staffPendingCount = staffOrders.filter((o) => o.status === 'PENDING').length;
  const staffCookingCount = staffOrders.filter((o) => o.status === 'CONFIRMED').length;
  const staffCompletedCount = staffOrders.filter((o) => o.status === 'COMPLETED' || o.status === 'PAID').length;
  const staffOccupiedTables = staffTables.filter((t) => t.status === 'OCCUPIED').length;

  const recentOrders = isStaff ? staffOrders.slice(0, 4) : (summary?.recentOrders ?? []).slice(0, 4);
  const weeklyRevenue = summary?.weeklyRevenue ?? [];
  const weeklyTotal = weeklyRevenue.reduce((sum, d) => sum + d.revenue, 0);
  const lowStockItems = summary?.lowStockItems ?? [];
  const badgeCount = isStaff ? staffPendingCount : summary?.pendingOrdersCount ?? 0;

  return (
    <View style={styles.container}>
      <Header
        title="Tổng Quan"
        subtitle={isStaff ? 'Nhân viên phục vụ (STAFF)' : 'Quản lý & Điều hành (ADMIN)'}
        rightAction={{
          icon: 'notifications',
          onPress: () => router.push('/(tabs)/orders'),
          badge: badgeCount > 0 ? badgeCount : undefined,
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        <View style={styles.greeting}>
          <Text style={styles.greetingText}>
            Chào {isStaff ? 'bạn nhân viên' : 'Quản trị viên'} {user?.name || ''}!
          </Text>
          <Text style={styles.greetingDate}>
            {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </Text>
        </View>

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={Colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={{ marginTop: 10, color: Colors.textSecondary }}>Đang đồng bộ dữ liệu...</Text>
          </View>
        ) : isStaff ? (
          <>
            {/* STAFF VIEW: Operationally focused, zero financial leak */}
            <View style={styles.statsGrid}>
              <StatCard
                title="Đơn chờ xử lý"
                value={`${staffPendingCount}`}
                change={staffPendingCount > 0 ? 'Cần xác nhận' : 'Ổn định'}
                changePositive={staffPendingCount === 0}
                icon="time"
                iconColor={Colors.warning}
                iconBg={Colors.warningLight}
                style={styles.statHalf}
              />
              <StatCard
                title="Đang chế biến"
                value={`${staffCookingCount}`}
                change="Bếp đang nấu"
                changePositive={true}
                icon="flame"
                iconColor={Colors.primary}
                iconBg={Colors.primaryLight}
                style={styles.statHalf}
              />
            </View>
            <View style={styles.statsGrid}>
              <StatCard
                title="Đã phục vụ"
                value={`${staffCompletedCount}`}
                change="Đơn hoàn tất"
                changePositive={true}
                icon="checkmark-circle"
                iconColor={Colors.success}
                iconBg={Colors.successLight}
                style={styles.statHalf}
              />
              <StatCard
                title="Bàn đang phục vụ"
                value={`${staffOccupiedTables}/${staffTables.length}`}
                change="Trạng thái bàn"
                changePositive={true}
                icon="restaurant"
                iconColor={Colors.ai}
                iconBg={Colors.aiLight}
                style={styles.statHalf}
              />
            </View>
          </>
        ) : (
          <>
            {/* ADMIN VIEW: Live Revenue, Profit, Orders, Tables */}
            <View style={styles.statsGrid}>
              <StatCard
                title="Doanh thu hôm nay"
                value={formatCompactCurrency(summary?.todayRevenue ?? 0)}
                change={`${summary?.todayOrdersCount ?? 0} đơn`}
                changePositive={true}
                icon="cash"
                iconColor={Colors.success}
                iconBg={Colors.successLight}
                style={styles.statHalf}
              />
              <StatCard
                title="Đơn chờ / đang nấu"
                value={`${(summary?.pendingOrdersCount ?? 0) + (summary?.cookingOrdersCount ?? 0)}`}
                change={`${summary?.pendingOrdersCount ?? 0} chờ`}
                changePositive={(summary?.pendingOrdersCount ?? 0) === 0}
                icon="receipt"
                iconColor={Colors.primary}
                iconBg={Colors.primaryLight}
                style={styles.statHalf}
              />
            </View>
            <View style={styles.statsGrid}>
              <StatCard
                title="Lợi nhuận ròng"
                value={formatCompactCurrency(summary?.todayProfit ?? 0)}
                change={`Chi: ${formatCompactCurrency(summary?.todayExpenses ?? 0)}`}
                changePositive={(summary?.todayProfit ?? 0) >= 0}
                icon="trending-up"
                iconColor={Colors.ai}
                iconBg={Colors.aiLight}
                style={styles.statHalf}
              />
              <StatCard
                title="Bàn có khách"
                value={`${summary?.occupiedTables ?? 0}/${summary?.totalTables ?? 0}`}
                change="Hoạt động"
                changePositive={true}
                icon="restaurant"
                iconColor={Colors.warning}
                iconBg={Colors.warningLight}
                style={styles.statHalf}
              />
            </View>
          </>
        )}

        {/* Quick Actions */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Thao tác nhanh</Text>
          <View style={styles.actionsRow}>
            {quickActions.map((action, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => router.push(action.route as never)}
                style={styles.actionItem}
                activeOpacity={0.75}
              >
                <View style={[styles.actionIcon, { backgroundColor: action.bg }]}>
                  <Ionicons name={action.icon} size={22} color={action.color} />
                </View>
                <Text style={styles.actionLabel}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Revenue Chart: Admin Only */}
        {!isStaff && weeklyRevenue.length > 0 ? (
          <Card style={styles.card}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Doanh thu 7 ngày</Text>
              <Text style={styles.sectionTotal}>{formatCompactCurrency(weeklyTotal)}</Text>
            </View>
            <BarChart
              data={weeklyRevenue.map((d) => ({
                label: d.day,
                value: d.revenue,
              }))}
              height={130}
              activeIndex={weeklyRevenue.length - 1}
            />
          </Card>
        ) : null}

        {/* Low Stock Alerts: Admin Only */}
        {!isStaff && lowStockItems.length > 0 ? (
          <Card style={styles.card}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Cảnh báo tồn kho ({lowStockItems.length})</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/inventory')} activeOpacity={0.7}>
                <Text style={styles.seeAll}>Xem tất cả</Text>
              </TouchableOpacity>
            </View>
            {lowStockItems.map((item) => (
              <View key={item.id} style={styles.alertRow}>
                <View
                  style={[
                    styles.alertDot,
                    { backgroundColor: item.status === 'out_of_stock' ? Colors.danger : Colors.warning },
                  ]}
                />
                <Text style={styles.alertName}>{item.name}</Text>
                <View style={styles.alertRight}>
                  <Badge
                    label={
                      item.status === 'out_of_stock'
                        ? 'Hết hàng'
                        : `${item.stockQuantity} ${item.unit}`
                    }
                    variant={item.status === 'out_of_stock' ? 'danger' : 'warning'}
                  />
                </View>
              </View>
            ))}
          </Card>
        ) : null}

        {/* Recent Orders */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Đơn hàng gần đây</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/orders')} activeOpacity={0.7}>
            <Text style={styles.seeAll}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>
        {recentOrders.length === 0 ? (
          <Card style={styles.card}>
            <Text style={{ fontSize: 13, color: Colors.textSecondary, textAlign: 'center' }}>
              Chưa có đơn hàng nào gần đây.
            </Text>
          </Card>
        ) : (
          recentOrders.map((order) => (
            <TouchableOpacity
              key={order.id}
              style={styles.orderRowCard}
              onPress={() => router.push('/(tabs)/orders')}
              activeOpacity={0.8}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.orderCode}>#{order.id.slice(-6).toUpperCase()}</Text>
                  <Text style={styles.orderTable}>{order.table?.tableNumber ?? 'Bàn QR'}</Text>
                </View>
                <Text style={styles.orderItemsText} numberOfLines={1}>
                  {(order.items || []).map((i) => `${i.quantity}× ${i.product?.name ?? 'Món'}`).join(', ')}
                </Text>
                <Text style={{ fontSize: 11, color: Colors.textSecondary }}>
                  {formatDateTime(order.createdAt)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Badge
                  label={order.status}
                  variant={
                    order.status === 'COMPLETED' || order.status === 'PAID'
                      ? 'success'
                      : order.status === 'CANCELLED'
                      ? 'danger'
                      : order.status === 'CONFIRMED'
                      ? 'primary'
                      : 'warning'
                  }
                />
                <Text style={styles.orderAmount}>{formatCurrency(order.finalAmount || order.totalAmount)}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 14 },
  greeting: { marginBottom: 2 },
  greetingText: { fontSize: 17, fontWeight: '700', color: Colors.text },
  greetingDate: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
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
  card: { marginBottom: 0 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  sectionTotal: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  seeAll: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  actionItem: { alignItems: 'center', gap: 7, flex: 1 },
  actionIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 11, fontWeight: '600', color: Colors.text, textAlign: 'center' },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 10,
  },
  alertDot: { width: 8, height: 8, borderRadius: 4 },
  alertName: { flex: 1, fontSize: 14, color: Colors.text, fontWeight: '500' },
  alertRight: { alignItems: 'flex-end' },
  orderRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 14,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 2,
    gap: 10,
  },
  orderCode: { fontSize: 14, fontWeight: '800', color: Colors.text },
  orderTable: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primaryDark,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  orderItemsText: { fontSize: 12, color: Colors.textSecondary },
  orderAmount: { fontSize: 14, fontWeight: '700', color: Colors.primary },
});
