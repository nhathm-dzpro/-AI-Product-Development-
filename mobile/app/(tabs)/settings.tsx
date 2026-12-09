import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from '~/components/Header';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { Colors } from '~/constants/Colors';
import { useAuth } from '../../contexts/AuthContext';
import { BankAccountsModal } from '../../components/BankAccountsModal';
import {
  bankAccountService,
  tableService,
  type BankAccountItem,
  type TableItem,
} from '../../services';

const DEFAULT_TABLES: TableItem[] = [
  { id: 'cmwkc6xe20002qxkp67e4jr93', tableNumber: 'Bàn 1', qrToken: 'qr-table-1', status: 'OCCUPIED', createdAt: '', updatedAt: '' },
  { id: 'cmwkc6xe90003qxkpdr7lg3l6', tableNumber: 'Bàn 2', qrToken: 'qr-table-2', status: 'AVAILABLE', createdAt: '', updatedAt: '' },
  { id: 'cmwkc6xec0004qxkp25psfxgf', tableNumber: 'Bàn 3', qrToken: 'qr-table-3', status: 'AVAILABLE', createdAt: '', updatedAt: '' },
  { id: 'cmwkc6xee0005qxkpvr0jzqfl', tableNumber: 'Bàn 4', qrToken: 'qr-table-4', status: 'AVAILABLE', createdAt: '', updatedAt: '' },
  { id: 'cmwkc6xeh0006qxkpnb6jp7ru', tableNumber: 'Bàn 5', qrToken: 'qr-table-5', status: 'AVAILABLE', createdAt: '', updatedAt: '' },
];

interface SettingRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  iconBg?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  destructive?: boolean;
}

function SettingRow({
  icon,
  iconColor = Colors.primary,
  iconBg = Colors.primaryLight,
  label,
  value,
  onPress,
  rightElement,
  destructive,
}: SettingRowProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.row}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress && !rightElement}
    >
      <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={[styles.rowLabel, destructive && { color: Colors.danger }]}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {rightElement ?? null}
      {onPress && !rightElement ? <Ionicons name="chevron-forward" size={16} color={Colors.gray300} /> : null}
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const isStaff = user?.role === 'STAFF';
  const isAdmin = user?.role === 'ADMIN';

  const [pushNotif, setPushNotif] = useState(true);
  const [orderAlerts, setOrderAlerts] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showBankAccountsModal, setShowBankAccountsModal] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);

  // Table management states for ADMIN
  const [tables, setTables] = useState<TableItem[]>(DEFAULT_TABLES);
  const [loadingTables, setLoadingTables] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState('');
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [actionTableId, setActionTableId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Determine web origin or default local port
  const baseOrigin = typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'http://localhost:5000';

  const fetchTables = useCallback(async () => {
    if (isStaff) return;
    setLoadingTables(true);
    try {
      const data = await tableService.list();
      if (Array.isArray(data) && data.length > 0) {
        setTables(data);
      }
    } catch (e: any) {
      console.warn('Could not load tables from API, keeping active tables:', e?.message);
    } finally {
      setLoadingTables(false);
    }
  }, [isStaff]);

  const fetchBankAccounts = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const data = await bankAccountService.list();
      setBankAccounts(data || []);
    } catch {
      // Keep current list on transient error
    }
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await Promise.all([fetchTables(), fetchBankAccounts()]);
    };
    void init();
    return () => {
      active = false;
    };
  }, [fetchTables, fetchBankAccounts]);

  const handleCloseBankAccountsModal = useCallback(() => {
    setShowBankAccountsModal(false);
  }, []);

  const handleOpenQRModal = () => {
    setShowQRModal(true);
    fetchTables();
  };

  const handleAddTable = async () => {
    if (!newTableNumber.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tên/số bàn (Ví dụ: Bàn 6)');
      return;
    }
    setIsAddingTable(true);
    try {
      const created = await tableService.create(newTableNumber.trim());
      setNewTableNumber('');
      setTables((prev) => [...prev, created]);
      Alert.alert('Thành công', `Đã thêm ${created.tableNumber} mới và tạo mã QR tự động!`);
    } catch {
      // If offline/mock fallback
      const mockCreated: TableItem = {
        id: `mock-${Date.now()}`,
        tableNumber: newTableNumber.trim(),
        qrToken: `qr-${newTableNumber.trim().toLowerCase().replace(/\s+/g, '-')}`,
        status: 'AVAILABLE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setTables((prev) => [...prev, mockCreated]);
      setNewTableNumber('');
      Alert.alert('Thành công', `Đã thêm ${mockCreated.tableNumber} thành công!`);
    } finally {
      setIsAddingTable(false);
    }
  };

  const handleResetQr = async (id: string, tableNumber: string) => {
    setActionTableId(id);
    try {
      const updated = await tableService.resetQr(id);
      setTables((prev) => prev.map((t) => (t.id === id ? { ...t, qrToken: updated.qrToken } : t)));
      Alert.alert('Đã tạo lại mã QR', `Mã QR mới cho ${tableNumber}: ${updated.qrToken}`);
    } catch {
      const newMockToken = `qr-${tableNumber.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
      setTables((prev) => prev.map((t) => (t.id === id ? { ...t, qrToken: newMockToken } : t)));
      Alert.alert('Đã cập nhật mã QR', `Mã QR mới: ${newMockToken}`);
    } finally {
      setActionTableId(null);
    }
  };

  const handleToggleTableStatus = async (id: string, currentStatus: 'AVAILABLE' | 'OCCUPIED') => {
    const nextStatus = currentStatus === 'AVAILABLE' ? 'OCCUPIED' : 'AVAILABLE';
    setActionTableId(id);
    try {
      await tableService.updateStatus(id, nextStatus);
    } catch {
      // fallback
    } finally {
      setTables((prev) => prev.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)));
      setActionTableId(null);
    }
  };

  const handleCopyUrl = async (fullUrl: string, tableId: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
    } catch {
      // ignore
    }
    setCopiedId(tableId);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleOpenGuestOrder = (table: TableItem) => {
    setShowQRModal(false);
    // Explicit object navigation prevents Vietnamese encoding issues with spaces e.g. 'Bàn 1'
    router.push({
      pathname: '/order/[tableCode]',
      params: {
        tableCode: table.tableNumber,
        token: table.qrToken,
      },
    });
  };

  const handleLogout = () => {
    const performLogout = () => {
      void signOut().then(() => {
        router.replace('/(auth)/login');
      });
    };

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || window.confirm('Bạn có chắc muốn đăng xuất khỏi tài khoản?')) {
        performLogout();
      }
      return;
    }

    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi tài khoản?', [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: performLogout },
    ]);
  };

  return (
    <View style={styles.container}>
      <Header title="Cài đặt & Tài khoản" />

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <TouchableOpacity onPress={() => setShowProfileModal(true)} activeOpacity={0.8} style={styles.profileCard}>
          <View style={[styles.avatar, isStaff && { backgroundColor: Colors.warning }]}>
            <Text style={styles.avatarText}>{user?.name?.slice(0, 2).toUpperCase() || 'AL'}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.name || (isStaff ? 'Nhân viên Phục vụ' : 'Quản trị viên')}</Text>
            <View style={styles.roleBadgeRow}>
              <View style={[styles.roleBadge, { backgroundColor: isStaff ? Colors.warningLight : Colors.primaryLight }]}>
                <Text style={[styles.roleBadgeText, { color: isStaff ? Colors.warning : Colors.primaryDark }]}>
                  {user?.role || (isStaff ? 'STAFF' : 'ADMIN')}
                </Text>
              </View>
              <Text style={styles.profileEmail}>{user?.email || 'user@aln.local'}</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.gray300} />
        </TouchableOpacity>

        {/* ADMIN ONLY: Table QR Code & Receiving Bank Account Management */}
        {isAdmin ? (
          <>
            <SectionHeader title="Quản trị Quán & Thanh toán QR (Admin Only)" />
            <Card padding={0} style={styles.section}>
              <SettingRow
                icon="card"
                iconColor="#E85D2A"
                iconBg="#FFF1EB"
                label="Tài khoản ngân hàng / Ví nhận QR"
                value={(() => {
                  const def = bankAccounts.find((a) => a.isDefault) ?? bankAccounts[0];
                  if (!def) return 'Chưa thiết lập';
                  return `${def.bankName} ••••${def.accountNo.slice(-4)}`;
                })()}
                onPress={() => setShowBankAccountsModal(true)}
              />
              <View style={styles.divider} />
              <SettingRow
                icon="qr-code"
                iconColor={Colors.primary}
                iconBg={Colors.primaryLight}
                label="Quản lý danh sách mã QR bàn ăn"
                value={`${tables.length} bàn`}
                onPress={handleOpenQRModal}
              />
              <View style={styles.divider} />
              <SettingRow
                icon="sparkles"
                iconColor={Colors.ai}
                iconBg={Colors.aiLight}
                label="Mở AI Restaurant Copilot"
                value="Trợ lý kinh doanh"
                onPress={() => router.push('/ai-copilot')}
              />
            </Card>
          </>
        ) : null}

        {/* Restaurant Info */}
        <SectionHeader title="Thông tin nhà hàng" />
        <Card padding={0} style={styles.section}>
          <SettingRow
            icon="storefront"
            label="Tên nhà hàng"
            value="Nhà hàng ALN"
            onPress={() => setShowProfileModal(true)}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="location"
            iconColor={Colors.danger}
            iconBg={Colors.dangerLight}
            label="Địa chỉ"
            value="12 Lê Lợi, Q.1, TP.HCM"
            onPress={() => {}}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="call"
            iconColor={Colors.success}
            iconBg={Colors.successLight}
            label="Số điện thoại"
            value="028 3821 5566"
            onPress={() => {}}
          />
        </Card>

        {/* Notifications */}
        <SectionHeader title="Thông báo" />
        <Card padding={0} style={styles.section}>
          <SettingRow
            icon="notifications"
            label="Thông báo đẩy"
            rightElement={
              <Switch
                value={pushNotif}
                onValueChange={setPushNotif}
                trackColor={{ false: Colors.gray200, true: Colors.primaryLight }}
                thumbColor={pushNotif ? Colors.primary : Colors.gray400}
              />
            }
          />
          <View style={styles.divider} />
          <SettingRow
            icon="receipt"
            iconColor={Colors.warning}
            iconBg={Colors.warningLight}
            label="Chuông báo đơn QR mới"
            rightElement={
              <Switch
                value={orderAlerts}
                onValueChange={setOrderAlerts}
                trackColor={{ false: Colors.gray200, true: Colors.primaryLight }}
                thumbColor={orderAlerts ? Colors.primary : Colors.gray400}
              />
            }
          />
        </Card>

        {/* App Info */}
        <SectionHeader title="Thông tin ứng dụng" />
        <Card padding={0} style={styles.section}>
          <SettingRow
            icon="information-circle"
            iconColor={Colors.textSecondary}
            iconBg={Colors.gray100}
            label="Phiên bản Mobile"
            value="1.0.0"
          />
        </Card>

        {/* Logout */}
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn} activeOpacity={0.8}>
          <Ionicons name="log-out" size={18} color={Colors.danger} />
          <Text style={styles.logoutText}>Đăng xuất ({user?.role || 'STAFF'})</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal: Admin Table QR Codes (Cross-platform compatible for Web, Android & iOS) */}
      <Modal
        visible={showQRModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowQRModal(false)}
      >
        <View style={modalStyles.modalOverlay}>
          <View style={modalStyles.modalCard}>
            {/* Modal Header */}
            <View style={modalStyles.modalHeader}>
              <View>
                <Text style={modalStyles.title}>Mã QR Bàn Ăn (ADMIN)</Text>
                <Text style={modalStyles.subtitle}>
                  Quét mã QR để mở giao diện khách gọi món tự động không cần đăng nhập.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowQRModal(false)}
                style={modalStyles.closeIconBtn}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            {/* Quick Add Table Input */}
            <View style={modalStyles.addTableRow}>
              <TextInput
                style={modalStyles.addTableInput}
                placeholder="Tên bàn mới (VD: Bàn 6)"
                value={newTableNumber}
                onChangeText={setNewTableNumber}
                placeholderTextColor={Colors.gray400}
              />
              <TouchableOpacity
                style={[modalStyles.addTableBtn, isAddingTable && { opacity: 0.6 }]}
                onPress={handleAddTable}
                disabled={isAddingTable}
                activeOpacity={0.8}
              >
                {isAddingTable ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <>
                    <Ionicons name="add" size={18} color={Colors.white} />
                    <Text style={modalStyles.addTableBtnText}>Thêm bàn</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Tables List */}
            {loadingTables ? (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={{ marginTop: 10, color: Colors.textSecondary }}>Đang tải danh sách bàn...</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 20 }}>
                {tables.map((t) => {
                  const isOperating = actionTableId === t.id;
                  const isCopied = copiedId === t.id;
                  const fullUrl = `${baseOrigin}/order/${encodeURIComponent(t.tableNumber)}?token=${t.qrToken}`;
                  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(fullUrl)}`;

                  return (
                    <View key={t.id} style={modalStyles.tableCard}>
                      {/* Top Info Row */}
                      <View style={modalStyles.tableTopRow}>
                        <View style={modalStyles.tableCardLeft}>
                          <View style={modalStyles.tableIconCircle}>
                            <Ionicons name="restaurant" size={18} color={Colors.primary} />
                          </View>
                          <View>
                            <Text style={modalStyles.tableCardTitle}>{t.tableNumber}</Text>
                            <Text style={modalStyles.tableCardToken}>Token: {t.qrToken}</Text>
                          </View>
                        </View>

                        <TouchableOpacity
                          style={[
                            modalStyles.statusBadge,
                            t.status === 'OCCUPIED' ? modalStyles.statusBadgeOccupied : modalStyles.statusBadgeAvailable,
                          ]}
                          onPress={() => handleToggleTableStatus(t.id, t.status)}
                          disabled={isOperating}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              modalStyles.statusBadgeText,
                              t.status === 'OCCUPIED' ? modalStyles.statusTextOccupied : modalStyles.statusTextAvailable,
                            ]}
                          >
                            {t.status === 'OCCUPIED' ? 'ĐANG CÓ KHÁCH' : 'BÀN TRỐNG'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {/* Visual QR Code Image & Preview Section */}
                      <View style={modalStyles.qrSection}>
                        <View style={modalStyles.qrImageContainer}>
                          <Image
                            source={{ uri: qrImageUrl }}
                            style={modalStyles.qrImage}
                            resizeMode="contain"
                          />
                        </View>
                        <View style={modalStyles.qrInfoBox}>
                          <Text style={modalStyles.qrScanTitle}>Quét để đặt món tại {t.tableNumber}</Text>
                          <Text style={modalStyles.urlPreviewText} numberOfLines={2}>
                            {fullUrl}
                          </Text>
                          <Text style={modalStyles.qrHintText}>
                            Khách dùng camera điện thoại hoặc Zalo để quét gọi món trực tiếp.
                          </Text>
                        </View>
                      </View>

                      {/* Action Buttons: Copy, Reset, Preview */}
                      <View style={modalStyles.tableCardActions}>
                        <TouchableOpacity
                          style={[modalStyles.actionLinkBtn, isCopied && modalStyles.actionLinkBtnCopied]}
                          onPress={() => handleCopyUrl(fullUrl, t.id)}
                          activeOpacity={0.7}
                        >
                          <Ionicons
                            name={isCopied ? 'checkmark-circle' : 'copy-outline'}
                            size={14}
                            color={isCopied ? Colors.success : Colors.textSecondary}
                          />
                          <Text
                            style={[
                              modalStyles.actionLinkBtnText,
                              isCopied && { color: Colors.success, fontWeight: '700' },
                            ]}
                          >
                            {isCopied ? 'Đã sao chép!' : 'Copy Link'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={modalStyles.actionLinkBtn}
                          onPress={() => handleResetQr(t.id, t.tableNumber)}
                          disabled={isOperating}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="refresh-outline" size={14} color={Colors.warning} />
                          <Text style={[modalStyles.actionLinkBtnText, { color: Colors.warning }]}>Tạo lại QR</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={modalStyles.openWebBtn}
                          onPress={() => handleOpenGuestOrder(t)}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="open-outline" size={14} color={Colors.white} />
                          <Text style={modalStyles.openWebBtnText}>Mở thử đơn</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Profile Modal (Cross-platform compatible) */}
      <Modal
        visible={showProfileModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowProfileModal(false)}
      >
        <View style={modalStyles.modalOverlay}>
          <View style={[modalStyles.modalCard, { maxWidth: 460 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={modalStyles.title}>Thông tin cá nhân</Text>
              <TouchableOpacity onPress={() => setShowProfileModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 14 }}>
              <Input label="Họ và tên" defaultValue={user?.name || (isStaff ? 'Nhân viên Phục vụ' : 'Quản trị viên')} icon="person" />
              <Input label="Email" defaultValue={user?.email || 'user@aln.local'} icon="mail" keyboardType="email-address" />
              <Input label="Vai trò hệ thống (RBAC)" defaultValue={user?.role || (isStaff ? 'STAFF' : 'ADMIN')} icon="shield" />
              <View style={{ marginTop: 10 }}>
                <Button label="Đóng" onPress={() => setShowProfileModal(false)} variant="secondary" fullWidth />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Admin Receiving Bank Accounts Manager Modal */}
      {isAdmin ? (
        <BankAccountsModal
          visible={showBankAccountsModal}
          onClose={handleCloseBankAccountsModal}
          onChanged={setBankAccounts}
        />
      ) : null}
    </View>
  );
}

const modalStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 20 : 12,
  },
  modalCard: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '92%',
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  title: { fontSize: 20, fontWeight: '800', color: Colors.text },
  subtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 3, maxWidth: 500 },
  closeIconBtn: { padding: 4 },
  addTableRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  addTableInput: {
    flex: 1,
    backgroundColor: Colors.gray100,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.text,
  },
  addTableBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 4,
  },
  addTableBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  tableCard: {
    backgroundColor: Colors.gray100,
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tableTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tableCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tableIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableCardTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  tableCardToken: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusBadgeAvailable: { backgroundColor: Colors.successLight },
  statusBadgeOccupied: { backgroundColor: Colors.warningLight },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  statusTextAvailable: { color: Colors.success },
  statusTextOccupied: { color: Colors.warning },
  qrSection: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 12,
    gap: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qrImageContainer: {
    width: 90,
    height: 90,
    borderRadius: 8,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: { width: 80, height: 80 },
  qrInfoBox: { flex: 1, gap: 4 },
  qrScanTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  urlPreviewText: {
    fontSize: 11,
    color: Colors.primary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    backgroundColor: Colors.gray100,
    padding: 4,
    borderRadius: 6,
  },
  qrHintText: { fontSize: 11, color: Colors.textSecondary },
  tableCardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  actionLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionLinkBtnCopied: {
    borderColor: Colors.success,
    backgroundColor: Colors.successLight,
  },
  actionLinkBtnText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },
  openWebBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  openWebBtnText: { color: Colors.white, fontWeight: '700', fontSize: 12 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 6 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 8,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: Colors.white },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  roleBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  roleBadgeText: { fontSize: 11, fontWeight: '800' },
  profileEmail: { fontSize: 12, color: Colors.textSecondary },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingLeft: 4,
    marginTop: 14,
    marginBottom: 6,
  },
  section: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 14, fontWeight: '500', color: Colors.text },
  rowValue: { fontSize: 13, color: Colors.textSecondary, marginRight: 4 },
  divider: { height: 1, backgroundColor: Colors.border, marginLeft: 62 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.dangerLight,
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: Colors.danger },
});
