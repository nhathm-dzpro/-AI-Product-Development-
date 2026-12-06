import React, { useState, useMemo, useEffect, useCallback } from 'react';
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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '~/components/Header';
import { SearchBar } from '~/components/SearchBar';
import { Badge } from '~/components/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Colors } from '~/constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import {
  ingredientService,
  inventoryService,
  type BackendIngredient,
  type BackendInventoryTx,
} from '../../services';
import { formatCurrency } from '../../utils/format';

const STATUS_FILTERS = [
  { label: 'Tất cả', value: 'all' },
  { label: 'Còn hàng', value: 'in_stock' },
  { label: 'Sắp hết', value: 'low_stock' },
  { label: 'Hết hàng', value: 'out_of_stock' },
] as const;

const statusLabel: Record<BackendIngredient['stockStatus'], string> = {
  in_stock: 'Còn hàng',
  low_stock: 'Sắp hết',
  out_of_stock: 'Hết hàng',
};

const statusVariant: Record<BackendIngredient['stockStatus'], 'success' | 'warning' | 'danger'> = {
  in_stock: 'success',
  low_stock: 'warning',
  out_of_stock: 'danger',
};

export default function InventoryScreen() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [items, setItems] = useState<BackendIngredient[]>([]);
  const [transactions, setTransactions] = useState<BackendInventoryTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [activeStatus, setActiveStatus] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editItem, setEditItem] = useState<BackendIngredient | null>(null);
  const [importItem, setImportItem] = useState<BackendIngredient | null>(null);

  const fetchInventory = useCallback(async () => {
    if (isStaff) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [ingList, txList] = await Promise.all([
        inventoryService.list(),
        inventoryService.transactions(),
      ]);
      setItems(ingList || []);
      setTransactions(txList || []);
      setErrorMsg(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải dữ liệu kho hàng';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isStaff]);

  useEffect(() => {
    void fetchInventory();
  }, [fetchInventory]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchInventory();
  };

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.unit.toLowerCase().includes(search.toLowerCase());
      const matchStatus = activeStatus === 'all' || item.stockStatus === activeStatus;
      return matchSearch && matchStatus;
    });
  }, [items, search, activeStatus]);

  const inCount = items.filter((i) => i.stockStatus === 'in_stock').length;
  const lowCount = items.filter((i) => i.stockStatus === 'low_stock').length;
  const outCount = items.filter((i) => i.stockStatus === 'out_of_stock').length;

  // RBAC: Backend strictly protects /api/inventory and /api/ingredients for ADMIN
  if (isStaff) {
    return (
      <View style={styles.container}>
        <Header title="Kho hàng" subtitle="Giới hạn phân quyền RBAC" />
        <View style={styles.lockedContainer}>
          <Ionicons name="lock-closed" size={64} color={Colors.warning} />
          <Text style={styles.lockedTitle}>Chỉ dành cho Quản trị viên (ADMIN)</Text>
          <Text style={styles.lockedDesc}>
            Theo chuẩn bảo mật RBAC, chức năng quản lý giá vốn nguyên liệu, nhập kho và kiểm kê tồn kho được khóa riêng cho ADMIN.
            Khi bạn đánh dấu hoàn tất đơn hàng (COMPLETED), hệ thống sẽ tự động trừ kho nguyên liệu an toàn.
          </Text>
          <Button label="Về màn hình Đơn hàng" onPress={() => router.replace('/(tabs)/orders')} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header
        title="Kho hàng"
        subtitle={`${items.length} nguyên liệu • Dữ liệu thực tế`}
        rightAction={{ icon: 'add', onPress: () => setShowAddModal(true) }}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={Colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Summary */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: Colors.successLight }]}>
            <Text style={[styles.summaryNum, { color: Colors.success }]}>{inCount}</Text>
            <Text style={[styles.summaryLabel, { color: Colors.success }]}>Còn hàng</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: Colors.warningLight }]}>
            <Text style={[styles.summaryNum, { color: Colors.warning }]}>{lowCount}</Text>
            <Text style={[styles.summaryLabel, { color: Colors.warning }]}>Sắp hết</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: Colors.dangerLight }]}>
            <Text style={[styles.summaryNum, { color: Colors.danger }]}>{outCount}</Text>
            <Text style={[styles.summaryLabel, { color: Colors.danger }]}>Hết hàng</Text>
          </View>
        </View>

        <SearchBar value={search} onChangeText={setSearch} placeholder="Tìm nguyên liệu, đơn vị tính..." />

        {/* Status filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.pills}>
            {STATUS_FILTERS.map((sf) => (
              <TouchableOpacity
                key={sf.value}
                onPress={() => setActiveStatus(sf.value)}
                style={[styles.statusPill, activeStatus === sf.value && styles.statusPillActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.pillText, activeStatus === sf.value && styles.pillTextActive]}>{sf.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={{ marginTop: 10, color: Colors.textSecondary }}>Đang tải dữ liệu kho...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="cube-outline" size={48} color={Colors.gray300} />
            <Text style={styles.emptyTitle}>Không tìm thấy nguyên liệu</Text>
            <Text style={styles.emptySubtitle}>Thử thay đổi bộ lọc hoặc bấm + để thêm nguyên liệu mới</Text>
          </View>
        ) : (
          filtered.map((item) => {
            const qty = Number(item.stockQuantity);
            const min = Number(item.minimumStock);
            const denom = min > 0 ? min * 2 : Math.max(qty, 1);
            const stockPercent = Math.max(0, Math.min((qty / denom) * 100, 100));
            const barColor =
              item.stockStatus === 'out_of_stock'
                ? Colors.danger
                : item.stockStatus === 'low_stock'
                ? Colors.warning
                : Colors.success;

            return (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemUnit}>Đơn vị: {item.unit}</Text>
                  </View>
                  <View style={styles.cardHeaderRight}>
                    <Badge label={statusLabel[item.stockStatus]} variant={statusVariant[item.stockStatus]} />
                    <TouchableOpacity onPress={() => setEditItem(item)} style={styles.editBtn} activeOpacity={0.7}>
                      <Ionicons name="pencil" size={14} color={Colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.stockRow}>
                  <View style={styles.stockInfo}>
                    <Text style={styles.stockValue}>
                      {qty} {item.unit}
                    </Text>
                    <Text style={styles.stockLabel}>Tồn kho</Text>
                  </View>
                  <View style={styles.stockInfo}>
                    <Text style={styles.stockValue}>
                      {min} {item.unit}
                    </Text>
                    <Text style={styles.stockLabel}>Tối thiểu</Text>
                  </View>
                  <View style={styles.stockInfo}>
                    <Text style={styles.stockValue}>{formatCurrency(item.currentPrice)}</Text>
                    <Text style={styles.stockLabel}>/{item.unit}</Text>
                  </View>
                </View>

                <View style={styles.barBg}>
                  <View style={[styles.barFill, { width: `${stockPercent}%`, backgroundColor: barColor }]} />
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.importBtn}
                    onPress={() => setImportItem(item)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="arrow-down-circle" size={15} color={Colors.primaryDark} />
                    <Text style={styles.importBtnText}>Nhập kho (IMPORT)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.adjustBtn}
                    onPress={() => setEditItem(item)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="options" size={15} color={Colors.textSecondary} />
                    <Text style={styles.adjustBtnText}>Kiểm kê / Sửa</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        {/* Recent Inventory Transactions Audit Ledger */}
        {transactions.length > 0 ? (
          <View style={styles.txSection}>
            <Text style={styles.txTitle}>Nhật ký xuất/nhập kho gần đây</Text>
            {transactions.slice(0, 8).map((tx) => {
              const isExport = tx.type === 'EXPORT';
              const isImport = tx.type === 'IMPORT';
              return (
                <View key={tx.id} style={styles.txRow}>
                  <View
                    style={[
                      styles.txBadge,
                      {
                        backgroundColor: isImport
                          ? Colors.successLight
                          : isExport
                          ? Colors.warningLight
                          : Colors.gray100,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: isImport ? Colors.success : isExport ? Colors.warning : Colors.textSecondary,
                      }}
                    >
                      {tx.type}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txIngName}>{tx.ingredient?.name ?? 'Nguyên liệu'}</Text>
                    <Text style={styles.txTime}>{new Date(tx.createdAt).toLocaleString('vi-VN')}</Text>
                  </View>
                  <Text style={[styles.txQty, { color: isImport ? Colors.success : Colors.text }]}>
                    {isImport ? '+' : isExport ? '-' : ''}
                    {Number(tx.quantity)} {tx.ingredient?.unit ?? ''}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Add Ingredient Modal */}
      <Modal
        visible={showAddModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <AddEditIngredientModal
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            setShowAddModal(false);
            void fetchInventory();
          }}
        />
      </Modal>

      {/* Edit / Adjust Ingredient Modal */}
      <Modal
        visible={!!editItem}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setEditItem(null)}
      >
        {editItem ? (
          <AddEditIngredientModal
            item={editItem}
            onClose={() => setEditItem(null)}
            onSaved={() => {
              setEditItem(null);
              void fetchInventory();
            }}
          />
        ) : null}
      </Modal>

      {/* Import Stock Modal */}
      <Modal
        visible={!!importItem}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setImportItem(null)}
      >
        {importItem ? (
          <ImportStockModal
            item={importItem}
            onClose={() => setImportItem(null)}
            onSaved={() => {
              setImportItem(null);
              void fetchInventory();
            }}
          />
        ) : null}
      </Modal>
    </View>
  );
}

function AddEditIngredientModal({
  item,
  onClose,
  onSaved,
}: {
  item?: BackendIngredient;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [unit, setUnit] = useState(item?.unit ?? 'kg');
  const [stockQuantity, setStockQuantity] = useState(item ? String(item.stockQuantity) : '0');
  const [minimumStock, setMinimumStock] = useState(item ? String(item.minimumStock) : '2');
  const [currentPrice, setCurrentPrice] = useState(item ? String(item.currentPrice) : '0');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !unit.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên nguyên liệu và đơn vị tính.');
      return;
    }

    setSaving(true);
    try {
      if (item) {
        await ingredientService.update(item.id, {
          name: name.trim(),
          unit: unit.trim(),
          stockQuantity: Number(stockQuantity) || 0,
          minimumStock: Number(minimumStock) || 0,
          currentPrice: Number(currentPrice) || 0,
        });
      } else {
        await ingredientService.create({
          name: name.trim(),
          unit: unit.trim(),
          stockQuantity: Number(stockQuantity) || 0,
          minimumStock: Number(minimumStock) || 0,
          currentPrice: Number(currentPrice) || 0,
        });
      }
      onSaved();
    } catch (err: unknown) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể lưu nguyên liệu');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.card}>
        <View style={modalStyles.header}>
          <Text style={modalStyles.title}>{item ? 'Kiểm kê / Sửa nguyên liệu' : 'Thêm nguyên liệu mới'}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={modalStyles.body} showsVerticalScrollIndicator={false}>
          <Input label="Tên nguyên liệu" value={name} onChangeText={setName} placeholder="Vd: Thịt bò" icon="cube" />
          <Input label="Đơn vị tính" value={unit} onChangeText={setUnit} placeholder="kg, liter, chai..." icon="pricetag" />
          <Input
            label="Tồn kho thực tế"
            value={stockQuantity}
            onChangeText={setStockQuantity}
            keyboardType="numeric"
            icon="layers"
          />
          <Input
            label="Mức cảnh báo tối thiểu"
            value={minimumStock}
            onChangeText={setMinimumStock}
            keyboardType="numeric"
            icon="alert-circle"
          />
          <Input
            label="Đơn giá nhập (VND)"
            value={currentPrice}
            onChangeText={setCurrentPrice}
            keyboardType="numeric"
            icon="cash"
          />
          <View style={modalStyles.actions}>
            <View style={{ flex: 1 }}>
              <Button label="Huỷ" onPress={onClose} variant="secondary" fullWidth />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={item ? 'Lưu kiểm kê' : 'Tạo mới'}
                onPress={handleSave}
                loading={saving}
                variant="primary"
                fullWidth
              />
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

function ImportStockModal({
  item,
  onClose,
  onSaved,
}: {
  item: BackendIngredient;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [quantity, setQuantity] = useState('5');
  const [unitPrice, setUnitPrice] = useState(String(item.currentPrice));
  const [saving, setSaving] = useState(false);

  const handleImport = async () => {
    const numQty = Number(quantity);
    if (!Number.isFinite(numQty) || numQty <= 0) {
      Alert.alert('Số lượng không hợp lệ', 'Vui lòng nhập số lượng nhập kho > 0.');
      return;
    }

    setSaving(true);
    try {
      await inventoryService.importStock({
        ingredientId: item.id,
        quantity: numQty,
        unitPrice: unitPrice ? Number(unitPrice) : undefined,
      });
      Alert.alert('Nhập kho thành công', `Đã nhập thêm ${numQty} ${item.unit} ${item.name}.`);
      onSaved();
    } catch (err: unknown) {
      Alert.alert('Lỗi nhập kho', err instanceof Error ? err.message : 'Không thể nhập kho');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.card}>
        <View style={modalStyles.header}>
          <Text style={modalStyles.title}>Nhập kho: {item.name}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>
        <View style={modalStyles.body}>
          <Text style={{ fontSize: 13, color: Colors.textSecondary }}>
            Tồn kho hiện tại: {Number(item.stockQuantity)} {item.unit}
          </Text>
          <Input
            label={`Số lượng nhập thêm (${item.unit})`}
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="numeric"
            icon="add-circle"
          />
          <Input
            label={`Đơn giá nhập (VND/${item.unit})`}
            value={unitPrice}
            onChangeText={setUnitPrice}
            keyboardType="numeric"
            icon="cash"
          />
          <View style={modalStyles.actions}>
            <View style={{ flex: 1 }}>
              <Button label="Huỷ" onPress={onClose} variant="secondary" fullWidth />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Xác nhận nhập" onPress={handleImport} loading={saving} variant="primary" fullWidth />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 20 : 12,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 20,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '800', color: Colors.text, flex: 1 },
  body: { gap: 14 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 12 },
  lockedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, gap: 14 },
  lockedTitle: { fontSize: 19, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  lockedDesc: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    padding: 12,
    borderRadius: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: Colors.danger, fontWeight: '600' },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: { flex: 1, borderRadius: 14, padding: 12, alignItems: 'center', gap: 4 },
  summaryNum: { fontSize: 22, fontWeight: '800' },
  summaryLabel: { fontSize: 11, fontWeight: '600' },
  pills: { flexDirection: 'row', gap: 8, paddingRight: 16 },
  statusPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusPillActive: { backgroundColor: Colors.text, borderColor: Colors.text },
  pillText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  pillTextActive: { color: Colors.white },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  itemName: { fontSize: 15, fontWeight: '700', color: Colors.text },
  itemUnit: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  cardHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockRow: { flexDirection: 'row' },
  stockInfo: { flex: 1 },
  stockValue: { fontSize: 14, fontWeight: '700', color: Colors.text },
  stockLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
  barBg: { height: 5, backgroundColor: Colors.gray100, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  importBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primaryLight,
    paddingVertical: 8,
    borderRadius: 10,
  },
  importBtnText: { fontSize: 12, fontWeight: '700', color: Colors.primaryDark },
  adjustBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.gray100,
    paddingVertical: 8,
    borderRadius: 10,
  },
  adjustBtnText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  txSection: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    marginTop: 6,
  },
  txTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  txBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, minWidth: 70, alignItems: 'center' },
  txIngName: { fontSize: 13, fontWeight: '600', color: Colors.text },
  txTime: { fontSize: 11, color: Colors.textSecondary },
  txQty: { fontSize: 13, fontWeight: '700' },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary },
  emptySubtitle: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingHorizontal: 40 },
});
