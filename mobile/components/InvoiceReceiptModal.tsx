import React, { useState } from 'react';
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
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import type { BackendInvoice } from '../services';
import { formatVND } from '../utils/format';
import {
  exportInvoiceExcel,
  formatInvoiceDateTime,
  getInvoicePaymentMethodLabel,
  getInvoiceStatusLabel,
} from '../utils/exportInvoiceExcel';

interface InvoiceReceiptModalProps {
  visible: boolean;
  invoice: BackendInvoice | null;
  onClose: () => void;
}

const TERRACOTTA = '#E85D2A';
const TERRACOTTA_DARK = '#C9491B';
const TERRACOTTA_TINT = '#FFF1EB';
const CREAM_BG = '#FAF7F2';
const BORDER_WARM = '#EBE0D4';
const TEXT_DARK = '#2A1E18';
const TEXT_MUTED = '#75655C';
const SUCCESS_TEXT = '#15803D';
const SUCCESS_BG = '#DCFCE7';

export function InvoiceReceiptModal({ visible, invoice, onClose }: InvoiceReceiptModalProps) {
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<{
    invoiceId: string;
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  if (!invoice) return null;

  const activeFeedback = feedback && feedback.invoiceId === invoice.id ? feedback : null;
  const primaryPayment = invoice.payments?.[0] ?? null;
  const amountPaid = primaryPayment ? primaryPayment.amountPaid : invoice.totalAmount;
  const changeAmount = primaryPayment ? primaryPayment.changeAmount : 0;
  const customerInfo = [invoice.customerName?.trim(), invoice.customerPhone?.trim()]
    .filter(Boolean)
    .join(' · ');

  const handleClose = () => {
    setFeedback(null);
    setExporting(false);
    onClose();
  };

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      const result = await exportInvoiceExcel(invoice);
      setFeedback({
        invoiceId: invoice.id,
        type: 'success',
        text:
          Platform.OS === 'web'
            ? `Đã tải xuống ${result.fileName}`
            : `Đã tạo ${result.fileName} và mở bảng chia sẻ`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể xuất file Excel hóa đơn';
      setFeedback({ invoiceId: invoice.id, type: 'error', text: msg });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header Banner */}
          <View style={styles.banner}>
            <View style={styles.bannerTopRow}>
              <View style={styles.brandRow}>
                <View style={styles.brandIconWrap}>
                  <FontAwesome5 name="utensils" size={14} color={TERRACOTTA} />
                </View>
                <View>
                  <Text style={styles.brandTitle}>ALNrestaurant</Text>
                  <Text style={styles.bannerSubtitle}>HÓA ĐƠN THANH TOÁN</Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleClose}
                style={styles.closeIconBtn}
                accessibilityLabel="Đóng hóa đơn"
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.invoiceNumberBar}>
              <View>
                <Text style={styles.invoiceNumberLabel}>Số hóa đơn</Text>
                <Text style={styles.invoiceNumberValue}>{invoice.invoiceNumber}</Text>
              </View>
              <View style={styles.statusPill}>
                <Ionicons name="checkmark-circle" size={14} color={SUCCESS_TEXT} />
                <Text style={styles.statusPillText}>{getInvoiceStatusLabel(invoice.status)}</Text>
              </View>
            </View>
          </View>

          {/* Receipt Body */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* General Information Card */}
            <View style={styles.paperCard}>
              <Text style={styles.sectionHeading}>Thông tin chung</Text>
              <View style={styles.metaList}>
                <MetaRow label="Ngày lập" value={formatInvoiceDateTime(invoice.issuedAt)} />
                <MetaRow
                  label="Giờ thanh toán"
                  value={formatInvoiceDateTime(invoice.paidAt ?? primaryPayment?.paidAt)}
                  highlight
                />
                <MetaRow label="Bàn" value={invoice.tableName} />
                <MetaRow label="Nhân viên lập" value={invoice.staffName} />
                {customerInfo ? <MetaRow label="Khách hàng" value={customerInfo} /> : null}
              </View>

              <View style={styles.dashedDivider} />

              {/* Items Table */}
              <Text style={styles.sectionHeading}>Chi tiết món ăn</Text>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeadCell, styles.colStt]}>STT</Text>
                <Text style={[styles.tableHeadCell, styles.colName]}>Món ăn</Text>
                <Text style={[styles.tableHeadCell, styles.colQty]}>SL</Text>
                <Text style={[styles.tableHeadCell, styles.colAmount]}>Thành tiền</Text>
              </View>

              {(invoice.items ?? []).map((item, idx) => {
                const subDetails: string[] = [];
                if (item.size?.trim()) subDetails.push(`Size: ${item.size.trim()}`);
                if (item.toppings?.trim()) subDetails.push(`Topping: ${item.toppings.trim()}`);
                if (item.note?.trim()) subDetails.push(`Ghi chú: ${item.note.trim()}`);

                return (
                  <View key={item.id || `${idx}`} style={styles.itemRow}>
                    <Text style={[styles.itemCell, styles.colStt, styles.itemIndex]}>
                      {idx + 1}
                    </Text>
                    <View style={styles.colName}>
                      <Text style={styles.itemName}>{item.itemName}</Text>
                      <Text style={styles.itemUnitPrice}>
                        Đơn giá: {formatVND(item.unitPrice)}
                      </Text>
                      {subDetails.length > 0 ? (
                        <Text style={styles.itemSubDetails}>{subDetails.join(' • ')}</Text>
                      ) : null}
                    </View>
                    <Text style={[styles.itemCell, styles.colQty, styles.itemQtyText]}>
                      {item.quantity}
                    </Text>
                    <Text style={[styles.itemCell, styles.colAmount, styles.itemTotalText]}>
                      {formatVND(item.lineTotal)}
                    </Text>
                  </View>
                );
              })}

              <View style={styles.dashedDivider} />

              {/* Financial Breakdown */}
              <View style={styles.summaryList}>
                <SummaryRow label="Tổng tiền hàng" value={formatVND(invoice.subtotal)} />
                <SummaryRow label="Giảm giá" value={formatVND(invoice.discountAmount)} />
                <SummaryRow label="Phí dịch vụ" value={formatVND(invoice.serviceFee)} />
                <SummaryRow label="Thuế VAT" value={formatVND(invoice.vatAmount)} />
              </View>

              <View style={styles.grandTotalBox}>
                <Text style={styles.grandTotalLabel}>TỔNG THANH TOÁN</Text>
                <Text style={styles.grandTotalValue}>{formatVND(invoice.totalAmount)}</Text>
              </View>

              {/* Payment Confirmation Box */}
              <View style={styles.paymentBox}>
                <Text style={styles.paymentBoxTitle}>Thông tin thanh toán</Text>
                <MetaRow
                  label="Phương thức"
                  value={getInvoicePaymentMethodLabel(primaryPayment?.method)}
                />
                <MetaRow label="Khách đã trả" value={formatVND(amountPaid)} />
                <MetaRow label="Tiền thừa" value={formatVND(changeAmount)} />
                {primaryPayment?.transactionRef ? (
                  <MetaRow label="Mã giao dịch" value={primaryPayment.transactionRef} />
                ) : null}
                <MetaRow
                  label="Người xác nhận"
                  value={primaryPayment?.confirmedBy || invoice.staffName}
                />
                {invoice.note ? <MetaRow label="Ghi chú" value={invoice.note} /> : null}
              </View>

              <Text style={styles.thankYouText}>Cảm ơn quý khách và hẹn gặp lại!</Text>
            </View>

            {activeFeedback ? (
              <View
                style={[
                  styles.feedbackBox,
                  activeFeedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
                ]}
              >
                <Ionicons
                  name={activeFeedback.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
                  size={17}
                  color={activeFeedback.type === 'success' ? SUCCESS_TEXT : '#B91C1C'}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    { color: activeFeedback.type === 'success' ? SUCCESS_TEXT : '#B91C1C' },
                  ]}
                >
                  {activeFeedback.text}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.exportBtn, exporting && styles.exportBtnDisabled]}
              onPress={handleExportExcel}
              disabled={exporting}
              activeOpacity={0.85}
            >
              {exporting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <FontAwesome5 name="file-excel" size={16} color="#FFFFFF" />
                  <Text style={styles.exportBtnText}>Xuất Excel (.xlsx)</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.closeBtn} onPress={handleClose} activeOpacity={0.8}>
              <Text style={styles.closeBtnText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function MetaRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <View style={styles.metaRow}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={[styles.metaValue, highlight && styles.metaValueHighlight]}>{value}</Text>
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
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
  sheet: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '92%',
    backgroundColor: CREAM_BG,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 12,
  },
  banner: {
    backgroundColor: TERRACOTTA,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 12,
  },
  bannerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#FFFDF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  bannerSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,253,249,0.88)',
    letterSpacing: 0.8,
    marginTop: 1,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  invoiceNumberBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,253,249,0.16)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  invoiceNumberLabel: {
    fontSize: 11,
    color: 'rgba(255,253,249,0.85)',
    fontWeight: '600',
  },
  invoiceNumberValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: SUCCESS_BG,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: SUCCESS_TEXT,
  },
  scrollArea: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 14,
    gap: 10,
  },
  paperCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: TERRACOTTA_DARK,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  metaList: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  metaLabel: {
    fontSize: 12.5,
    color: TEXT_MUTED,
    fontWeight: '500',
  },
  metaValue: {
    fontSize: 12.5,
    color: TEXT_DARK,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  metaValueHighlight: {
    color: TERRACOTTA_DARK,
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderBottomColor: BORDER_WARM,
    borderStyle: 'dashed',
    marginVertical: 14,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CREAM_BG,
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  tableHeadCell: {
    fontSize: 11,
    fontWeight: '800',
    color: TEXT_MUTED,
    textTransform: 'uppercase',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F6EFE7',
  },
  itemCell: {
    fontSize: 13,
    color: TEXT_DARK,
  },
  colStt: {
    width: 28,
    textAlign: 'center',
  },
  colName: {
    flex: 1,
    paddingHorizontal: 6,
  },
  colQty: {
    width: 32,
    textAlign: 'center',
  },
  colAmount: {
    width: 88,
    textAlign: 'right',
  },
  itemIndex: {
    fontWeight: '700',
    color: TEXT_MUTED,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  itemUnitPrice: {
    fontSize: 11,
    color: TEXT_MUTED,
    marginTop: 2,
  },
  itemSubDetails: {
    fontSize: 11,
    color: TERRACOTTA_DARK,
    fontStyle: 'italic',
    marginTop: 2,
  },
  itemQtyText: {
    fontWeight: '800',
    color: TEXT_DARK,
  },
  itemTotalText: {
    fontWeight: '700',
    color: TEXT_DARK,
  },
  summaryList: {
    gap: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 13,
    color: TEXT_MUTED,
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 13,
    color: TEXT_DARK,
    fontWeight: '600',
  },
  grandTotalBox: {
    marginTop: 12,
    backgroundColor: TERRACOTTA_TINT,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FBD5C6',
  },
  grandTotalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: TERRACOTTA_DARK,
    letterSpacing: 0.4,
  },
  grandTotalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: TERRACOTTA,
  },
  paymentBox: {
    marginTop: 12,
    backgroundColor: CREAM_BG,
    borderRadius: 12,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  paymentBoxTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: TEXT_DARK,
    marginBottom: 2,
  },
  thankYouText: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 12.5,
    fontStyle: 'italic',
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  feedbackSuccess: {
    backgroundColor: SUCCESS_BG,
  },
  feedbackError: {
    backgroundColor: '#FEE2E2',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: CREAM_BG,
    borderTopWidth: 1,
    borderTopColor: BORDER_WARM,
  },
  exportBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: TERRACOTTA,
    paddingVertical: 13,
    borderRadius: 14,
  },
  exportBtnDisabled: {
    opacity: 0.7,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  closeBtn: {
    flex: 0.8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  closeBtnText: {
    color: TEXT_DARK,
    fontSize: 14,
    fontWeight: '700',
  },
});
