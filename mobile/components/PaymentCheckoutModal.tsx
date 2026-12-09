import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  bankAccountService,
  orderService,
  paymentService,
  type BackendInvoice,
  type BackendOrder,
  type BankAccountItem,
  type VietQRPaymentInfo,
} from '../services';
import { formatVND } from '../utils/format';
import { VietQRCard } from './VietQRCard';

const TERRACOTTA = '#E85D2A';
const TERRACOTTA_DARK = '#C9491B';
const CREAM_BG = '#FAF7F2';
const BORDER_WARM = '#EBE0D4';
const TEXT_DARK = '#2A1E18';
const TEXT_MUTED = '#75655C';

interface PaymentCheckoutModalProps {
  visible: boolean;
  order: BackendOrder | null;
  onClose: () => void;
  onPaid: (invoice: BackendInvoice) => void;
}

export function PaymentCheckoutModal({
  visible,
  order,
  onClose,
  onPaid,
}: PaymentCheckoutModalProps) {
  const defaultMethod: 'CASH' | 'QR_TRANSFER' =
    order?.paymentStatus === 'AWAITING_CONFIRMATION' || order?.paymentMethod === 'TRANSFER'
      ? 'QR_TRANSFER'
      : 'CASH';

  const [selectedMethod, setSelectedMethod] = useState<'CASH' | 'QR_TRANSFER'>(defaultMethod);
  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>([]);
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string | null>(null);
  const [vietQrData, setVietQrData] = useState<VietQRPaymentInfo | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [awaitingStaffDoubleCheck, setAwaitingStaffDoubleCheck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fetchVietQR = useCallback(async (orderId: string, bankAccountId?: string) => {
    setQrLoading(true);
    setQrError(null);
    try {
      const info = await paymentService.getVietQR(orderId, undefined, bankAccountId);
      setVietQrData(info);
      if (info.bankAccountId) {
        setSelectedBankAccountId(info.bankAccountId);
      }
    } catch (err: unknown) {
      setQrError(err instanceof Error ? err.message : 'Không thể tải mã VietQR');
    } finally {
      setQrLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible || !order) return;
    const preferred: 'CASH' | 'QR_TRANSFER' =
      order.paymentStatus === 'AWAITING_CONFIRMATION' || order.paymentMethod === 'TRANSFER'
        ? 'QR_TRANSFER'
        : 'CASH';

    let active = true;
    const init = async () => {
      if (!active) return;
      setSelectedMethod(preferred);
      setAwaitingStaffDoubleCheck(false);
      setSubmitError(null);
      setVietQrData(null);
      setQrError(null);

      const accounts = await bankAccountService.list().catch(() => []);
      if (!active) return;
      setBankAccounts(accounts);
      const defaultAcc = accounts.find((a) => a.isDefault) ?? accounts[0] ?? null;
      setSelectedBankAccountId(defaultAcc?.id ?? null);

      if (preferred === 'QR_TRANSFER') {
        await fetchVietQR(order.id, defaultAcc?.id);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [visible, order, fetchVietQR]);

  if (!order) return null;

  const totalAmount = Number(order.finalAmount || order.totalAmount);
  const orderCode = order.id.slice(-6).toUpperCase();
  const tableName = order.table?.tableNumber || 'Bàn QR';
  const isGuestAwaiting = order.paymentStatus === 'AWAITING_CONFIRMATION';

  const handleSelectMethod = (method: 'CASH' | 'QR_TRANSFER') => {
    setSelectedMethod(method);
    setAwaitingStaffDoubleCheck(false);
    setSubmitError(null);
    if (method === 'QR_TRANSFER' && !vietQrData && !qrLoading) {
      void fetchVietQR(order.id, selectedBankAccountId ?? undefined);
    }
  };

  const handleSwitchBankAccount = (account: BankAccountItem) => {
    setSelectedBankAccountId(account.id);
    setAwaitingStaffDoubleCheck(false);
    void fetchVietQR(order.id, account.id);
  };

  const handleConfirmPayment = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const invoice = await orderService.pay(order.id, {
        paymentMethod: selectedMethod,
        amountPaid: totalAmount,
      });
      setAwaitingStaffDoubleCheck(false);
      onPaid(invoice);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Không thể duyệt thanh toán đơn hàng');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Thanh toán Đơn #{orderCode}</Text>
              <Text style={styles.subtitle}>
                {tableName} • Tổng cộng {formatVND(totalAmount)}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.75}>
              <Ionicons name="close" size={20} color={TEXT_DARK} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
          >
            {/* Prominent Alert Banner if Guest Clicked "Tôi đã chuyển khoản" */}
            {isGuestAwaiting ? (
              <View style={styles.guestAlertBox}>
                <Ionicons name="notifications" size={20} color="#B45309" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.guestAlertTitle}>Khách báo đã chuyển khoản — Chờ duyệt</Text>
                  <Text style={styles.guestAlertDesc}>
                    Vui lòng kiểm tra biến động số dư tài khoản ngân hàng đã nhận đủ{' '}
                    <Text style={{ fontWeight: '800' }}>{formatVND(totalAmount)}</Text> (nội dung{' '}
                    <Text style={{ fontWeight: '800' }}>ALN {orderCode}</Text>) trước khi bấm duyệt.
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Method Selector */}
            <View style={{ gap: 8 }}>
              <Text style={styles.sectionLabel}>Chọn phương thức thanh toán</Text>
              <View style={styles.methodRow}>
                <TouchableOpacity
                  style={[
                    styles.methodBtn,
                    selectedMethod === 'CASH' && styles.methodBtnActive,
                  ]}
                  onPress={() => handleSelectMethod('CASH')}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="cash-outline"
                    size={18}
                    color={selectedMethod === 'CASH' ? TERRACOTTA : TEXT_MUTED}
                  />
                  <Text
                    style={[
                      styles.methodBtnText,
                      selectedMethod === 'CASH' && styles.methodBtnTextActive,
                    ]}
                  >
                    Tiền mặt
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.methodBtn,
                    selectedMethod === 'QR_TRANSFER' && styles.methodBtnActive,
                  ]}
                  onPress={() => handleSelectMethod('QR_TRANSFER')}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="qr-code-outline"
                    size={18}
                    color={selectedMethod === 'QR_TRANSFER' ? TERRACOTTA : TEXT_MUTED}
                  />
                  <Text
                    style={[
                      styles.methodBtnText,
                      selectedMethod === 'QR_TRANSFER' && styles.methodBtnTextActive,
                    ]}
                  >
                    Chuyển khoản QR / MoMo
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* VietQR Code Display + Cashier Quick Bank Switcher */}
            {selectedMethod === 'QR_TRANSFER' ? (
              <View style={{ gap: 10 }}>
                {bankAccounts.length >= 2 ? (
                  <View style={{ gap: 6 }}>
                    <Text style={styles.sectionLabel}>Chọn tài khoản nhận tiền tại quầy</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.bankChipRow}>
                        {bankAccounts.map((acc) => {
                          const active = (selectedBankAccountId ?? vietQrData?.bankAccountId) === acc.id;
                          const last4 = acc.accountNo.slice(-4);
                          return (
                            <TouchableOpacity
                              key={acc.id}
                              style={[styles.bankChip, active && styles.bankChipActive]}
                              onPress={() => handleSwitchBankAccount(acc)}
                              activeOpacity={0.8}
                            >
                              {acc.isDefault ? (
                                <Ionicons
                                  name="star"
                                  size={12}
                                  color={active ? '#FFFFFF' : TERRACOTTA}
                                />
                              ) : null}
                              <Text
                                style={[
                                  styles.bankChipText,
                                  active && styles.bankChipTextActive,
                                ]}
                              >
                                {acc.bankName} · ••••{last4}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </ScrollView>
                  </View>
                ) : null}

                <VietQRCard
                  data={vietQrData}
                  loading={qrLoading}
                  error={qrError}
                  onRetry={() => void fetchVietQR(order.id, selectedBankAccountId ?? undefined)}
                  compact
                />
              </View>
            ) : (
              <View style={styles.cashBox}>
                <Ionicons name="cash" size={26} color={TERRACOTTA} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cashBoxTitle}>Thu tiền mặt trực tiếp</Text>
                  <Text style={styles.cashBoxAmount}>Số tiền cần thu: {formatVND(totalAmount)}</Text>
                </View>
              </View>
            )}

            {submitError ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color="#B91C1C" />
                <Text style={styles.errorText}>{submitError}</Text>
              </View>
            ) : null}

            {/* Mandatory Manual Verification Step (Cross-platform Web + Expo Go) */}
            {awaitingStaffDoubleCheck ? (
              <View style={styles.confirmDialogBox}>
                <View style={styles.confirmDialogHeader}>
                  <Ionicons name="shield-checkmark" size={20} color={TERRACOTTA} />
                  <Text style={styles.confirmDialogTitle}>Xác nhận kiểm tra tiền về</Text>
                </View>
                <Text style={styles.confirmDialogBody}>
                  {selectedMethod === 'QR_TRANSFER'
                    ? `Bạn đã kiểm tra tài khoản ngân hàng nhận đủ ${formatVND(totalAmount)} chưa?`
                    : `Bạn đã thu đủ ${formatVND(totalAmount)} tiền mặt từ khách hàng chưa?`}
                </Text>
                <View style={styles.confirmDialogActions}>
                  <TouchableOpacity
                    style={styles.backConfirmBtn}
                    onPress={() => setAwaitingStaffDoubleCheck(false)}
                    disabled={submitting}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.backConfirmBtnText}>Chưa, quay lại</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.finalApproveBtn, submitting && { opacity: 0.7 }]}
                    onPress={() => void handleConfirmPayment()}
                    disabled={submitting}
                    activeOpacity={0.85}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.finalApproveBtnText}>Đã nhận đủ — Duyệt đơn</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.footerActions}>
                <TouchableOpacity
                  style={styles.primaryApproveBtn}
                  onPress={() => setAwaitingStaffDoubleCheck(true)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryApproveBtnText}>
                    Xác nhận đã nhận tiền & Duyệt đơn
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
                  <Text style={styles.cancelBtnText}>Đóng</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 18, 12, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 20 : 12,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '92%',
    backgroundColor: CREAM_BG,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_WARM,
  },
  title: { fontSize: 18, fontWeight: '800', color: TEXT_DARK },
  subtitle: { fontSize: 12.5, color: TEXT_MUTED, marginTop: 2, fontWeight: '600' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  body: { gap: 14, paddingBottom: 6 },
  guestAlertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
  },
  guestAlertTitle: { fontSize: 13.5, fontWeight: '800', color: '#92400E' },
  guestAlertDesc: { fontSize: 12.5, color: '#92400E', marginTop: 2, lineHeight: 18 },
  sectionLabel: { fontSize: 12.5, fontWeight: '800', color: TEXT_DARK },
  methodRow: { flexDirection: 'row', gap: 8 },
  methodBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: BORDER_WARM,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  methodBtnActive: {
    borderColor: TERRACOTTA,
    backgroundColor: '#FFF1EB',
  },
  methodBtnText: { fontSize: 12.5, fontWeight: '700', color: TEXT_MUTED },
  methodBtnTextActive: { color: TERRACOTTA_DARK },
  bankChipRow: { flexDirection: 'row', gap: 8, paddingRight: 8 },
  bankChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: BORDER_WARM,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  bankChipActive: {
    backgroundColor: TERRACOTTA,
    borderColor: TERRACOTTA,
  },
  bankChipText: { fontSize: 12, fontWeight: '700', color: TEXT_DARK },
  bankChipTextActive: { color: '#FFFFFF' },
  cashBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  cashBoxTitle: { fontSize: 14, fontWeight: '800', color: TEXT_DARK },
  cashBoxAmount: { fontSize: 13, fontWeight: '700', color: TERRACOTTA, marginTop: 2 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 10,
  },
  errorText: { flex: 1, fontSize: 12.5, color: '#B91C1C', fontWeight: '700' },
  confirmDialogBox: {
    backgroundColor: '#FFF1EB',
    borderWidth: 1.5,
    borderColor: TERRACOTTA,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  confirmDialogHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  confirmDialogTitle: { fontSize: 14.5, fontWeight: '800', color: TERRACOTTA_DARK },
  confirmDialogBody: { fontSize: 13.5, color: TEXT_DARK, lineHeight: 20, fontWeight: '600' },
  confirmDialogActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  backConfirmBtn: {
    flex: 0.85,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  backConfirmBtnText: { fontSize: 13, fontWeight: '700', color: TEXT_DARK },
  finalApproveBtn: {
    flex: 1.25,
    backgroundColor: TERRACOTTA,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalApproveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  footerActions: { gap: 8 },
  primaryApproveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: TERRACOTTA,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  primaryApproveBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  cancelBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  cancelBtnText: { color: TEXT_DARK, fontSize: 14, fontWeight: '700' },
});
