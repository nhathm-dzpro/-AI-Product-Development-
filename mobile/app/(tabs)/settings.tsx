import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Switch, Alert, Modal,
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

function SettingRow({ icon, iconColor = Colors.primary, iconBg = Colors.primaryLight, label, value, onPress, rightElement, destructive }: SettingRowProps) {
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

const QR_TABLES = [
  { tableNumber: 'Bàn 1', qrToken: 'qr-table-1' },
  { tableNumber: 'Bàn 2', qrToken: 'qr-table-2' },
  { tableNumber: 'Bàn 3', qrToken: 'qr-table-3' },
  { tableNumber: 'Bàn 4', qrToken: 'qr-table-4' },
  { tableNumber: 'Bàn 5', qrToken: 'qr-table-5' },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const isStaff = user?.role === 'STAFF';

  const [pushNotif, setPushNotif] = useState(true);
  const [orderAlerts, setOrderAlerts] = useState(true);
  const [stockAlerts, setStockAlerts] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);

  const handleLogout = () => {
    Alert.alert(
      'Đăng xuất',
      'Bạn có chắc muốn đăng xuất khỏi tài khoản?',
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: () => {
            signOut();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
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

        {/* ADMIN ONLY: Table QR Code Management */}
        {!isStaff ? (
          <>
            <SectionHeader title="Quản lý mã QR bàn (Admin Only)" />
            <Card padding={0} style={styles.section}>
              <SettingRow
                icon="qr-code"
                iconColor={Colors.primary}
                iconBg={Colors.primaryLight}
                label="Danh sách mã QR bàn tự gọi món"
                value="5 bàn"
                onPress={() => setShowQRModal(true)}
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

      {/* Modal: Admin Table QR Codes */}
      <Modal visible={showQRModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowQRModal(false)}>
        <View style={modalStyles.container}>
          <View style={modalStyles.handle} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <Text style={modalStyles.title}>Mã QR Bàn Ăn (ADMIN)</Text>
            <TouchableOpacity onPress={() => setShowQRModal(false)}>
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>

          <Text style={{ fontSize: 13, color: Colors.textSecondary, marginBottom: 14 }}>
            Khách dùng điện thoại quét mã QR để mở giao diện tự gọi món mà không cần đăng nhập.
          </Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            {QR_TABLES.map((t) => (
              <View key={t.tableNumber} style={modalStyles.tableCard}>
                <View style={modalStyles.tableCardLeft}>
                  <Ionicons name="qr-code" size={28} color={Colors.primary} />
                  <View>
                    <Text style={modalStyles.tableCardTitle}>{t.tableNumber}</Text>
                    <Text style={modalStyles.tableCardToken}>Token: {t.qrToken}</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={modalStyles.openWebBtn}
                  onPress={() => {
                    setShowQRModal(false);
                    router.push(`/order/${encodeURIComponent(t.tableNumber)}?token=${t.qrToken}` as any);
                  }}
                >
                  <Text style={modalStyles.openWebBtnText}>Mở thử đơn</Text>
                  <Ionicons name="open-outline" size={14} color={Colors.primary} />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>

      {/* Profile Modal */}
      <Modal visible={showProfileModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowProfileModal(false)}>
        <ProfileModal user={user} isStaff={isStaff} onClose={() => setShowProfileModal(false)} />
      </Modal>
    </View>
  );
}

function ProfileModal({ user, isStaff, onClose }: { user: any; isStaff: boolean; onClose: () => void }) {
  return (
    <View style={modalStyles.container}>
      <View style={modalStyles.handle} />
      <Text style={modalStyles.title}>Thông tin cá nhân</Text>
      <ScrollView contentContainerStyle={modalStyles.body}>
        <Input label="Họ và tên" defaultValue={user?.name || (isStaff ? 'Nhân viên Phục vụ' : 'Quản trị viên')} icon="person" />
        <Input label="Email" defaultValue={user?.email || 'user@aln.local'} icon="mail" keyboardType="email-address" />
        <Input label="Vai trò hệ thống (RBAC)" defaultValue={user?.role || (isStaff ? 'STAFF' : 'ADMIN')} icon="shield" />
        <View style={modalStyles.actions}>
          <Button label="Đóng" onPress={onClose} variant="secondary" fullWidth />
        </View>
      </ScrollView>
    </View>
  );
}

const modalStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white, paddingHorizontal: 20, paddingTop: 12 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '800', color: Colors.text },
  body: { gap: 16 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  tableCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    backgroundColor: Colors.gray100,
    marginBottom: 10,
  },
  tableCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tableCardTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  tableCardToken: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  openWebBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  openWebBtnText: { color: Colors.primaryDark, fontWeight: '700', fontSize: 12 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, gap: 6 },
  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: Colors.white, borderRadius: 16, padding: 16,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 3, marginBottom: 8,
  },
  avatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: Colors.white },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  roleBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  roleBadgeText: { fontSize: 11, fontWeight: '800' },
  profileEmail: { fontSize: 12, color: Colors.textSecondary },
  sectionHeader: {
    fontSize: 12, fontWeight: '700', color: Colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.8, paddingLeft: 4,
    marginTop: 14, marginBottom: 6,
  },
  section: {
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1, shadowRadius: 8, elevation: 3,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 13,
  },
  rowIcon: {
    width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 14, fontWeight: '500', color: Colors.text },
  rowValue: { fontSize: 13, color: Colors.textSecondary, marginRight: 4 },
  divider: { height: 1, backgroundColor: Colors.border, marginLeft: 62 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: Colors.dangerLight, borderRadius: 14,
    padding: 16, marginTop: 12,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: Colors.danger },
});
