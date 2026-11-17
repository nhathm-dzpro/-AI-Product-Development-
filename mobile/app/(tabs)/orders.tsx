import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '~/components/Header';
import { SearchBar } from '~/components/SearchBar';
import { Badge } from '~/components/Badge';
import { Button } from '../../components/ui/Button';
import { Colors } from '~/constants/Colors';
import { orderService, type BackendOrder } from '../../services';
import { useAuth } from '../../contexts/AuthContext';

const STATUS_TABS: { label: string; value: string }[] = [
  { label: 'Tất cả', value: 'all' },
  { label: 'Chờ nấu', value: 'PENDING' },
  { label: 'Đang nấu', value: 'CONFIRMED' },
  { label: 'Hoàn thành', value: 'COMPLETED' },
  { label: 'Đã huỷ', value: 'CANCELLED' },
];

const statusColor: Record<string, string> = {
  all: Colors.text,
  PENDING: Colors.warning,
  CONFIRMED: Colors.primary,
  COMPLETED: Colors.success,
  CANCELLED: Colors.danger,
};

const formatVND = (value: number | string) => {
  const num = typeof value === 'number' ? value : Number(value) || 0;
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
};

export default function OrdersScreen() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [activeStatus, setActiveStatus] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<BackendOrder | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      const data = await orderService.list();
      setOrders(data.orders || []);
    } catch (err: any) {
      console.warn('Could not fetch orders from API:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const handleUpdateStatus = async (orderId: string, targetStatus: string) => {
    setUpdatingId(orderId);
    try {
      const updated = await orderService.updateStatus(orderId, targetStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o)));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, ...updated } : null));
      }
      if (targetStatus === 'COMPLETED') {
        Alert.alert(
          'Đơn hoàn tất & Đã trừ kho',
          'Đơn hàng đã được đánh dấu phục vụ. Hệ thống đã tự động tính định lượng và trừ trực tiếp vào kho nguyên liệu!'
        );
      }
    } catch (err: any) {
      Alert.alert('Lỗi cập nhật trạng thái', err?.message || 'Không thể cập nhật đơn hàng');
    } finally {
      setUpdatingId(null);
    }
  };

  const pendingCount = useMemo(() => {
    return orders.filter((o) => o.status === 'PENDING').length;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const tableName = o.table?.tableNumber || 'Bàn QR';
      const orderId = o.id.toLowerCase();
      const matchSearch =
        search.trim() === '' ||
        orderId.includes(search.toLowerCase()) ||
        tableName.toLowerCase().includes(search.toLowerCase());
      const matchStatus = activeStatus === 'all' || o.status === activeStatus;
      return matchSearch && matchStatus;
    });
  }, [orders, search, activeStatus]);

  const completedTotal = useMemo(() => {
    return orders
      .filter((o) => o.status === 'COMPLETED')
      .reduce((sum, o) => sum + Number(o.finalAmount || o.totalAmount || 0), 0);
  }, [orders]);

  return (
    <View style={styles.container}>
      <Header
        title="Quản lý Đơn hàng"
        subtitle={`${pendingCount} đơn chờ nấu • ${isStaff ? 'STAFF Phục vụ' : 'ADMIN'}`}
        rightAction={{ icon: 'refresh', onPress: onRefresh, badge: pendingCount > 0 ? pendingCount : undefined }}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {/* Summary Row */}
        <View style={styles.revRow}>
          <View style={styles.revItem}>
            <Text style={[styles.revValue, { color: Colors.warning }]}>{pendingCount}</Text>
            <Text style={styles.revLabel}>Đơn chờ xác nhận</Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revItem}>
            <Text style={[styles.revValue, { color: Colors.primary }]}>
              {orders.filter((o) => o.status === 'CONFIRMED').length}
            </Text>
            <Text style={styles.revLabel}>Đang nấu (COOKING)</Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revItem}>
            <Text style={[styles.revValue, { color: Colors.success }]}>
              {orders.filter((o) => o.status === 'COMPLETED').length}
            </Text>
            <Text style={styles.revLabel}>Hoàn tất phục vụ</Text>
          </View>
        </View>

        <SearchBar value={search} onChangeText={setSearch} placeholder="Tìm mã đơn, tên bàn..." />

        {/* Status Filter Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.tabs}>
            {STATUS_TABS.map((tab) => {
              const count = tab.value === 'all' ? orders.length : orders.filter((o) => o.status === tab.value).length;
              const isActive = activeStatus === tab.value;
              return (
                <TouchableOpacity
                  key={tab.value}
                  onPress={() => setActiveStatus(tab.value)}
                  style={[styles.tab, isActive && { borderBottomColor: statusColor[tab.value] ?? Colors.primary, borderBottomWidth: 2 }]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.tabText, isActive && { color: statusColor[tab.value] ?? Colors.primary }]}>
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.tabBadge,
                      { backgroundColor: isActive ? (statusColor[tab.value] || Colors.primary) + '20' : Colors.gray100 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabBadgeText,
                        { color: isActive ? statusColor[tab.value] || Colors.primary : Colors.textSecondary },
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Loading Spinner */}
        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={{ marginTop: 10, color: Colors.textSecondary }}>Đang tải danh sách đơn...</Text>
          </View>
        ) : filteredOrders.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={48} color={Colors.gray300} />
            <Text style={styles.emptyTitle}>Không có đơn hàng</Text>
            <Text style={styles.emptySubtitle}>Không tìm thấy đơn hàng nào phù hợp với bộ lọc</Text>
          </View>
        ) : (
          filteredOrders.map((order) => {
            const tableName = order.table?.tableNumber || 'Bàn QR';
            const timeStr = new Date(order.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
            const isUpdating = updatingId === order.id;

            return (
              <View key={order.id} style={styles.orderCard}>
                <TouchableOpacity
                  onPress={() => setSelectedOrder(order)}
                  activeOpacity={0.8}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderLeft}>
                      <Text style={styles.orderId}>#{order.id.slice(-6).toUpperCase()}</Text>
                      <View style={styles.tableTag}>
                        <Ionicons name="restaurant" size={12} color={Colors.primary} />
                        <Text style={styles.tableTagText}>{tableName}</Text>
                      </View>
                    </View>

                    <Badge
                      label={
                        order.status === 'PENDING'
                          ? 'Chờ nấu'
                          : order.status === 'CONFIRMED'
                          ? 'Đang nấu'
                          : order.status === 'COMPLETED'
                          ? 'Đã phục vụ'
                          : 'Đã huỷ'
                      }
                      variant={
                        order.status === 'COMPLETED'
                          ? 'success'
                          : order.status === 'CANCELLED'
                          ? 'danger'
                          : order.status === 'CONFIRMED'
                          ? 'primary'
                          : 'warning'
                      }
                    />
                  </View>

                  {/* Items preview */}
                  <View style={styles.itemsPreview}>
                    {(order.items || []).slice(0, 3).map((item, i) => (
                      <Text key={i} style={styles.previewItemText}>
                        {item.quantity}× {item.product?.name ?? 'Món ăn'} ({formatVND(item.subtotal)})
                      </Text>
                    ))}
                    {(order.items || []).length > 3 ? (
                      <Text style={styles.moreItemsText}>+{(order.items || []).length - 3} món khác...</Text>
                    ) : null}
                  </View>

                  <View style={styles.cardFooter}>
                    <Text style={styles.cardTime}>{timeStr} • {order.paymentMethod}</Text>
                    <Text style={styles.cardTotal}>{formatVND(order.finalAmount || order.totalAmount)}</Text>
                  </View>
                </TouchableOpacity>

                {/* Workflow Action Buttons for STAFF & ADMIN */}
                <View style={styles.cardActionRow}>
                  {order.status === 'PENDING' ? (
                    <>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnPrimary]}
                        onPress={() => handleUpdateStatus(order.id, 'COOKING')}
                        disabled={isUpdating}
                      >
                        {isUpdating ? (
                          <ActivityIndicator size="small" color={Colors.white} />
                        ) : (
                          <>
                            <Ionicons name="flame" size={15} color={Colors.white} />
                            <Text style={styles.actionBtnText}>Xác nhận nấu (COOKING)</Text>
                          </>
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnDanger]}
                        onPress={() => handleUpdateStatus(order.id, 'CANCELLED')}
                        disabled={isUpdating}
                      >
                        <Text style={styles.actionBtnDangerText}>Huỷ</Text>
                      </TouchableOpacity>
                    </>
                  ) : order.status === 'CONFIRMED' ? (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.actionBtnSuccess]}
                      onPress={() => handleUpdateStatus(order.id, 'COMPLETED')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? (
                        <ActivityIndicator size="small" color={Colors.white} />
                      ) : (
                        <>
                          <Ionicons name="checkmark-done" size={16} color={Colors.white} />
                          <Text style={styles.actionBtnText}>Hoàn tất phục vụ & Trừ kho (COMPLETED)</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  ) : order.status === 'COMPLETED' ? (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.actionBtnPaid]}
                      onPress={() => handleUpdateStatus(order.id, 'PAID')}
                      disabled={isUpdating}
                    >
                      <Ionicons name="card" size={15} color={Colors.primaryDark} />
                      <Text style={styles.actionBtnPaidText}>Xác nhận thanh toán (PAID)</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Order Detail Modal */}
      <Modal
        visible={!!selectedOrder}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedOrder(null)}
      >
        {selectedOrder ? (
          <View style={detailStyles.container}>
            <View style={detailStyles.handle} />
            <View style={detailStyles.header}>
              <View>
                <Text style={detailStyles.orderId}>Đơn #{selectedOrder.id.slice(-6).toUpperCase()}</Text>
                <Text style={detailStyles.orderTime}>
                  {new Date(selectedOrder.createdAt).toLocaleString('vi-VN')}
                </Text>
              </View>
              <Badge
                label={
                  selectedOrder.status === 'PENDING'
                    ? 'Chờ nấu'
                    : selectedOrder.status === 'CONFIRMED'
                    ? 'Đang nấu'
                    : selectedOrder.status === 'COMPLETED'
                    ? 'Đã phục vụ'
                    : 'Đã huỷ'
                }
                variant={
                  selectedOrder.status === 'COMPLETED'
                    ? 'success'
                    : selectedOrder.status === 'CANCELLED'
                    ? 'danger'
                    : selectedOrder.status === 'CONFIRMED'
                    ? 'primary'
                    : 'warning'
                }
              />
            </View>

            <ScrollView contentContainerStyle={detailStyles.body} showsVerticalScrollIndicator={false}>
              <View style={detailStyles.infoGrid}>
                <View style={detailStyles.infoItem}>
                  <Ionicons name="restaurant" size={16} color={Colors.primary} />
                  <View>
                    <Text style={detailStyles.infoLabel}>Bàn số</Text>
                    <Text style={detailStyles.infoValue}>{selectedOrder.table?.tableNumber || 'Bàn QR'}</Text>
                  </View>
                </View>
                <View style={detailStyles.infoItem}>
                  <Ionicons name="cash" size={16} color={Colors.primary} />
                  <View>
                    <Text style={detailStyles.infoLabel}>Thanh toán</Text>
                    <Text style={detailStyles.infoValue}>{selectedOrder.paymentMethod}</Text>
                  </View>
                </View>
              </View>

              <Text style={detailStyles.sectionTitle}>Danh sách món</Text>
              {(selectedOrder.items || []).map((item, i) => (
                <View key={i} style={detailStyles.itemRow}>
                  <View style={detailStyles.itemQty}>
                    <Text style={detailStyles.itemQtyText}>{item.quantity}</Text>
                  </View>
                  <Text style={detailStyles.itemName}>{item.product?.name ?? 'Món ăn'}</Text>
                  <Text style={detailStyles.itemPrice}>{formatVND(item.subtotal)}</Text>
                </View>
              ))}

              <View style={detailStyles.totalRow}>
                <Text style={detailStyles.totalLabel}>Tổng cộng</Text>
                <Text style={detailStyles.totalValue}>
                  {formatVND(selectedOrder.finalAmount || selectedOrder.totalAmount)}
                </Text>
              </View>

              {/* Status Action in Modal */}
              <View style={{ marginTop: 16, gap: 10 }}>
                {selectedOrder.status === 'PENDING' ? (
                  <Button
                    label="Bắt đầu chuẩn bị (COOKING)"
                    onPress={() => handleUpdateStatus(selectedOrder.id, 'COOKING')}
                    variant="primary"
                    fullWidth
                  />
                ) : selectedOrder.status === 'CONFIRMED' ? (
                  <Button
                    label="Hoàn tất phục vụ & Trừ kho (COMPLETED)"
                    onPress={() => handleUpdateStatus(selectedOrder.id, 'COMPLETED')}
                    variant="success"
                    fullWidth
                  />
                ) : selectedOrder.status === 'COMPLETED' ? (
                  <Button
                    label="Xác nhận thanh toán (PAID)"
                    onPress={() => handleUpdateStatus(selectedOrder.id, 'PAID')}
                    variant="secondary"
                    fullWidth
                  />
                ) : null}

                {selectedOrder.status === 'PENDING' ? (
                  <Button
                    label="Huỷ đơn hàng"
                    onPress={() => handleUpdateStatus(selectedOrder.id, 'CANCELLED')}
                    variant="danger"
                    fullWidth
                  />
                ) : null}

                <Button label="Đóng" onPress={() => setSelectedOrder(null)} variant="secondary" fullWidth />
              </View>
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

const detailStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white, paddingHorizontal: 20, paddingTop: 12 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  orderId: { fontSize: 20, fontWeight: '800', color: Colors.text },
  orderTime: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  body: { gap: 14, paddingBottom: 30 },
  infoGrid: { flexDirection: 'row', gap: 8 },
  infoItem: {
    flex: 1, flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: Colors.gray100, padding: 12, borderRadius: 12,
  },
  infoLabel: { fontSize: 11, color: Colors.textSecondary },
  infoValue: { fontSize: 13, fontWeight: '700', color: Colors.text, marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.text, marginTop: 6 },
  itemRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  itemQty: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  itemQtyText: { fontSize: 13, fontWeight: '800', color: Colors.primaryDark },
  itemName: { flex: 1, fontSize: 14, color: Colors.text },
  itemPrice: { fontSize: 14, fontWeight: '700', color: Colors.text },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 12, borderTopWidth: 2, borderTopColor: Colors.border,
  },
  totalLabel: { fontSize: 15, fontWeight: '700', color: Colors.text },
  totalValue: { fontSize: 20, fontWeight: '800', color: Colors.primary },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 12 },
  revRow: {
    flexDirection: 'row', backgroundColor: Colors.white, borderRadius: 16,
    padding: 16, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 3,
  },
  revItem: { flex: 1, alignItems: 'center' },
  revValue: { fontSize: 18, fontWeight: '800', color: Colors.text },
  revLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: 2, textAlign: 'center' },
  revDivider: { width: 1, backgroundColor: Colors.border, marginVertical: 4 },
  tabs: { flexDirection: 'row', gap: 4, paddingRight: 16 },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  tabBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 20 },
  tabBadgeText: { fontSize: 11, fontWeight: '700' },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary },
  emptySubtitle: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingHorizontal: 40 },
  orderCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
    gap: 8,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orderId: { fontSize: 15, fontWeight: '800', color: Colors.text },
  tableTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tableTagText: { fontSize: 12, fontWeight: '700', color: Colors.primaryDark },
  itemsPreview: { gap: 3, paddingVertical: 4 },
  previewItemText: { fontSize: 13, color: Colors.text },
  moreItemsText: { fontSize: 12, color: Colors.textSecondary, fontStyle: 'italic' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  cardTime: { fontSize: 12, color: Colors.textSecondary },
  cardTotal: { fontSize: 16, fontWeight: '800', color: Colors.primary },
  cardActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  actionBtnPrimary: { backgroundColor: Colors.primary },
  actionBtnSuccess: { backgroundColor: Colors.success },
  actionBtnPaid: { backgroundColor: Colors.primaryLight },
  actionBtnDanger: { backgroundColor: Colors.dangerLight, flex: 0.3 },
  actionBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  actionBtnPaidText: { color: Colors.primaryDark, fontWeight: '700', fontSize: 13 },
  actionBtnDangerText: { color: Colors.danger, fontWeight: '700', fontSize: 13 },
});
