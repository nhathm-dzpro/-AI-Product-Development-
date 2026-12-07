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
  Platform,
  TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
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
  supplierService,
  type BackendIngredient,
  type BackendInventoryTx,
} from '../../services';
import { formatCurrency, formatDateTime } from '../../utils/format';

const TERRACOTTA = '#E85D2A';
const TERRACOTTA_DARK = '#C9491B';
const TERRACOTTA_TINT = '#FFF1EB';
const CREAM_BG = '#FAF7F2';
const BORDER_WARM = '#EBE0D4';
const TEXT_DARK = '#2A1E18';
const TEXT_MUTED = '#75655C';

const STATUS_FILTERS = [
  { label: 'Tất cả', value: 'all' },
  { label: 'Đủ hàng', value: 'in_stock' },
  { label: 'Sắp hết', value: 'low_stock' },
  { label: 'Hết hàng', value: 'out_of_stock' },
] as const;

const ADJUST_REASON_PRESETS = [
  'Kiểm kê cuối ngày',
  'Hao hụt chế biến',
  'Hư hỏng / Quá hạn',
  'Nhập nhầm số liệu trước đó',
] as const;

const statusLabel: Record<BackendIngredient['stockStatus'], string> = {
  in_stock: 'Đủ hàng',
  low_stock: 'Sắp hết',
  out_of_stock: 'Hết hàng',
};

const statusVariant: Record<BackendIngredient['stockStatus'], 'success' | 'warning' | 'danger'> = {
  in_stock: 'success',
  low_stock: 'warning',
  out_of_stock: 'danger',
};

interface SupplierOption {
  id: string;
  name: string;
}

export default function InventoryScreen() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [items, setItems] = useState<BackendIngredient[]>([]);
  const [transactions, setTransactions] = useState<BackendInventoryTx[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'stock' | 'history'>('stock');
  const [search, setSearch] = useState('');
  const [activeStatus, setActiveStatus] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);

  const loadInventoryData = useCallback(async () => {
    if (isStaff) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [ingList, txList, supList] = await Promise.all([
        inventoryService.list(),
        inventoryService.transactions(),
        supplierService.list().catch(() => []),
      ]);
      setItems(ingList || []);
      setTransactions(txList || []);
      setSuppliers((supList || []).map((s) => ({ id: s.id, name: s.name })));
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
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadInventoryData();
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadInventoryData]);

  const onRefresh = () => {
    setRefreshing(true);
    setToastMsg(null);
    void loadInventoryData();
  };

  const handleActionSuccess = (message: string) => {
    setToastMsg(message);
    void loadInventoryData();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.unit.toLowerCase().includes(q);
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
        title="Quản lý Kho"
        subtitle={`${items.length} nguyên liệu • ${lowCount + outCount} cảnh báo`}
        rightAction={{ icon: 'add', onPress: () => setShowAddModal(true) }}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={TERRACOTTA} />
        }
      >
        {toastMsg ? (
          <View style={styles.toastBanner}>
            <Ionicons name="checkmark-circle" size={18} color="#15803D" />
            <Text style={styles.toastText}>{toastMsg}</Text>
            <TouchableOpacity onPress={() => setToastMsg(null)} hitSlop={8}>
              <Ionicons name="close" size={16} color="#15803D" />
            </TouchableOpacity>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={Colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Summary KPI Cards */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: '#DCFCE7' }]}>
            <Text style={[styles.summaryNum, { color: '#15803D' }]}>{inCount}</Text>
            <Text style={[styles.summaryLabel, { color: '#15803D' }]}>Đủ hàng</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: '#FEF3C7' }]}>
            <Text style={[styles.summaryNum, { color: '#B45309' }]}>{lowCount}</Text>
            <Text style={[styles.summaryLabel, { color: '#B45309' }]}>Sắp hết</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: '#FEE2E2' }]}>
            <Text style={[styles.summaryNum, { color: '#B91C1C' }]}>{outCount}</Text>
            <Text style={[styles.summaryLabel, { color: '#B91C1C' }]}>Hết hàng</Text>
          </View>
        </View>

        {/* Segmented Switcher: Stock vs Transaction Ledger */}
        <View style={styles.segmentWrap}>
          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'stock' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('stock')}
            activeOpacity={0.8}
          >
            <FontAwesome5
              name="boxes"
              size={13}
              color={activeTab === 'stock' ? '#FFFFFF' : TEXT_MUTED}
            />
            <Text style={[styles.segmentText, activeTab === 'stock' && styles.segmentTextActive]}>
              Tồn kho ({items.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'history' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('history')}
            activeOpacity={0.8}
          >
            <FontAwesome5
              name="history"
              size={13}
              color={activeTab === 'history' ? '#FFFFFF' : TEXT_MUTED}
            />
            <Text style={[styles.segmentText, activeTab === 'history' && styles.segmentTextActive]}>
              Lịch sử kho ({transactions.length})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'stock' ? (
          <>
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm nguyên liệu, đơn vị tính..."
            />

            {/* Status filter pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.pills}>
                {STATUS_FILTERS.map((sf) => (
                  <TouchableOpacity
                    key={sf.value}
                    onPress={() => setActiveStatus(sf.value)}
                    style={[
                      styles.statusPill,
                      activeStatus === sf.value && styles.statusPillActive,
                    ]}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        activeStatus === sf.value && styles.pillTextActive,
                      ]}
                    >
                      {sf.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            {loading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="large" color={TERRACOTTA} />
                <Text style={styles.loadingText}>Đang tải dữ liệu kho...</Text>
              </View>
            ) : filtered.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="cube-outline" size={48} color={Colors.gray300} />
                <Text style={styles.emptyTitle}>Không tìm thấy nguyên liệu</Text>
                <Text style={styles.emptySubtitle}>
                  Thử thay đổi bộ lọc hoặc bấm nút + phía trên để thêm nguyên liệu mới
                </Text>
              </View>
            ) : (
              filtered.map((item) => {
                const qty = Number(item.stockQuantity);
                const min = Number(item.minimumStock);
                const denom = min > 0 ? min * 2 : Math.max(qty, 1);
                const stockPercent = Math.max(0, Math.min((qty / denom) * 100, 100));
                const barColor =
                  item.stockStatus === 'out_of_stock'
                    ? '#DC2626'
                    : item.stockStatus === 'low_stock'
                    ? '#D97706'
                    : '#16A34A';

                return (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.itemName}>{item.name}</Text>
                        <Text style={styles.itemUnit}>Đơn vị tính: {item.unit}</Text>
                      </View>
                      <Badge
                        label={statusLabel[item.stockStatus]}
                        variant={statusVariant[item.stockStatus]}
                      />
                    </View>

                    <View style={styles.stockRow}>
                      <View style={styles.stockInfo}>
                        <Text style={styles.stockLabel}>Tồn kho hiện tại</Text>
                        <Text style={[styles.stockValue, { color: barColor }]}>
                          {qty} {item.unit}
                        </Text>
                      </View>
                      <View style={styles.stockInfo}>
                        <Text style={styles.stockLabel}>Ngưỡng cảnh báo</Text>
                        <Text style={styles.stockValue}>
                          {min} {item.unit}
                        </Text>
                      </View>
                      <View style={[styles.stockInfo, { alignItems: 'flex-end' }]}>
                        <Text style={styles.stockLabel}>Giá vốn bình quân</Text>
                        <Text style={styles.stockValue}>
                          {formatCurrency(item.currentPrice)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.barBg}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${stockPercent}%`, backgroundColor: barColor },
                        ]}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </>
        ) : (
          <View style={styles.txSection}>
            <Text style={styles.txTitle}>Nhật ký biến động kho (IMPORT / EXPORT / ADJUSTMENT)</Text>
            {transactions.length === 0 ? (
              <Text style={styles.emptyTxText}>Chưa có giao dịch xuất/nhập/kiểm kê kho nào.</Text>
            ) : (
              transactions.slice(0, 30).map((tx) => {
                const isImport = tx.type === 'IMPORT';
                const isExport = tx.type === 'EXPORT';
                const rawQty = Number(tx.quantity);

                let badgeBg = '#E0F2FE';
                let badgeColor = '#0369A1';
                let badgeLabel = 'KIỂM KÊ';
                let qtyPrefix = rawQty >= 0 ? '+' : '';
                let qtyColor = rawQty >= 0 ? '#15803D' : '#DC2626';

                if (isImport) {
                  badgeBg = '#DCFCE7';
                  badgeColor = '#15803D';
                  badgeLabel = 'NHẬP KHO';
                  qtyPrefix = '+';
                  qtyColor = '#15803D';
                } else if (isExport) {
                  badgeBg = '#FEF3C7';
                  badgeColor = '#B45309';
                  badgeLabel = 'XUẤT BẾP';
                  qtyPrefix = '-';
                  qtyColor = '#B45309';
                }

                return (
                  <View key={tx.id} style={styles.txRow}>
                    <View style={[styles.txBadge, { backgroundColor: badgeBg }]}>
                      <Text style={[styles.txBadgeText, { color: badgeColor }]}>{badgeLabel}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txIngName}>{tx.ingredient?.name ?? 'Nguyên liệu'}</Text>
                      <Text style={styles.txTime}>{formatDateTime(tx.createdAt)}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.txQty, { color: qtyColor }]}>
                        {qtyPrefix}
                        {rawQty} {tx.ingredient?.unit ?? ''}
                      </Text>
                      {tx.totalCost ? (
                        <Text style={styles.txCost}>{formatCurrency(tx.totalCost)}</Text>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        <View style={{ height: 16 }} />
      </ScrollView>

      {/* Sticky Bottom Action Bar (fixed right above bottom tab bar) */}
      <View style={styles.stickyBottomBar}>
        <TouchableOpacity
          style={styles.stickyPrimaryBtn}
          onPress={() => setShowImportModal(true)}
          activeOpacity={0.85}
          disabled={items.length === 0}
        >
          <FontAwesome5 name="box-open" size={15} color="#FFFFFF" />
          <Text style={styles.stickyPrimaryText}>Nhập kho</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.stickySecondaryBtn}
          onPress={() => setShowAdjustModal(true)}
          activeOpacity={0.85}
          disabled={items.length === 0}
        >
          <FontAwesome5 name="clipboard-check" size={15} color={TERRACOTTA} />
          <Text style={styles.stickySecondaryText}>Kiểm kê / Điều chỉnh</Text>
        </TouchableOpacity>
      </View>

      {/* Add New Ingredient Modal */}
      <Modal
        visible={showAddModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <AddIngredientModal
          onClose={() => setShowAddModal(false)}
          onSaved={(name) => {
            setShowAddModal(false);
            handleActionSuccess(`Đã thêm nguyên liệu mới: ${name}`);
          }}
        />
      </Modal>

      {/* Import Stock Modal (POST /api/inventory/import) */}
      <Modal
        visible={showImportModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowImportModal(false)}
      >
        <ImportStockModal
          items={items}
          suppliers={suppliers}
          onClose={() => setShowImportModal(false)}
          onSaved={(msg) => {
            setShowImportModal(false);
            handleActionSuccess(msg);
          }}
        />
      </Modal>

      {/* Stocktake / Adjust Modal (POST /api/inventory/adjust) */}
      <Modal
        visible={showAdjustModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowAdjustModal(false)}
      >
        <StocktakeAdjustModal
          items={items}
          onClose={() => setShowAdjustModal(false)}
          onSaved={(msg) => {
            setShowAdjustModal(false);
            handleActionSuccess(msg);
          }}
        />
      </Modal>
    </View>
  );
}

/**
 * Searchable Dropdown Selector for picking an Ingredient inside Import / Stocktake Modals
 */
function IngredientSelector({
  items,
  selectedId,
  onSelect,
}: {
  items: BackendIngredient[];
  selectedId: string;
  onSelect: (item: BackendIngredient) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.name.toLowerCase().includes(q) || i.unit.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <View style={selectorStyles.wrap}>
      <Text style={selectorStyles.label}>Chọn nguyên liệu</Text>
      <TouchableOpacity
        style={selectorStyles.trigger}
        onPress={() => setOpen((prev) => !prev)}
        activeOpacity={0.8}
      >
        {selected ? (
          <View style={{ flex: 1 }}>
            <Text style={selectorStyles.selectedName}>{selected.name}</Text>
            <Text style={selectorStyles.selectedMeta}>
              Tồn hiện tại: {Number(selected.stockQuantity)} {selected.unit} • Ngưỡng:{' '}
              {Number(selected.minimumStock)} {selected.unit}
            </Text>
          </View>
        ) : (
          <Text style={selectorStyles.placeholder}>Chọn nguyên liệu...</Text>
        )}
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={TERRACOTTA}
        />
      </TouchableOpacity>

      {open ? (
        <View style={selectorStyles.dropdown}>
          <View style={selectorStyles.searchRow}>
            <Ionicons name="search" size={15} color={TEXT_MUTED} />
            <TextInput
              style={selectorStyles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Tìm nhanh tên nguyên liệu..."
              placeholderTextColor="#A89B93"
            />
          </View>
          <ScrollView style={selectorStyles.list} nestedScrollEnabled>
            {filteredItems.map((ing) => {
              const isSelected = ing.id === selected?.id;
              return (
                <TouchableOpacity
                  key={ing.id}
                  style={[selectorStyles.option, isSelected && selectorStyles.optionActive]}
                  onPress={() => {
                    onSelect(ing);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        selectorStyles.optionName,
                        isSelected && { color: TERRACOTTA_DARK },
                      ]}
                    >
                      {ing.name}
                    </Text>
                    <Text style={selectorStyles.optionMeta}>
                      Tồn: {Number(ing.stockQuantity)} {ing.unit} • Giá:{' '}
                      {formatCurrency(ing.currentPrice)}
                    </Text>
                  </View>
                  {ing.stockStatus !== 'in_stock' ? (
                    <Badge
                      label={statusLabel[ing.stockStatus]}
                      variant={statusVariant[ing.stockStatus]}
                    />
                  ) : isSelected ? (
                    <Ionicons name="checkmark-circle" size={18} color={TERRACOTTA} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
            {filteredItems.length === 0 ? (
              <Text style={selectorStyles.emptyText}>Không có nguyên liệu phù hợp</Text>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Modal 1: Nhập kho (POST /api/inventory/import)
 */
function ImportStockModal({
  items,
  suppliers,
  onClose,
  onSaved,
}: {
  items: BackendIngredient[];
  suppliers: SupplierOption[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const initialItem = items[0] ?? null;
  const [selectedId, setSelectedId] = useState<string>(initialItem?.id ?? '');
  const [quantity, setQuantity] = useState('5');
  const [unitPrice, setUnitPrice] = useState(
    initialItem ? String(Number(initialItem.currentPrice)) : ''
  );
  const [supplierName, setSupplierName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedItem = items.find((i) => i.id === selectedId) ?? initialItem;

  const handleSelectIngredient = (item: BackendIngredient) => {
    setSelectedId(item.id);
    setUnitPrice(String(Number(item.currentPrice)));
    setError(null);
  };

  const numQty = Number(quantity);
  const numUnitPrice = Number(unitPrice);
  const estimatedTotal =
    Number.isFinite(numQty) && numQty > 0 && Number.isFinite(numUnitPrice) && numUnitPrice >= 0
      ? numQty * numUnitPrice
      : 0;

  const handleSubmit = async () => {
    if (!selectedItem) {
      setError('Vui lòng chọn nguyên liệu cần nhập kho.');
      return;
    }
    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError('Số lượng nhập thêm phải là số lớn hơn 0.');
      return;
    }
    if (unitPrice.trim() !== '' && (!Number.isFinite(numUnitPrice) || numUnitPrice < 0)) {
      setError('Đơn giá nhập không hợp lệ.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await inventoryService.importStock({
        ingredientId: selectedItem.id,
        quantity: numQty,
        ...(unitPrice.trim() !== '' ? { unitPrice: numUnitPrice } : {}),
        ...(supplierName.trim() ? { supplierName: supplierName.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onSaved(`Đã nhập thêm +${numQty} ${selectedItem.unit} ${selectedItem.name} vào kho.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể thực hiện nhập kho.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.card}>
        <View style={modalStyles.header}>
          <View style={modalStyles.headerTitleRow}>
            <View style={modalStyles.headerIconWrap}>
              <FontAwesome5 name="box-open" size={14} color="#FFFFFF" />
            </View>
            <View>
              <Text style={modalStyles.title}>Nhập kho nguyên liệu</Text>
              <Text style={modalStyles.subtitle}>Ghi nhận giao dịch IMPORT vào sổ kho</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} style={modalStyles.closeBtn}>
            <Ionicons name="close" size={20} color={TEXT_DARK} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={modalStyles.body} showsVerticalScrollIndicator={false}>
          <IngredientSelector
            items={items}
            selectedId={selectedItem?.id ?? ''}
            onSelect={handleSelectIngredient}
          />

          <Input
            label={`Số lượng nhập thêm (${selectedItem?.unit ?? 'đơn vị'})`}
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
            placeholder="Vd: 10"
            icon="add-circle"
          />

          <Input
            label={`Đơn giá nhập (VND/${selectedItem?.unit ?? 'đơn vị'})`}
            value={unitPrice}
            onChangeText={setUnitPrice}
            keyboardType="numeric"
            placeholder="Vd: 280000"
            icon="cash"
          />

          <View style={modalStyles.previewBox}>
            <Text style={modalStyles.previewLabel}>Thành tiền nhập kho dự kiến</Text>
            <Text style={modalStyles.previewAmount}>{formatCurrency(estimatedTotal)}</Text>
          </View>

          {suppliers.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={modalStyles.chipHeading}>Chọn nhanh nhà cung cấp</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={modalStyles.chipRow}>
                  {suppliers.map((sup) => {
                    const active = supplierName === sup.name;
                    return (
                      <TouchableOpacity
                        key={sup.id}
                        style={[modalStyles.chip, active && modalStyles.chipActive]}
                        onPress={() => setSupplierName(active ? '' : sup.name)}
                      >
                        <Text style={[modalStyles.chipText, active && modalStyles.chipTextActive]}>
                          {sup.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          ) : null}

          <Input
            label="Nhà cung cấp (tùy chọn)"
            value={supplierName}
            onChangeText={setSupplierName}
            placeholder="Nhập tên nhà cung cấp..."
            icon="business"
          />

          <Input
            label="Ghi chú phiếu nhập (tùy chọn)"
            value={note}
            onChangeText={setNote}
            placeholder="Vd: Nhập hàng ca sáng, hóa đơn NCC #12..."
            icon="document-text"
          />

          {error ? (
            <View style={modalStyles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#B91C1C" />
              <Text style={modalStyles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={modalStyles.actions}>
            <TouchableOpacity style={modalStyles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={modalStyles.cancelBtnText}>Huỷ</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[modalStyles.submitBtn, saving && { opacity: 0.7 }]}
              onPress={handleSubmit}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={modalStyles.submitBtnText}>Xác nhận nhập kho</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

/**
 * Modal 2: Kiểm kê / Điều chỉnh tồn kho (POST /api/inventory/adjust)
 */
function StocktakeAdjustModal({
  items,
  onClose,
  onSaved,
}: {
  items: BackendIngredient[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const initialItem = items[0] ?? null;
  const [selectedId, setSelectedId] = useState<string>(initialItem?.id ?? '');
  const [actualStock, setActualStock] = useState(
    initialItem ? String(Number(initialItem.stockQuantity)) : '0'
  );
  const [reason, setReason] = useState<string>(ADJUST_REASON_PRESETS[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedItem = items.find((i) => i.id === selectedId) ?? initialItem;
  const bookStock = selectedItem ? Number(selectedItem.stockQuantity) : 0;
  const parsedActual = Number(actualStock);
  const hasValidActual = actualStock.trim() !== '' && Number.isFinite(parsedActual) && parsedActual >= 0;
  const diff = hasValidActual ? Number((parsedActual - bookStock).toFixed(3)) : 0;

  const handleSelectIngredient = (item: BackendIngredient) => {
    setSelectedId(item.id);
    setActualStock(String(Number(item.stockQuantity)));
    setError(null);
  };

  const handleSubmit = async () => {
    if (!selectedItem) {
      setError('Vui lòng chọn nguyên liệu cần kiểm kê.');
      return;
    }
    if (!hasValidActual) {
      setError('Tồn thực tế đếm được phải là số không âm (>= 0).');
      return;
    }
    if (!reason.trim()) {
      setError('Vui lòng chọn hoặc nhập lý do điều chỉnh kiểm kê.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await inventoryService.adjustStock({
        ingredientId: selectedItem.id,
        stockQuantity: parsedActual,
        reason: reason.trim(),
      });
      const sign = diff > 0 ? '+' : '';
      onSaved(
        `Đã kiểm kê ${selectedItem.name}: tồn mới ${parsedActual} ${selectedItem.unit} (chênh lệch ${sign}${diff} ${selectedItem.unit}).`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể lưu kiểm kê kho.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.card}>
        <View style={modalStyles.header}>
          <View style={modalStyles.headerTitleRow}>
            <View style={[modalStyles.headerIconWrap, { backgroundColor: TERRACOTTA_TINT }]}>
              <FontAwesome5 name="clipboard-check" size={14} color={TERRACOTTA} />
            </View>
            <View>
              <Text style={modalStyles.title}>Kiểm kê / Điều chỉnh kho</Text>
              <Text style={modalStyles.subtitle}>Ghi nhận biến động có dấu (ADJUSTMENT)</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} style={modalStyles.closeBtn}>
            <Ionicons name="close" size={20} color={TEXT_DARK} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={modalStyles.body} showsVerticalScrollIndicator={false}>
          <IngredientSelector
            items={items}
            selectedId={selectedItem?.id ?? ''}
            onSelect={handleSelectIngredient}
          />

          {/* Current Book Stock vs Variance Display */}
          <View style={modalStyles.bookBox}>
            <View style={{ flex: 1 }}>
              <Text style={modalStyles.bookLabel}>Tồn sổ sách hiện tại</Text>
              <Text style={modalStyles.bookValue}>
                {bookStock} {selectedItem?.unit ?? ''}
              </Text>
            </View>
            <View style={modalStyles.bookDivider} />
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={modalStyles.bookLabel}>Chênh lệch thực tế</Text>
              <Text
                style={[
                  modalStyles.bookValue,
                  {
                    color:
                      diff > 0 ? '#15803D' : diff < 0 ? '#DC2626' : TEXT_MUTED,
                  },
                ]}
              >
                {diff > 0 ? `+${diff}` : `${diff}`} {selectedItem?.unit ?? ''}
              </Text>
            </View>
          </View>

          <Input
            label={`Tồn thực tế đếm được (${selectedItem?.unit ?? 'đơn vị'})`}
            value={actualStock}
            onChangeText={setActualStock}
            keyboardType="decimal-pad"
            placeholder="Nhập số lượng thực tế..."
            icon="layers"
          />

          <View style={{ gap: 6 }}>
            <Text style={modalStyles.chipHeading}>Lý do điều chỉnh nhanh</Text>
            <View style={modalStyles.chipWrap}>
              {ADJUST_REASON_PRESETS.map((preset) => {
                const active = reason === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    style={[modalStyles.chip, active && modalStyles.chipActive]}
                    onPress={() => setReason(preset)}
                  >
                    <Text style={[modalStyles.chipText, active && modalStyles.chipTextActive]}>
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Input
            label="Lý do điều chỉnh chi tiết"
            value={reason}
            onChangeText={setReason}
            placeholder="Vd: Hao hụt chế biến, hư hỏng, kiểm kê cuối ngày..."
            icon="create"
          />

          {error ? (
            <View style={modalStyles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#B91C1C" />
              <Text style={modalStyles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={modalStyles.actions}>
            <TouchableOpacity style={modalStyles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={modalStyles.cancelBtnText}>Huỷ</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[modalStyles.submitBtn, saving && { opacity: 0.7 }]}
              onPress={handleSubmit}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={modalStyles.submitBtnText}>Lưu kiểm kê</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

/**
 * Modal 3: Thêm nguyên liệu mới (Header + button)
 */
function AddIngredientModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [minimumStock, setMinimumStock] = useState('2');
  const [currentPrice, setCurrentPrice] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !unit.trim()) {
      setError('Vui lòng nhập tên nguyên liệu và đơn vị tính.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await ingredientService.create({
        name: name.trim(),
        unit: unit.trim(),
        stockQuantity: Number(stockQuantity) || 0,
        minimumStock: Number(minimumStock) || 0,
        currentPrice: Number(currentPrice) || 0,
      });
      onSaved(name.trim());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể tạo nguyên liệu mới.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.card}>
        <View style={modalStyles.header}>
          <Text style={modalStyles.title}>Thêm nguyên liệu mới</Text>
          <TouchableOpacity onPress={onClose} style={modalStyles.closeBtn}>
            <Ionicons name="close" size={20} color={TEXT_DARK} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={modalStyles.body} showsVerticalScrollIndicator={false}>
          <Input label="Tên nguyên liệu" value={name} onChangeText={setName} placeholder="Vd: Thịt bò Mỹ" icon="cube" />
          <Input label="Đơn vị tính" value={unit} onChangeText={setUnit} placeholder="kg, gói, hộp, lon..." icon="pricetag" />
          <Input
            label="Tồn kho ban đầu"
            value={stockQuantity}
            onChangeText={setStockQuantity}
            keyboardType="decimal-pad"
            icon="layers"
          />
          <Input
            label="Ngưỡng cảnh báo tối thiểu"
            value={minimumStock}
            onChangeText={setMinimumStock}
            keyboardType="decimal-pad"
            icon="alert-circle"
          />
          <Input
            label="Giá vốn ban đầu (VND)"
            value={currentPrice}
            onChangeText={setCurrentPrice}
            keyboardType="numeric"
            icon="cash"
          />

          {error ? (
            <View style={modalStyles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#B91C1C" />
              <Text style={modalStyles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={modalStyles.actions}>
            <TouchableOpacity style={modalStyles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={modalStyles.cancelBtnText}>Huỷ</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[modalStyles.submitBtn, saving && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={modalStyles.submitBtnText}>Tạo nguyên liệu</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const selectorStyles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: TEXT_DARK },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: CREAM_BG,
    borderWidth: 1.5,
    borderColor: BORDER_WARM,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  selectedName: { fontSize: 14, fontWeight: '800', color: TEXT_DARK },
  selectedMeta: { fontSize: 12, color: TEXT_MUTED, marginTop: 2 },
  placeholder: { fontSize: 14, color: TEXT_MUTED },
  dropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: BORDER_WARM,
    borderRadius: 14,
    overflow: 'hidden',
    maxHeight: 220,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: CREAM_BG,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_WARM,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: TEXT_DARK,
    paddingVertical: 2,
  },
  list: { maxHeight: 170 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F6EFE7',
  },
  optionActive: { backgroundColor: TERRACOTTA_TINT },
  optionName: { fontSize: 13.5, fontWeight: '700', color: TEXT_DARK },
  optionMeta: { fontSize: 11.5, color: TEXT_MUTED, marginTop: 2 },
  emptyText: { fontSize: 12.5, color: TEXT_MUTED, textAlign: 'center', padding: 14 },
});

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 18, 12, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 20 : 12,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_WARM,
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  headerIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: TERRACOTTA,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '800', color: TEXT_DARK },
  subtitle: { fontSize: 11.5, color: TEXT_MUTED, marginTop: 1 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: CREAM_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { gap: 12, paddingBottom: 4 },
  previewBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: TERRACOTTA_TINT,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FBD5C6',
  },
  previewLabel: { fontSize: 12.5, fontWeight: '700', color: TERRACOTTA_DARK },
  previewAmount: { fontSize: 16, fontWeight: '900', color: TERRACOTTA },
  bookBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CREAM_BG,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  bookDivider: { width: 1, height: 32, backgroundColor: BORDER_WARM, marginHorizontal: 12 },
  bookLabel: { fontSize: 11.5, color: TEXT_MUTED, fontWeight: '600' },
  bookValue: { fontSize: 16, fontWeight: '800', color: TEXT_DARK, marginTop: 2 },
  chipHeading: { fontSize: 12, fontWeight: '700', color: TEXT_MUTED },
  chipRow: { flexDirection: 'row', gap: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: CREAM_BG,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  chipActive: { backgroundColor: TERRACOTTA, borderColor: TERRACOTTA },
  chipText: { fontSize: 12, fontWeight: '600', color: TEXT_DARK },
  chipTextActive: { color: '#FFFFFF' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#B91C1C' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 0.75,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 13,
    backgroundColor: CREAM_BG,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: TEXT_DARK },
  submitBtn: {
    flex: 1.35,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 13,
    backgroundColor: TERRACOTTA,
  },
  submitBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CREAM_BG },
  scrollView: { flex: 1 },
  scroll: { padding: 16, gap: 12 },
  lockedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
    gap: 14,
  },
  lockedTitle: { fontSize: 19, fontWeight: '800', color: TEXT_DARK, textAlign: 'center' },
  lockedDesc: { fontSize: 14, color: TEXT_MUTED, textAlign: 'center', lineHeight: 20 },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  toastText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#15803D' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: '#B91C1C', fontWeight: '600' },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: { flex: 1, borderRadius: 14, padding: 12, alignItems: 'center', gap: 3 },
  summaryNum: { fontSize: 22, fontWeight: '800' },
  summaryLabel: { fontSize: 11.5, fontWeight: '700' },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: BORDER_WARM,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    borderRadius: 10,
  },
  segmentBtnActive: { backgroundColor: TERRACOTTA },
  segmentText: { fontSize: 13, fontWeight: '700', color: TEXT_MUTED },
  segmentTextActive: { color: '#FFFFFF' },
  pills: { flexDirection: 'row', gap: 8, paddingRight: 16 },
  statusPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  statusPillActive: { backgroundColor: TERRACOTTA, borderColor: TERRACOTTA },
  pillText: { fontSize: 13, fontWeight: '600', color: TEXT_MUTED },
  pillTextActive: { color: '#FFFFFF' },
  loadingWrap: { paddingVertical: 40, alignItems: 'center' },
  loadingText: { marginTop: 10, color: TEXT_MUTED },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: BORDER_WARM,
    shadowColor: 'rgba(42, 30, 24, 0.06)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemName: { fontSize: 15.5, fontWeight: '800', color: TEXT_DARK },
  itemUnit: { fontSize: 12, color: TEXT_MUTED, marginTop: 2 },
  stockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  stockInfo: { flex: 1 },
  stockLabel: { fontSize: 11, color: TEXT_MUTED, fontWeight: '600' },
  stockValue: { fontSize: 14, fontWeight: '800', color: TEXT_DARK, marginTop: 2 },
  barBg: { height: 6, backgroundColor: '#F3ECE4', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  txSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  txTitle: { fontSize: 14, fontWeight: '800', color: TEXT_DARK },
  emptyTxText: { fontSize: 13, color: TEXT_MUTED, textAlign: 'center', paddingVertical: 20 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F5EDE4',
  },
  txBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    minWidth: 74,
    alignItems: 'center',
  },
  txBadgeText: { fontSize: 10, fontWeight: '800' },
  txIngName: { fontSize: 13.5, fontWeight: '700', color: TEXT_DARK },
  txTime: { fontSize: 11.5, color: TEXT_MUTED, marginTop: 1 },
  txQty: { fontSize: 13.5, fontWeight: '800' },
  txCost: { fontSize: 11, color: TEXT_MUTED, marginTop: 1 },
  emptyState: { alignItems: 'center', paddingVertical: 56, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: TEXT_MUTED },
  emptySubtitle: {
    fontSize: 13,
    color: TEXT_MUTED,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  stickyBottomBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: CREAM_BG,
    borderTopWidth: 1,
    borderTopColor: BORDER_WARM,
    shadowColor: 'rgba(42, 30, 24, 0.08)',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 6,
  },
  stickyPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: TERRACOTTA,
    paddingVertical: 13,
    borderRadius: 14,
  },
  stickyPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  stickySecondaryBtn: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: TERRACOTTA,
  },
  stickySecondaryText: {
    color: TERRACOTTA,
    fontSize: 13.5,
    fontWeight: '800',
  },
});
