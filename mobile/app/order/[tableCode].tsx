import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Image,
  SafeAreaView,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  paymentService,
  publicService,
  type PublicMenuItem,
  type PublicTableInfo,
  type VietQRPaymentInfo,
} from '../../services';
import { VietQRCard } from '../../components/VietQRCard';
import { Colors } from '../../constants/Colors';
import { formatDateTime } from '../../utils/format';

interface CartItem {
  product: PublicMenuItem;
  quantity: number;
  note: string;
}

const QUICK_NOTES = ['Ít đá', 'Không đá', 'Không hành', 'Ít đường', 'Cay vừa', 'Không cay', 'Giao sau'];

const formatVND = (value: number | string) => {
  const num = typeof value === 'number' ? value : Number(value) || 0;
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
};

export default function GuestOrderScreen() {
  const params = useLocalSearchParams<{ tableCode: string; token?: string; qrToken?: string }>();
  const rawTableCode = params.tableCode ?? '1';
  let tableCode = rawTableCode;
  try {
    tableCode = decodeURIComponent(rawTableCode);
  } catch {
    tableCode = rawTableCode;
  }
  const token = params.token ?? params.qrToken ?? '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tableInfo, setTableInfo] = useState<PublicTableInfo | null>(null);
  const [menu, setMenu] = useState<PublicMenuItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('Tất cả');
  const [searchQuery, setSearchQuery] = useState('');

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isCartVisible, setIsCartVisible] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'TRANSFER' | 'CARD'>('CASH');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Note Modal state
  const [noteModalItem, setNoteModalItem] = useState<{ product: PublicMenuItem; currentNote: string } | null>(null);
  const [customNote, setCustomNote] = useState('');

  // Placed Order Success & VietQR Payment state
  const [placedOrder, setPlacedOrder] = useState<any | null>(null);
  const [showVietQR, setShowVietQR] = useState(false);
  const [vietQrData, setVietQrData] = useState<VietQRPaymentInfo | null>(null);
  const [vietQrLoading, setVietQrLoading] = useState(false);
  const [vietQrError, setVietQrError] = useState<string | null>(null);

  const loadVietQRForPlacedOrder = useCallback(
    async (orderId: string) => {
      setVietQrLoading(true);
      setVietQrError(null);
      try {
        const info = await paymentService.getVietQR(orderId, token);
        setVietQrData(info);
      } catch (err: unknown) {
        setVietQrError(err instanceof Error ? err.message : 'Không thể tải mã VietQR');
      } finally {
        setVietQrLoading(false);
      }
    },
    [token]
  );

  const fetchMenu = useCallback(async () => {
    if (!token) {
      setError('Thiếu mã bảo mật QR bàn (?token=...). Vui lòng quét lại mã QR tại bàn của bạn.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await publicService.getMenu(tableCode, token);
      setTableInfo(data.table);
      setMenu(data.menu || data.products || []);
    } catch (err: any) {
      setError(err?.message || 'Không thể tải thực đơn bàn. Vui lòng quét lại mã QR hoặc gọi nhân viên.');
    } finally {
      setLoading(false);
    }
  }, [tableCode, token]);

  useEffect(() => {
    fetchMenu();
  }, [fetchMenu]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    set.add('Tất cả');
    menu.forEach((item) => {
      const cat = item.categoryName || item.category?.name;
      if (cat) set.add(cat);
    });
    return Array.from(set);
  }, [menu]);

  // Filtered menu
  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      const cat = item.categoryName || item.category?.name || '';
      const matchesCategory = activeCategory === 'Tất cả' || cat === activeCategory;
      const matchesSearch =
        searchQuery.trim() === '' ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.description?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
      return matchesCategory && matchesSearch;
    });
  }, [menu, activeCategory, searchQuery]);

  // Cart operations
  const getItemQuantity = (productId: string) => {
    const found = cart.find((c) => c.product.id === productId);
    return found ? found.quantity : 0;
  };

  const getItemNote = (productId: string) => {
    const found = cart.find((c) => c.product.id === productId);
    return found?.note || '';
  };

  const addToCart = (product: PublicMenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { product, quantity: 1, note: '' }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === productId);
      if (existing && existing.quantity > 1) {
        return prev.map((c) =>
          c.product.id === productId ? { ...c, quantity: c.quantity - 1 } : c
        );
      }
      return prev.filter((c) => c.product.id !== productId);
    });
  };

  const openNoteModal = (product: PublicMenuItem) => {
    const existing = cart.find((c) => c.product.id === product.id);
    const note = existing?.note || '';
    setNoteModalItem({ product, currentNote: note });
    setCustomNote(note);
  };

  const saveNote = () => {
    if (!noteModalItem) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === noteModalItem.product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === noteModalItem.product.id ? { ...c, note: customNote.trim() } : c
        );
      }
      // If not yet in cart, add with qty 1
      return [...prev, { product: noteModalItem.product, quantity: 1, note: customNote.trim() }];
    });
    setNoteModalItem(null);
  };

  const totalItemsCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const totalCartAmount = useMemo(() => {
    return cart.reduce((sum, item) => sum + Number(item.product.sellingPrice) * item.quantity, 0);
  }, [cart]);

  // Submit Order handler
  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    setIsSubmitting(true);
    try {
      const payload = {
        token,
        table: tableCode,
        tableNumber: tableInfo?.tableNumber,
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          ...(item.note.trim() ? { note: item.note.trim() } : {}),
        })),
        paymentMethod,
      };

      const result = await publicService.submitOrder(payload);
      setPlacedOrder(result);
      setCart([]);
      setIsCartVisible(false);
      setVietQrData(null);
      if (paymentMethod === 'TRANSFER') {
        setShowVietQR(true);
        void loadVietQRForPlacedOrder(result.id);
      } else {
        setShowVietQR(false);
      }
    } catch (err: any) {
      Alert.alert('Đặt món không thành công', err?.message || 'Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 1. Loading State
  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Đang tải thực đơn bàn...</Text>
      </SafeAreaView>
    );
  }

  // 2. Error State
  if (error || !tableInfo) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={64} color={Colors.danger} />
        <Text style={styles.errorTitle}>Không thể truy cập bàn</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchMenu}>
          <Ionicons name="refresh" size={18} color={Colors.white} />
          <Text style={styles.retryBtnText}>Thử lại</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // 3. Order Placed Confirmation Screen
  if (placedOrder) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.successScroll}>
          <View style={styles.successIconWrapper}>
            <Ionicons name="checkmark-circle" size={80} color={Colors.success} />
          </View>
          <Text style={styles.successTitle}>Gửi đơn thành công!</Text>
          <Text style={styles.successSubtitle}>
            Bếp và nhân viên đã nhận được đơn của {tableInfo.tableNumber}. Món ăn đang được chuẩn bị.
          </Text>

          <View style={styles.receiptCard}>
            <View style={styles.receiptHeader}>
              <Text style={styles.receiptId}>Mã đơn #{placedOrder.id?.slice(-6)?.toUpperCase() ?? 'ORDER'}</Text>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>ĐANG CHỜ BẾP</Text>
              </View>
            </View>

            <View style={styles.receiptDivider} />

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Bàn số</Text>
              <Text style={styles.receiptValue}>{tableInfo.tableNumber}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Thời gian đặt</Text>
              <Text style={styles.receiptValue}>
                {formatDateTime(placedOrder.createdAt || new Date())}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Phương thức thanh toán</Text>
              <Text style={styles.receiptValue}>
                {showVietQR || paymentMethod === 'TRANSFER'
                  ? 'Chuyển khoản QR / Ví MoMo'
                  : paymentMethod === 'CASH'
                  ? 'Tiền mặt tại bàn'
                  : 'Thẻ'}
              </Text>
            </View>

            <View style={styles.receiptDivider} />

            <Text style={styles.receiptSectionTitle}>Chi tiết món đã gọi:</Text>
            {(placedOrder.items || []).map((item: any, idx: number) => (
              <View key={idx} style={{ gap: 2 }}>
                <View style={styles.receiptItemRow}>
                  <Text style={styles.receiptItemQty}>{item.quantity}x</Text>
                  <Text style={styles.receiptItemName}>{item.product?.name ?? 'Món ăn'}</Text>
                  <Text style={styles.receiptItemPrice}>{formatVND(item.subtotal)}</Text>
                </View>
                {item.note ? (
                  <Text style={{ fontSize: 12, color: Colors.textSecondary, fontStyle: 'italic', marginLeft: 32 }}>
                    Ghi chú: {item.note}
                  </Text>
                ) : null}
              </View>
            ))}

            <View style={styles.receiptDivider} />

            <View style={styles.receiptTotalRow}>
              <Text style={styles.receiptTotalLabel}>Tổng thanh toán:</Text>
              <Text style={styles.receiptTotalValue}>{formatVND(placedOrder.finalAmount ?? placedOrder.totalAmount)}</Text>
            </View>
          </View>

          {/* Guest Payment Section: Choose VietQR / MoMo or Pay at Table */}
          <View style={styles.guestPaySection}>
            <Text style={styles.guestPayHeading}>Thanh toán đơn hàng</Text>
            <View style={styles.guestPayTabs}>
              <TouchableOpacity
                style={[styles.guestPayTab, !showVietQR && styles.guestPayTabActive]}
                onPress={() => setShowVietQR(false)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="cash-outline"
                  size={16}
                  color={!showVietQR ? '#E85D2A' : Colors.textSecondary}
                />
                <Text style={[styles.guestPayTabText, !showVietQR && styles.guestPayTabTextActive]}>
                  Tiền mặt tại bàn
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.guestPayTab, showVietQR && styles.guestPayTabActive]}
                onPress={() => {
                  setShowVietQR(true);
                  if (!vietQrData && !vietQrLoading && placedOrder?.id) {
                    void loadVietQRForPlacedOrder(placedOrder.id);
                  }
                }}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="qr-code-outline"
                  size={16}
                  color={showVietQR ? '#E85D2A' : Colors.textSecondary}
                />
                <Text style={[styles.guestPayTabText, showVietQR && styles.guestPayTabTextActive]}>
                  Chuyển khoản QR / MoMo
                </Text>
              </TouchableOpacity>
            </View>

            {showVietQR ? (
              <VietQRCard
                data={vietQrData}
                loading={vietQrLoading}
                error={vietQrError}
                onRetry={() => placedOrder?.id && void loadVietQRForPlacedOrder(placedOrder.id)}
              />
            ) : (
              <View style={styles.cashHintBox}>
                <Ionicons name="information-circle-outline" size={18} color="#75655C" />
                <Text style={styles.cashHintText}>
                  Bạn có thể thanh toán trực tiếp với nhân viên tại bàn, hoặc chuyển sang tab{' '}
                  <Text style={{ fontWeight: '700', color: '#E85D2A' }}>
                    Chuyển khoản QR / MoMo
                  </Text>{' '}
                  bất cứ lúc nào.
                </Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={styles.orderMoreBtn}
            onPress={() => {
              setPlacedOrder(null);
              setShowVietQR(false);
              setVietQrData(null);
            }}
          >
            <Ionicons name="restaurant-outline" size={20} color={Colors.primary} />
            <Text style={styles.orderMoreBtnText}>Gọi thêm món khác</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // 4. Main Menu & Ordering Screen
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoCircle}>
            <Ionicons name="restaurant" size={20} color={Colors.white} />
          </View>
          <View>
            <Text style={styles.brandTitle}>ALN Restaurant</Text>
            <View style={styles.tableBadge}>
              <Ionicons name="location" size={12} color={Colors.primary} />
              <Text style={styles.tableBadgeText}>{tableInfo.tableNumber}</Text>
              <View style={styles.onlineDot} />
              <Text style={styles.tableStatusText}>
                {tableInfo.status === 'OCCUPIED' ? 'Đang phục vụ' : 'Sẵn sàng phục vụ'}
              </Text>
            </View>
          </View>
        </View>

        {totalItemsCount > 0 ? (
          <TouchableOpacity
            style={styles.cartIconBtn}
            onPress={() => setIsCartVisible(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="cart" size={22} color={Colors.primary} />
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{totalItemsCount}</Text>
            </View>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Search Input */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={Colors.gray400} />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm kiếm món ăn, đồ uống..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor={Colors.gray400}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={Colors.gray400} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Categories Tabs */}
      <View style={styles.categoryContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryPill, isActive && styles.categoryPillActive]}
                onPress={() => setActiveCategory(cat)}
                activeOpacity={0.7}
              >
                <Text style={[styles.categoryText, isActive && styles.categoryTextActive]}>{cat}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Menu List */}
      <ScrollView contentContainerStyle={styles.menuList} showsVerticalScrollIndicator={false}>
        <Text style={styles.menuSectionTitle}>
          {activeCategory} ({filteredMenu.length})
        </Text>

        {filteredMenu.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="fast-food-outline" size={48} color={Colors.gray300} />
            <Text style={styles.emptyText}>Không tìm thấy món ăn nào</Text>
          </View>
        ) : (
          filteredMenu.map((dish) => {
            const qty = getItemQuantity(dish.id);
            const note = getItemNote(dish.id);
            const showImage = Boolean(dish.imageUrl) && !failedImages[dish.id];

            return (
              <View key={dish.id} style={styles.dishCard}>
                {showImage ? (
                  <Image
                    source={{ uri: dish.imageUrl! }}
                    style={styles.dishImage}
                    resizeMode="cover"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [dish.id]: true }))
                    }
                  />
                ) : (
                  <View style={styles.dishImagePlaceholder}>
                    <Ionicons name="restaurant-outline" size={28} color={Colors.primary} />
                  </View>
                )}

                <View style={styles.dishContent}>
                  <Text style={styles.dishName}>{dish.name}</Text>
                  {dish.description ? (
                    <Text style={styles.dishDesc} numberOfLines={2}>
                      {dish.description}
                    </Text>
                  ) : null}

                  <Text style={styles.dishPrice}>{formatVND(dish.sellingPrice)}</Text>

                  {note ? (
                    <TouchableOpacity onPress={() => openNoteModal(dish)} style={styles.dishNoteTag}>
                      <Ionicons name="create-outline" size={12} color={Colors.primary} />
                      <Text style={styles.dishNoteText} numberOfLines={1}>
                        Ghi chú: {note}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <View style={styles.dishActions}>
                    <TouchableOpacity
                      style={styles.addNoteBtn}
                      onPress={() => openNoteModal(dish)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="chatbox-ellipses-outline" size={14} color={Colors.textSecondary} />
                      <Text style={styles.addNoteBtnText}>{note ? 'Sửa ghi chú' : 'Ghi chú'}</Text>
                    </TouchableOpacity>

                    {qty > 0 ? (
                      <View style={styles.qtyControlRow}>
                        <TouchableOpacity
                          style={styles.qtyBtn}
                          onPress={() => removeFromCart(dish.id)}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="remove" size={16} color={Colors.primary} />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{qty}</Text>
                        <TouchableOpacity
                          style={[styles.qtyBtn, styles.qtyBtnPlus]}
                          onPress={() => addToCart(dish)}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="add" size={16} color={Colors.white} />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.addDishBtn}
                        onPress={() => addToCart(dish)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="add" size={16} color={Colors.white} />
                        <Text style={styles.addDishBtnText}>Chọn</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: totalItemsCount > 0 ? 100 : 30 }} />
      </ScrollView>

      {/* Floating Bottom Cart Bar */}
      {totalItemsCount > 0 ? (
        <View style={styles.floatingCartBar}>
          <View>
            <Text style={styles.floatingCartItems}>{totalItemsCount} món đã chọn</Text>
            <Text style={styles.floatingCartTotal}>{formatVND(totalCartAmount)}</Text>
          </View>

          <TouchableOpacity
            style={styles.floatingCartBtn}
            onPress={() => setIsCartVisible(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.floatingCartBtnText}>Xem giỏ hàng</Text>
            <Ionicons name="arrow-forward" size={18} color={Colors.white} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Modal: Item Note Customization */}
      <Modal
        visible={!!noteModalItem}
        transparent
        animationType="fade"
        onRequestClose={() => setNoteModalItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.noteModalCard}>
            <View style={styles.noteModalHeader}>
              <Text style={styles.noteModalTitle}>Ghi chú: {noteModalItem?.product.name}</Text>
              <TouchableOpacity onPress={() => setNoteModalItem(null)}>
                <Ionicons name="close" size={22} color={Colors.gray600} />
              </TouchableOpacity>
            </View>

            <Text style={styles.notePrompt}>Gợi ý nhanh:</Text>
            <View style={styles.quickNotesRow}>
              {QUICK_NOTES.map((qn) => (
                <TouchableOpacity
                  key={qn}
                  style={[
                    styles.quickNotePill,
                    customNote.includes(qn) && styles.quickNotePillActive,
                  ]}
                  onPress={() => {
                    if (customNote.includes(qn)) {
                      setCustomNote(customNote.replace(qn, '').trim());
                    } else {
                      setCustomNote((prev) => (prev ? `${prev}, ${qn}` : qn));
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.quickNoteText,
                      customNote.includes(qn) && styles.quickNoteTextActive,
                    ]}
                  >
                    {qn}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.noteTextInput}
              placeholder="Nhập ghi chú khác (VD: ít đá, không hành...)"
              value={customNote}
              onChangeText={setCustomNote}
              placeholderTextColor={Colors.gray400}
              multiline
            />

            <View style={styles.noteModalActions}>
              <TouchableOpacity
                style={styles.noteCancelBtn}
                onPress={() => setNoteModalItem(null)}
              >
                <Text style={styles.noteCancelBtnText}>Huỷ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.noteSaveBtn} onPress={saveNote}>
                <Text style={styles.noteSaveBtnText}>Lưu ghi chú</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Full Cart & Checkout */}
      <Modal
        visible={isCartVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsCartVisible(false)}
      >
        <SafeAreaView style={styles.cartModalContainer}>
          <View style={styles.cartModalHeader}>
            <Text style={styles.cartModalTitle}>Giỏ hàng {tableInfo.tableNumber}</Text>
            <TouchableOpacity onPress={() => setIsCartVisible(false)} style={styles.cartCloseBtn}>
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.cartList}>
            {cart.map((item) => (
              <View key={item.product.id} style={styles.cartItemRow}>
                <View style={styles.cartItemLeft}>
                  <Text style={styles.cartItemName}>{item.product.name}</Text>
                  <Text style={styles.cartItemPrice}>{formatVND(item.product.sellingPrice)}</Text>
                  {item.note ? (
                    <Text style={styles.cartItemNote}>📝 {item.note}</Text>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => {
                      setIsCartVisible(false);
                      setTimeout(() => openNoteModal(item.product), 300);
                    }}
                  >
                    <Text style={styles.cartItemEditNote}>Sửa ghi chú</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.cartQtyControls}>
                  <TouchableOpacity
                    style={styles.cartQtyBtn}
                    onPress={() => removeFromCart(item.product.id)}
                  >
                    <Ionicons name="remove" size={16} color={Colors.primary} />
                  </TouchableOpacity>
                  <Text style={styles.cartQtyText}>{item.quantity}</Text>
                  <TouchableOpacity
                    style={[styles.cartQtyBtn, styles.cartQtyBtnPlus]}
                    onPress={() => addToCart(item.product)}
                  >
                    <Ionicons name="add" size={16} color={Colors.white} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <View style={styles.paymentSection}>
              <Text style={styles.paymentTitle}>Hình thức thanh toán tại bàn:</Text>
              <View style={styles.paymentRow}>
                {[
                  { id: 'CASH', label: 'Tiền mặt', icon: 'cash-outline' },
                  { id: 'TRANSFER', label: 'QR / MoMo', icon: 'qr-code-outline' },
                  { id: 'CARD', label: 'Thẻ', icon: 'card-outline' },
                ].map((pm) => (
                  <TouchableOpacity
                    key={pm.id}
                    style={[
                      styles.paymentOption,
                      paymentMethod === pm.id && styles.paymentOptionActive,
                    ]}
                    onPress={() => setPaymentMethod(pm.id as any)}
                  >
                    <Ionicons
                      name={pm.icon as any}
                      size={20}
                      color={paymentMethod === pm.id ? Colors.primary : Colors.gray600}
                    />
                    <Text
                      style={[
                        styles.paymentOptionText,
                        paymentMethod === pm.id && styles.paymentOptionTextActive,
                      ]}
                    >
                      {pm.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.cartTotalSummary}>
              <View style={styles.cartSummaryRow}>
                <Text style={styles.cartSummaryLabel}>Số lượng món:</Text>
                <Text style={styles.cartSummaryValue}>{totalItemsCount} món</Text>
              </View>
              <View style={styles.cartSummaryRow}>
                <Text style={styles.cartSummaryLabel}>Tổng tiền:</Text>
                <Text style={styles.cartSummaryTotal}>{formatVND(totalCartAmount)}</Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.cartFooter}>
            <TouchableOpacity
              style={[styles.checkoutBtn, isSubmitting && styles.checkoutBtnDisabled]}
              onPress={handlePlaceOrder}
              disabled={isSubmitting || cart.length === 0}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="paper-plane" size={20} color={Colors.white} />
                  <Text style={styles.checkoutBtnText}>
                    Xác nhận gửi đơn • {formatVND(totalCartAmount)}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F8FAFC',
  },
  loadingText: { marginTop: 14, fontSize: 15, color: Colors.textSecondary },
  errorTitle: { fontSize: 20, fontWeight: '700', color: Colors.danger, marginTop: 12 },
  errorMessage: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
    lineHeight: 20,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryBtnText: { color: Colors.white, fontWeight: '700', fontSize: 15 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  tableBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  tableBadgeText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  onlineDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.success, marginLeft: 4 },
  tableStatusText: { fontSize: 12, color: Colors.textSecondary },
  cartIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: Colors.primaryDark,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: { color: Colors.white, fontSize: 11, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.text },
  categoryContainer: { marginTop: 10 },
  categoryScroll: { paddingHorizontal: 16, gap: 8 },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  categoryPillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  categoryText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  categoryTextActive: { color: Colors.white },
  menuList: { padding: 16, gap: 12 },
  menuSectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  emptyContainer: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: { color: Colors.gray400, fontSize: 14 },
  dishCard: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 2,
  },
  dishImage: { width: 84, height: 84, borderRadius: 12 },
  dishImagePlaceholder: {
    width: 84,
    height: 84,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishContent: { flex: 1, justifyContent: 'space-between' },
  dishName: { fontSize: 15, fontWeight: '700', color: Colors.text },
  dishDesc: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  dishPrice: { fontSize: 15, fontWeight: '800', color: Colors.primary, marginTop: 4 },
  dishNoteTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  dishNoteText: { fontSize: 11, color: Colors.primaryDark, fontWeight: '600' },
  dishActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  addNoteBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addNoteBtnText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },
  addDishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 4,
  },
  addDishBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  qtyControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.gray100,
    borderRadius: 10,
    padding: 2,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnPlus: { backgroundColor: Colors.primary },
  qtyText: { fontSize: 14, fontWeight: '700', color: Colors.text, minWidth: 16, textAlign: 'center' },
  floatingCartBar: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 24 : 16,
    left: 16,
    right: 16,
    backgroundColor: Colors.gray900,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  floatingCartItems: { color: Colors.gray300, fontSize: 12 },
  floatingCartTotal: { color: Colors.white, fontSize: 17, fontWeight: '800', marginTop: 1 },
  floatingCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  floatingCartBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  noteModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  noteModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noteModalTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, flex: 1 },
  notePrompt: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  quickNotesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quickNotePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: Colors.gray100,
  },
  quickNotePillActive: { backgroundColor: Colors.primaryLight },
  quickNoteText: { fontSize: 12, color: Colors.textSecondary },
  quickNoteTextActive: { color: Colors.primaryDark, fontWeight: '700' },
  noteTextInput: {
    backgroundColor: Colors.gray100,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  noteModalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  noteCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
  },
  noteCancelBtnText: { color: Colors.text, fontWeight: '600' },
  noteSaveBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  noteSaveBtnText: { color: Colors.white, fontWeight: '700' },
  cartModalContainer: { flex: 1, backgroundColor: Colors.white },
  cartModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  cartModalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  cartCloseBtn: { padding: 4 },
  cartList: { padding: 16, gap: 14 },
  cartItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  cartItemLeft: { flex: 1, paddingRight: 10 },
  cartItemName: { fontSize: 15, fontWeight: '700', color: Colors.text },
  cartItemPrice: { fontSize: 13, color: Colors.primary, fontWeight: '700', marginTop: 2 },
  cartItemNote: { fontSize: 12, color: Colors.textSecondary, fontStyle: 'italic', marginTop: 3 },
  cartItemEditNote: { fontSize: 11, color: Colors.primary, fontWeight: '600', marginTop: 3 },
  cartQtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.gray100,
    borderRadius: 10,
    padding: 4,
  },
  cartQtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartQtyBtnPlus: { backgroundColor: Colors.primary },
  cartQtyText: { fontSize: 14, fontWeight: '700', minWidth: 20, textAlign: 'center' },
  paymentSection: { marginTop: 10, gap: 8 },
  paymentTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  paymentRow: { flexDirection: 'row', gap: 8 },
  paymentOption: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    gap: 4,
  },
  paymentOptionActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  paymentOptionText: { fontSize: 12, color: Colors.gray600, fontWeight: '500' },
  paymentOptionTextActive: { color: Colors.primaryDark, fontWeight: '700' },
  cartTotalSummary: {
    backgroundColor: Colors.gray100,
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
    gap: 8,
  },
  cartSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cartSummaryLabel: { fontSize: 14, color: Colors.textSecondary },
  cartSummaryValue: { fontSize: 14, fontWeight: '600', color: Colors.text },
  cartSummaryTotal: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  cartFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.white,
  },
  checkoutBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  checkoutBtnDisabled: { opacity: 0.6 },
  checkoutBtnText: { color: Colors.white, fontSize: 16, fontWeight: '700' },
  successScroll: { padding: 24, alignItems: 'center', gap: 14 },
  successIconWrapper: { marginTop: 20 },
  successTitle: { fontSize: 22, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  successSubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  receiptCard: {
    width: '100%',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  receiptHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  receiptId: { fontSize: 16, fontWeight: '800', color: Colors.text },
  statusBadge: {
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '800', color: Colors.warning },
  receiptDivider: { height: 1, backgroundColor: Colors.border, marginVertical: 4 },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between' },
  receiptLabel: { fontSize: 13, color: Colors.textSecondary },
  receiptValue: { fontSize: 13, fontWeight: '700', color: Colors.text },
  receiptSectionTitle: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary, marginTop: 4 },
  receiptItemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  receiptItemQty: { fontSize: 13, fontWeight: '800', color: Colors.primary, width: 24 },
  receiptItemName: { flex: 1, fontSize: 13, color: Colors.text },
  receiptItemPrice: { fontSize: 13, fontWeight: '700', color: Colors.text },
  receiptTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  receiptTotalLabel: { fontSize: 15, fontWeight: '700', color: Colors.text },
  receiptTotalValue: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  orderMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primaryLight,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 24,
    marginTop: 10,
  },
  orderMoreBtnText: { color: Colors.primaryDark, fontSize: 15, fontWeight: '700' },
  guestPaySection: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#FAF7F2',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EBE0D4',
    gap: 12,
    marginTop: 4,
  },
  guestPayHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1E18',
  },
  guestPayTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  guestPayTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  guestPayTabActive: {
    borderColor: '#E85D2A',
    backgroundColor: '#FFF1EB',
  },
  guestPayTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
  },
  guestPayTabTextActive: {
    color: '#C9491B',
  },
  cashHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EBE0D4',
  },
  cashHintText: {
    flex: 1,
    fontSize: 12.5,
    color: '#75655C',
    lineHeight: 18,
  },
});
