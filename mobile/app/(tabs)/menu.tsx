import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Image,
  Switch,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '~/components/Header';
import { SearchBar } from '~/components/SearchBar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Colors } from '~/constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import {
  categoryService,
  productService,
  type BackendCategory,
  type BackendProduct,
} from '../../services';
import { formatCurrency } from '../../utils/format';

export default function MenuScreen() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('Tất cả');
  const [showOnly, setShowOnly] = useState<'all' | 'available' | 'unavailable'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editItem, setEditItem] = useState<BackendProduct | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const fetchData = useCallback(async () => {
    try {
      const prodList = await productService.list();
      setProducts(prodList || []);
      if (!isStaff) {
        try {
          const catList = await categoryService.list();
          setCategories(catList || []);
        } catch {
          // Fallback to deriving categories if needed
        }
      }
      setErrorMsg(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải thực đơn từ server';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isStaff]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchData();
  };

  const categoryTabs = useMemo(() => {
    const names = new Set<string>(['Tất cả']);
    categories.forEach((c) => names.add(c.name));
    products.forEach((p) => {
      if (p.category?.name) names.add(p.category.name);
    });
    return Array.from(names);
  }, [categories, products]);

  const filtered = useMemo(() => {
    return products.filter((item) => {
      const catName = item.category?.name ?? '';
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        catName.toLowerCase().includes(search.toLowerCase());
      const matchCategory = activeCategory === 'Tất cả' || catName === activeCategory;
      const isAvail = item.status === 'AVAILABLE';
      const matchAvail = showOnly === 'all' || (showOnly === 'available' ? isAvail : !isAvail);
      return matchSearch && matchCategory && matchAvail;
    });
  }, [products, search, activeCategory, showOnly]);

  const availableCount = useMemo(
    () => products.filter((i) => i.status === 'AVAILABLE').length,
    [products]
  );

  const handleToggle = async (item: BackendProduct, available: boolean) => {
    if (isStaff) return;
    const nextStatus = available ? 'AVAILABLE' : 'UNAVAILABLE';
    // Optimistic update
    setProducts((prev) => prev.map((p) => (p.id === item.id ? { ...p, status: nextStatus } : p)));
    try {
      await productService.update(item.id, { status: nextStatus });
    } catch (err: unknown) {
      // Revert on failure
      setProducts((prev) => prev.map((p) => (p.id === item.id ? { ...p, status: item.status } : p)));
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể cập nhật trạng thái món');
    }
  };

  return (
    <View style={styles.container}>
      <Header
        title="Thực đơn"
        subtitle={`${availableCount}/${products.length} món đang bán${isStaff ? ' • (Chế độ xem)' : ''}`}
        rightAction={!isStaff ? { icon: 'add', onPress: () => setShowAddModal(true) } : undefined}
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
          <TouchableOpacity
            onPress={() => setShowOnly('all')}
            style={[styles.sumCard, showOnly === 'all' && styles.sumCardActive]}
            activeOpacity={0.7}
          >
            <Text style={[styles.sumNum, showOnly === 'all' && styles.sumNumActive]}>{products.length}</Text>
            <Text style={[styles.sumLabel, showOnly === 'all' && styles.sumLabelActive]}>Tất cả</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowOnly('available')}
            style={[styles.sumCard, styles.sumCardSuccess, showOnly === 'available' && styles.sumCardSuccessActive]}
            activeOpacity={0.7}
          >
            <Text style={[styles.sumNum, { color: Colors.success }]}>{availableCount}</Text>
            <Text style={[styles.sumLabel, { color: Colors.success }]}>Còn phục vụ</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowOnly('unavailable')}
            style={[styles.sumCard, styles.sumCardDanger, showOnly === 'unavailable' && styles.sumCardDangerActive]}
            activeOpacity={0.7}
          >
            <Text style={[styles.sumNum, { color: Colors.danger }]}>{products.length - availableCount}</Text>
            <Text style={[styles.sumLabel, { color: Colors.danger }]}>Tạm ngừng</Text>
          </TouchableOpacity>
        </View>

        <SearchBar value={search} onChangeText={setSearch} placeholder="Tìm tên món, danh mục..." />

        {/* Category chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.pills}>
            {categoryTabs.map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => setActiveCategory(cat)}
                style={[styles.pill, activeCategory === cat && styles.pillActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.pillText, activeCategory === cat && styles.pillTextActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <Text style={styles.resultCount}>{filtered.length} món</Text>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={{ marginTop: 10, color: Colors.textSecondary }}>Đang tải thực đơn...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="restaurant-outline" size={48} color={Colors.gray300} />
            <Text style={styles.emptyTitle}>Không tìm thấy</Text>
            <Text style={styles.emptySubtitle}>Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm</Text>
            {!isStaff ? (
              <Button label="Thêm món mới" onPress={() => setShowAddModal(true)} icon="add" style={{ marginTop: 8 }} />
            ) : null}
          </View>
        ) : (
          filtered.map((item) => {
            const isAvailable = item.status === 'AVAILABLE';
            const showImage = Boolean(item.imageUrl) && !failedImages[item.id];
            return (
              <View key={item.id} style={styles.productCard}>
                {showImage ? (
                  <Image
                    source={{ uri: item.imageUrl! }}
                    style={styles.productImage}
                    resizeMode="cover"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                  />
                ) : (
                  <View style={styles.productImagePlaceholder}>
                    <Ionicons name="restaurant" size={28} color={Colors.primary} />
                  </View>
                )}

                <View style={styles.productBody}>
                  <View style={styles.nameRow}>
                    <Text style={styles.productName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {!isStaff ? (
                      <TouchableOpacity
                        onPress={() => setEditItem(item)}
                        style={styles.editBtn}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="pencil" size={13} color={Colors.textSecondary} />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <Text style={styles.productCategory}>{item.category?.name ?? 'Chưa phân loại'}</Text>
                  {item.description ? (
                    <Text style={styles.productDesc} numberOfLines={1}>
                      {item.description}
                    </Text>
                  ) : null}

                  {!isStaff && item.recipes && item.recipes.length > 0 ? (
                    <Text style={styles.recipeInfo}>
                      Định mức: {item.recipes.length} nguyên liệu
                    </Text>
                  ) : null}

                  <View style={styles.productFooter}>
                    <Text style={styles.productPrice}>{formatCurrency(item.sellingPrice)}</Text>

                    {!isStaff ? (
                      <View style={styles.switchRow}>
                        <Text
                          style={[
                            styles.availableLabel,
                            { color: isAvailable ? Colors.success : Colors.textSecondary },
                          ]}
                        >
                          {isAvailable ? 'Còn' : 'Hết'}
                        </Text>
                        <Switch
                          value={isAvailable}
                          onValueChange={(v) => handleToggle(item, v)}
                          trackColor={{ false: Colors.gray200, true: Colors.primaryLight }}
                          thumbColor={isAvailable ? Colors.primary : Colors.gray400}
                          style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
                        />
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.statusTag,
                          { backgroundColor: isAvailable ? Colors.successLight : Colors.dangerLight },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: isAvailable ? Colors.success : Colors.danger,
                          }}
                        >
                          {isAvailable ? 'Còn món' : 'Hết món'}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Add Modal: Only Admin */}
      {!isStaff ? (
        <Modal
          visible={showAddModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowAddModal(false)}
        >
          <AddEditProductModal
            categories={categories}
            onClose={() => setShowAddModal(false)}
            onSaved={() => {
              setShowAddModal(false);
              void fetchData();
            }}
          />
        </Modal>
      ) : null}

      {/* Edit Modal: Only Admin */}
      {!isStaff && editItem ? (
        <Modal
          visible={!!editItem}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setEditItem(null)}
        >
          <AddEditProductModal
            item={editItem}
            categories={categories}
            onClose={() => setEditItem(null)}
            onSaved={() => {
              setEditItem(null);
              void fetchData();
            }}
          />
        </Modal>
      ) : null}
    </View>
  );
}

function AddEditProductModal({
  item,
  categories,
  onClose,
  onSaved,
}: {
  item?: BackendProduct;
  categories: BackendCategory[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [price, setPrice] = useState(item?.sellingPrice ? String(item.sellingPrice) : '');
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? categories[0]?.id ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const trimmedName = name.trim();
    const numPrice = Number(price);
    if (!trimmedName || !categoryId || !Number.isFinite(numPrice) || numPrice <= 0) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên món, chọn danh mục và giá bán hợp lệ.');
      return;
    }

    setSaving(true);
    try {
      if (item) {
        await productService.update(item.id, {
          name: trimmedName,
          categoryId,
          sellingPrice: numPrice,
          description: description.trim() || undefined,
        });
      } else {
        await productService.create({
          name: trimmedName,
          categoryId,
          sellingPrice: numPrice,
          description: description.trim() || undefined,
          status: 'AVAILABLE',
        });
      }
      onSaved();
    } catch (err: unknown) {
      Alert.alert('Lỗi lưu món ăn', err instanceof Error ? err.message : 'Không thể lưu món');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={modalStyles.overlay}>
      <View style={modalStyles.card}>
        <View style={modalStyles.header}>
          <Text style={modalStyles.title}>{item ? 'Chỉnh sửa món (Admin)' : 'Thêm món mới (Admin)'}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={modalStyles.body} showsVerticalScrollIndicator={false}>
          <Input label="Tên món" value={name} onChangeText={setName} placeholder="Vd: Phở Bò" icon="restaurant" />

          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.text }}>Danh mục</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {categories.map((cat) => {
                  const active = cat.id === categoryId;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>{cat.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          <Input
            label="Giá (VND)"
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
            placeholder="55000"
            icon="cash"
            hint="Nhập giá không có dấu phẩy"
          />
          <Input
            label="Mô tả"
            value={description}
            onChangeText={setDescription}
            placeholder="Mô tả ngắn về món ăn"
            icon="document-text"
            multiline
            numberOfLines={3}
          />
          <View style={modalStyles.actions}>
            <View style={{ flex: 1 }}>
              <Button label="Huỷ" onPress={onClose} variant="secondary" fullWidth />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={item ? 'Lưu thay đổi' : 'Thêm mới'}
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
  title: { fontSize: 19, fontWeight: '800', color: Colors.text },
  body: { gap: 14 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 12 },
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
  sumCard: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    gap: 2,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sumCardActive: { backgroundColor: Colors.text, borderColor: Colors.text },
  sumCardSuccess: { backgroundColor: Colors.successLight, borderColor: Colors.successLight },
  sumCardSuccessActive: { borderColor: Colors.success },
  sumCardDanger: { backgroundColor: Colors.dangerLight, borderColor: Colors.dangerLight },
  sumCardDangerActive: { borderColor: Colors.danger },
  sumNum: { fontSize: 20, fontWeight: '800', color: Colors.text },
  sumNumActive: { color: Colors.white },
  sumLabel: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  sumLabelActive: { color: Colors.white },
  pills: { flexDirection: 'row', gap: 8, paddingRight: 16 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pillText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  pillTextActive: { color: Colors.white },
  resultCount: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  productCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    overflow: 'hidden',
    flexDirection: 'row',
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  productImage: { width: 100, height: 116, backgroundColor: Colors.gray100 },
  productImagePlaceholder: {
    width: 100,
    height: 116,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productBody: { flex: 1, padding: 12, gap: 3, justifyContent: 'space-between' },
  nameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  productName: { flex: 1, fontSize: 15, fontWeight: '700', color: Colors.text, marginRight: 6 },
  editBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productCategory: { fontSize: 11, color: Colors.primary, fontWeight: '600' },
  productDesc: { fontSize: 12, color: Colors.textSecondary },
  recipeInfo: { fontSize: 11, color: Colors.textSecondary, fontStyle: 'italic' },
  productFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  productPrice: { fontSize: 15, fontWeight: '800', color: Colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  availableLabel: { fontSize: 11, fontWeight: '600' },
  statusTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary },
  emptySubtitle: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingHorizontal: 40 },
});
