import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  Platform,
} from 'react-native';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { Header } from '~/components/Header';
import { SearchBar } from '~/components/SearchBar';
import { Badge } from '~/components/Badge';
import { Button } from '../../components/ui/Button';
import { InvoiceReceiptModal } from '../../components/InvoiceReceiptModal';
import { PaymentCheckoutModal } from '../../components/PaymentCheckoutModal';
import { Colors } from '~/constants/Colors';
import {
  invoiceService,
  orderService,
  type BackendInvoice,
  type BackendOrder,
} from '../../services';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDateTime } from '../../utils/format';

const POLL_INTERVAL_MS = 7000;

const STATUS_TABS: { label: string; value: string }[] = [
  { label: 'Tất cả', value: 'all' },
  { label: 'Chờ nấu', value: 'PENDING' },
  { label: 'Đang nấu', value: 'CONFIRMED' },
  { label: 'Đã phục vụ', value: 'COMPLETED' },
  { label: 'Đã thanh toán', value: 'PAID' },
  { label: 'Đã huỷ', value: 'CANCELLED' },
];

const statusColor: Record<string, string> = {
  all: Colors.text,
  PENDING: Colors.warning,
  CONFIRMED: Colors.primary,
  COMPLETED: Colors.success,
  PAID: Colors.ai,
  CANCELLED: Colors.danger,
};

function getStatusLabel(status: BackendOrder['status']): string {
  switch (status) {
    case 'PENDING':
      return 'Chờ nấu';
    case 'CONFIRMED':
      return 'Đang nấu';
    case 'COMPLETED':
      return 'Đã phục vụ';
    case 'PAID':
      return 'Đã thanh toán';
    case 'CANCELLED':
      return 'Đã huỷ';
  }
}

function getStatusVariant(status: BackendOrder['status']): 'warning' | 'primary' | 'success' | 'danger' {
  switch (status) {
    case 'COMPLETED':
    case 'PAID':
      return 'success';
    case 'CANCELLED':
      return 'danger';
    case 'CONFIRMED':
      return 'primary';
    default:
      return 'warning';
  }
}

export default function OrdersScreen() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeStatus, setActiveStatus] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<BackendOrder | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<BackendOrder | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [invoiceLoadingId, setInvoiceLoadingId] = useState<string | null>(null);
  const [activeInvoice, setActiveInvoice] = useState<BackendInvoice | null>(null);
  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const inFlightRef = useRef(false);

  const fetchOrders = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const data = await orderService.list();
      setOrders(data.orders || []);
      setErrorMsg(null);
      setLastUpdated(new Date());
      setSelectedOrder((prev) => {
        if (!prev) return null;
        return (data.orders || []).find((o) => o.id === prev.id) ?? prev;
      });
    } catch (err: unknown) {
      if (!silent) {
        const msg = err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng';
        setErrorMsg(msg);
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrders(false);
    const timer = setInterval(() => {
      void fetchOrders(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [fetchOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchOrders(false);
  };

  const handleOpenCheckout = (order: BackendOrder) => {
    setSelectedOrder(null);
    setCheckoutOrder(order);
  };

  const handleCheckoutPaid = (invoice: BackendInvoice) => {
    const paidOrderId = invoice.orderId;
    setCheckoutOrder(null);
    setOrders((prev) =>
      prev.map((o) =>
        o.id === paidOrderId
          ? {
              ...o,
              status: 'PAID',
              paymentStatus: 'PAID',
              table: o.table ? { ...o.table, status: 'AVAILABLE' } : o.table,
            }
          : o
      )
    );
    setActiveInvoice(invoice);
    setInvoiceModalVisible(true);
    void fetchOrders(true);
  };

  const handleUpdateStatus = async (orderId: string, targetStatus: string) => {
    if (targetStatus === 'PAID') {
      const target = orders.find((o) => o.id === orderId) ?? selectedOrder;
      if (target) {
        handleOpenCheckout(target);
      }
      return;
    }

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
          'Đơn hàng đã hoàn tất phục vụ. Hệ thống đã tính định lượng Recipe và trừ kho nguyên liệu trong transaction!'
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể cập nhật đơn hàng';
      setErrorMsg(msg);
      Alert.alert('Lỗi cập nhật trạng thái', msg);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenInvoice = async (order: BackendOrder) => {
    setInvoiceLoadingId(order.id);
    try {
      let invoice: BackendInvoice;
      try {
        invoice = await invoiceService.getByOrderId(order.id);
      } catch {
        // Fallback for historical PAID orders created before Invoice table existed
        invoice = await invoiceService.createFromOrder(order.id);
      }
      setSelectedOrder(null);
      setActiveInvoice(invoice);
      setInvoiceModalVisible(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải hóa đơn cho đơn hàng này';
      setErrorMsg(msg);
      Alert.alert('Lỗi tải hóa đơn', msg);
    } finally {
      setInvoiceLoadingId(null);
    }
  };

  const pendingCount = useMemo(() => {
    return orders.filter((o) => o.status === 'PENDING').length;
  }, [orders]);

  const awaitingApprovalCount = useMemo(() => {
    return orders.filter(
      (o) =>
        o.paymentStatus === 'AWAITING_CONFIRMATION' &&
        o.status !== 'PAID' &&
        o.status !== 'CANCELLED'
    ).length;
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

  return (
    <View style={styles.container}>
      <Header
        title="Quản lý Đơn hàng"
        subtitle={`${pendingCount} đơn chờ • ${isStaff ? 'STAFF' : 'ADMIN'} • Tự động làm mới 7s`}
        rightAction={{
          icon: 'refresh',
          onPress: onRefresh,
          badge: pendingCount > 0 ? pendingCount : undefined,
        }}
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
            <Text style={styles.revLabel}>Chờ nấu</Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revItem}>
            <Text style={[styles.revValue, { color: Colors.primary }]}>
              {orders.filter((o) => o.status === 'CONFIRMED').length}
            </Text>
            <Text style={styles.revLabel}>Đang nấu</Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revItem}>
            <Text style={[styles.revValue, { color: Colors.success }]}>
              {orders.filter((o) => o.status === 'COMPLETED').length}
            </Text>
            <Text style={styles.revLabel}>Chờ thu tiền</Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revItem}>
            <Text style={[styles.revValue, { color: Colors.ai }]}>
              {orders.filter((o) => o.status === 'PAID').length}
            </Text>
            <Text style={styles.revLabel}>Đã thanh toán</Text>
          </View>
        </View>

        {lastUpdated ? (
          <View style={styles.liveRow}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>
              Đồng bộ lúc {lastUpdated.toLocaleTimeString('vi-VN')} (tự động cập nhật mỗi 7s)
            </Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={Colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {awaitingApprovalCount > 0 ? (
          <View style={styles.awaitingSummaryBanner}>
            <Ionicons name="notifications" size={18} color="#92400E" />
            <Text style={styles.awaitingSummaryText}>
              Có {awaitingApprovalCount} đơn khách đã báo chuyển khoản QR — Chờ nhân viên kiểm tra & duyệt!
            </Text>
          </View>
        ) : null}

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
                  style={[
                    styles.tab,
                    isActive && { borderBottomColor: statusColor[tab.value] ?? Colors.primary, borderBottomWidth: 2 },
                  ]}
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
            const timeStr = formatDateTime(order.createdAt);
            const isUpdating = updatingId === order.id;
            const isAwaitingQrApproval =
              order.paymentStatus === 'AWAITING_CONFIRMATION' &&
              order.status !== 'PAID' &&
              order.status !== 'CANCELLED';

            return (
              <View
                key={order.id}
                style={[styles.orderCard, isAwaitingQrApproval && styles.orderCardAwaiting]}
              >
                <TouchableOpacity onPress={() => setSelectedOrder(order)} activeOpacity={0.8}>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderLeft}>
                      <Text style={styles.orderId}>#{order.id.slice(-6).toUpperCase()}</Text>
                      <View style={styles.tableTag}>
                        <Ionicons name="restaurant" size={12} color={Colors.primary} />
                        <Text style={styles.tableTagText}>{tableName}</Text>
                      </View>
                      {order.userId === null ? (
                        <View style={styles.qrTag}>
                          <Ionicons name="qr-code" size={11} color={Colors.ai} />
                          <Text style={styles.qrTagText}>QR</Text>
                        </View>
                      ) : null}
                    </View>

                    <Badge label={getStatusLabel(order.status)} variant={getStatusVariant(order.status)} />
                  </View>

                  {isAwaitingQrApproval ? (
                    <View style={styles.awaitingCardBadge}>
                      <Ionicons name="time" size={14} color="#B45309" />
                      <Text style={styles.awaitingCardBadgeText}>
                        Đã chuyển khoản — Chờ duyệt
                      </Text>
                    </View>
                  ) : null}

                  {/* Items preview including kitchen notes */}
                  <View style={styles.itemsPreview}>
                    {(order.items || []).slice(0, 3).map((item, i) => (
                      <View key={i} style={{ gap: 2 }}>
                        <Text style={styles.previewItemText}>
                          {item.quantity}× {item.product?.name ?? 'Món ăn'} ({formatCurrency(item.subtotal)})
                        </Text>
                        {item.note ? (
                          <Text style={styles.previewNoteText}>📝 Ghi chú: {item.note}</Text>
                        ) : null}
                      </View>
                    ))}
                    {(order.items || []).length > 3 ? (
                      <Text style={styles.moreItemsText}>+{(order.items || []).length - 3} món khác...</Text>
                    ) : null}
                  </View>

                  <View style={styles.cardFooter}>
                    <Text style={styles.cardTime}>
                      {timeStr} • {order.paymentMethod}
                    </Text>
                    <Text style={styles.cardTotal}>{formatCurrency(order.finalAmount || order.totalAmount)}</Text>
                  </View>
                </TouchableOpacity>

                {/* Workflow Action Buttons for STAFF & ADMIN */}
                {order.status !== 'CANCELLED' ? (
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
                            <Text style={styles.actionBtnText}>Hoàn tất & Trừ kho (COMPLETED)</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    ) : order.status === 'COMPLETED' ? (
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnVietQR]}
                        onPress={() => handleOpenCheckout(order)}
                        disabled={isUpdating}
                      >
                        <Ionicons name="qr-code" size={15} color="#FFFFFF" />
                        <Text style={styles.actionBtnText}>
                          {isAwaitingQrApproval
                            ? 'Kiểm tra & Duyệt tiền QR'
                            : 'Thanh toán / VietQR'}
                        </Text>
                      </TouchableOpacity>
                    ) : order.status === 'PAID' ? (
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnInvoice]}
                        onPress={() => handleOpenInvoice(order)}
                        disabled={invoiceLoadingId === order.id}
                      >
                        {invoiceLoadingId === order.id ? (
                          <ActivityIndicator size="small" color="#E85D2A" />
                        ) : (
                          <>
                            <FontAwesome5 name="file-invoice" size={14} color="#E85D2A" />
                            <Text style={styles.actionBtnInvoiceText}>Xem hóa đơn / Xuất Excel</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}

                {isAwaitingQrApproval &&
                (order.status === 'PENDING' || order.status === 'CONFIRMED') ? (
                  <TouchableOpacity
                    style={styles.quickApproveQrBar}
                    onPress={() => handleOpenCheckout(order)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="qr-code-outline" size={15} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Kiểm tra & Duyệt chuyển khoản QR</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Order Detail Modal (Cross-platform Web + Mobile) */}
      <Modal
        visible={!!selectedOrder}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedOrder(null)}
      >
        {selectedOrder ? (
          <View style={detailStyles.overlay}>
            <View style={detailStyles.card}>
              <View style={detailStyles.header}>
                <View>
                  <Text style={detailStyles.orderId}>Đơn #{selectedOrder.id.slice(-6).toUpperCase()}</Text>
                  <Text style={detailStyles.orderTime}>
                    {formatDateTime(selectedOrder.createdAt)}
                  </Text>
                </View>
                <Badge
                  label={getStatusLabel(selectedOrder.status)}
                  variant={getStatusVariant(selectedOrder.status)}
                />
              </View>

              <ScrollView contentContainerStyle={detailStyles.body} showsVerticalScrollIndicator={false}>
                {selectedOrder.paymentStatus === 'AWAITING_CONFIRMATION' &&
                selectedOrder.status !== 'PAID' ? (
                  <View style={styles.awaitingCardBadge}>
                    <Ionicons name="notifications" size={15} color="#B45309" />
                    <Text style={styles.awaitingCardBadgeText}>
                      Khách báo đã chuyển khoản QR — Chờ nhân viên kiểm tra & duyệt
                    </Text>
                  </View>
                ) : null}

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
                  <View key={i} style={detailStyles.itemRowWrapper}>
                    <View style={detailStyles.itemRow}>
                      <View style={detailStyles.itemQty}>
                        <Text style={detailStyles.itemQtyText}>{item.quantity}</Text>
                      </View>
                      <Text style={detailStyles.itemName}>{item.product?.name ?? 'Món ăn'}</Text>
                      <Text style={detailStyles.itemPrice}>{formatCurrency(item.subtotal)}</Text>
                    </View>
                    {item.note ? (
                      <View style={detailStyles.itemNoteBox}>
                        <Ionicons name="chatbubble-ellipses-outline" size={13} color={Colors.primaryDark} />
                        <Text style={detailStyles.itemNoteText}>Ghi chú bếp: {item.note}</Text>
                      </View>
                    ) : null}
                  </View>
                ))}

                <View style={detailStyles.totalRow}>
                  <Text style={detailStyles.totalLabel}>Tổng cộng</Text>
                  <Text style={detailStyles.totalValue}>
                    {formatCurrency(selectedOrder.finalAmount || selectedOrder.totalAmount)}
                  </Text>
                </View>

                <View style={{ marginTop: 12, gap: 10 }}>
                  {selectedOrder.status === 'PENDING' ? (
                    <Button
                      label="Bắt đầu chuẩn bị (COOKING)"
                      onPress={() => handleUpdateStatus(selectedOrder.id, 'COOKING')}
                      loading={updatingId === selectedOrder.id}
                      variant="primary"
                      fullWidth
                    />
                  ) : selectedOrder.status === 'CONFIRMED' ? (
                    <Button
                      label="Hoàn tất phục vụ & Trừ kho (COMPLETED)"
                      onPress={() => handleUpdateStatus(selectedOrder.id, 'COMPLETED')}
                      loading={updatingId === selectedOrder.id}
                      variant="success"
                      fullWidth
                    />
                  ) : selectedOrder.status === 'COMPLETED' ? (
                    <Button
                      label={
                        selectedOrder.paymentStatus === 'AWAITING_CONFIRMATION'
                          ? 'Kiểm tra & Duyệt chuyển khoản QR'
                          : 'Thanh toán / Hiện mã VietQR'
                      }
                      onPress={() => handleOpenCheckout(selectedOrder)}
                      variant="primary"
                      fullWidth
                    />
                  ) : selectedOrder.status === 'PAID' ? (
                    <Button
                      label="Xem hóa đơn / Xuất Excel"
                      onPress={() => handleOpenInvoice(selectedOrder)}
                      loading={invoiceLoadingId === selectedOrder.id}
                      variant="primary"
                      fullWidth
                    />
                  ) : null}

                  {selectedOrder.status !== 'COMPLETED' &&
                  selectedOrder.status !== 'PAID' &&
                  selectedOrder.status !== 'CANCELLED' ? (
                    <Button
                      label={
                        selectedOrder.paymentStatus === 'AWAITING_CONFIRMATION'
                          ? 'Kiểm tra & Duyệt chuyển khoản QR'
                          : 'Thanh toán / Hiện mã VietQR'
                      }
                      onPress={() => handleOpenCheckout(selectedOrder)}
                      variant="secondary"
                      fullWidth
                    />
                  ) : null}

                  {selectedOrder.status === 'PENDING' ? (
                    <Button
                      label="Huỷ đơn hàng"
                      onPress={() => handleUpdateStatus(selectedOrder.id, 'CANCELLED')}
                      loading={updatingId === selectedOrder.id}
                      variant="danger"
                      fullWidth
                    />
                  ) : null}

                  <Button label="Đóng" onPress={() => setSelectedOrder(null)} variant="secondary" fullWidth />
                </View>
              </ScrollView>
            </View>
          </View>
        ) : null}
      </Modal>

      <PaymentCheckoutModal
        visible={!!checkoutOrder}
        order={checkoutOrder}
        onClose={() => setCheckoutOrder(null)}
        onPaid={handleCheckoutPaid}
      />

      <InvoiceReceiptModal
        visible={invoiceModalVisible}
        invoice={activeInvoice}
        onClose={() => setInvoiceModalVisible(false)}
      />
    </View>
  );
}

const detailStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 20 : 12,
  },
  card: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 20,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  orderId: { fontSize: 20, fontWeight: '800', color: Colors.text },
  orderTime: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  body: { gap: 12, paddingBottom: 10 },
  infoGrid: { flexDirection: 'row', gap: 8 },
  infoItem: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: Colors.gray100,
    padding: 12,
    borderRadius: 12,
  },
  infoLabel: { fontSize: 11, color: Colors.textSecondary },
  infoValue: { fontSize: 13, fontWeight: '700', color: Colors.text, marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.text, marginTop: 4 },
  itemRowWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 8,
    gap: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemQty: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemQtyText: { fontSize: 13, fontWeight: '800', color: Colors.primaryDark },
  itemName: { flex: 1, fontSize: 14, color: Colors.text, fontWeight: '600' },
  itemPrice: { fontSize: 14, fontWeight: '700', color: Colors.text },
  itemNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 38,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  itemNoteText: { fontSize: 12, color: Colors.primaryDark, fontWeight: '600' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 2,
    borderTopColor: Colors.border,
  },
  totalLabel: { fontSize: 15, fontWeight: '700', color: Colors.text },
  totalValue: { fontSize: 20, fontWeight: '800', color: Colors.primary },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 12 },
  revRow: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 14,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  revItem: { flex: 1, alignItems: 'center' },
  revValue: { fontSize: 17, fontWeight: '800', color: Colors.text },
  revLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: 2, textAlign: 'center' },
  revDivider: { width: 1, backgroundColor: Colors.border, marginVertical: 4 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.success },
  liveText: { fontSize: 11, color: Colors.textSecondary },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    padding: 12,
    borderRadius: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: Colors.danger, fontWeight: '600' },
  awaitingSummaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  awaitingSummaryText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
    fontWeight: '800',
  },
  orderCardAwaiting: {
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  awaitingCardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 6,
  },
  awaitingCardBadgeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  actionBtnVietQR: {
    backgroundColor: '#E85D2A',
  },
  quickApproveQrBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E85D2A',
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabs: { flexDirection: 'row', gap: 4, paddingRight: 16 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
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
  qrTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.aiLight,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  qrTagText: { fontSize: 10, fontWeight: '800', color: Colors.ai },
  itemsPreview: { gap: 4, paddingVertical: 4 },
  previewItemText: { fontSize: 13, color: Colors.text },
  previewNoteText: { fontSize: 12, color: Colors.primaryDark, fontStyle: 'italic', marginLeft: 10 },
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
  actionBtnInvoice: {
    backgroundColor: '#FAF7F2',
    borderWidth: 1,
    borderColor: '#E85D2A',
  },
  actionBtnDanger: { backgroundColor: Colors.dangerLight, flex: 0.3 },
  actionBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  actionBtnPaidText: { color: Colors.primaryDark, fontWeight: '700', fontSize: 13 },
  actionBtnInvoiceText: { color: '#E85D2A', fontWeight: '800', fontSize: 13 },
  actionBtnDangerText: { color: Colors.danger, fontWeight: '700', fontSize: 13 },
});
