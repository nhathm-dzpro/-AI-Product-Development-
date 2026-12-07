import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type {
  BackendInvoice,
  BackendInvoiceItem,
  InvoicePaymentMethod,
  InvoiceStatus,
} from '../services';

export function formatInvoiceDateTime(dateInput?: string | Date | number | null): string {
  if (!dateInput) return '—';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';

  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mo}/${yyyy} · ${hh}:${mm}`;
}

export function getInvoiceStatusLabel(status: InvoiceStatus): string {
  switch (status) {
    case 'PAID':
      return 'Đã thanh toán';
    case 'UNPAID':
      return 'Chưa thanh toán';
    case 'PARTIALLY_PAID':
      return 'Thanh toán một phần';
    case 'CANCELLED':
      return 'Đã hủy';
    case 'REFUNDED':
      return 'Đã hoàn tiền';
    case 'DRAFT':
    default:
      return 'Bản nháp';
  }
}

export function getInvoicePaymentMethodLabel(method?: InvoicePaymentMethod | string | null): string {
  switch (method) {
    case 'CASH':
      return 'Tiền mặt';
    case 'BANK_TRANSFER':
    case 'TRANSFER':
      return 'Chuyển khoản ngân hàng';
    case 'CARD':
      return 'Thẻ ngân hàng';
    case 'EWALLET':
    case 'OTHER':
      return 'Ví điện tử';
    default:
      return 'Tiền mặt';
  }
}

export function formatInvoiceItemDisplayName(item: BackendInvoiceItem): string {
  const details: string[] = [];
  if (item.size && item.size.trim()) details.push(`Size: ${item.size.trim()}`);
  if (item.toppings && item.toppings.trim()) details.push(`Topping: ${item.toppings.trim()}`);
  if (item.note && item.note.trim()) details.push(`Ghi chú: ${item.note.trim()}`);
  if (details.length === 0) return item.itemName;
  return `${item.itemName} (${details.join(' / ')})`;
}

function toNumber(val: number | string | null | undefined): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function sanitizeFileName(invoiceNumber: string): string {
  const cleaned = invoiceNumber.trim().replace(/[^A-Za-z0-9._-]/g, '_');
  return `${cleaned || 'HOADON'}.xlsx`;
}

function buildInvoiceWorkbook(invoice: BackendInvoice): XLSX.WorkBook {
  const primaryPayment = invoice.payments?.[0] ?? null;
  const rows: (string | number)[][] = [];
  const merges: XLSX.Range[] = [];
  const currencyCells: { r: number; c: number }[] = [];

  const pushFullWidthRow = (text: string) => {
    const r = rows.length;
    rows.push([text, '', '', '', '']);
    merges.push({ s: { r, c: 0 }, e: { r, c: 4 } });
  };

  const pushMetaRow = (label: string, value: string) => {
    const r = rows.length;
    rows.push([label, '', value, '', '']);
    merges.push({ s: { r, c: 0 }, e: { r, c: 1 } });
    merges.push({ s: { r, c: 2 }, e: { r, c: 4 } });
  };

  const pushSummaryMoneyRow = (label: string, amount: number) => {
    const r = rows.length;
    rows.push([label, '', '', '', amount]);
    merges.push({ s: { r, c: 0 }, e: { r, c: 3 } });
    currencyCells.push({ r, c: 4 });
  };

  const pushSummaryTextRow = (label: string, value: string) => {
    const r = rows.length;
    rows.push([label, '', '', '', value]);
    merges.push({ s: { r, c: 0 }, e: { r, c: 3 } });
  };

  // 1. Header & General Info (NEVER show UUID; display invoiceNumber CN01-INV-...)
  pushFullWidthRow('ALNrestaurant');
  pushFullWidthRow('HÓA ĐƠN THANH TOÁN');
  rows.push(['', '', '', '', '']);

  pushMetaRow('Trạng thái:', getInvoiceStatusLabel(invoice.status));
  pushMetaRow('Số hóa đơn:', invoice.invoiceNumber);
  pushMetaRow('Ngày lập:', formatInvoiceDateTime(invoice.issuedAt));
  pushMetaRow('Giờ thanh toán:', formatInvoiceDateTime(invoice.paidAt ?? primaryPayment?.paidAt));
  pushMetaRow('Bàn:', invoice.tableName);
  pushMetaRow('Nhân viên lập:', invoice.staffName);

  const customerParts: string[] = [];
  if (invoice.customerName && invoice.customerName.trim()) {
    customerParts.push(invoice.customerName.trim());
  }
  if (invoice.customerPhone && invoice.customerPhone.trim()) {
    customerParts.push(invoice.customerPhone.trim());
  }
  if (customerParts.length > 0) {
    pushMetaRow('Khách hàng:', customerParts.join(' · '));
  }

  rows.push(['', '', '', '', '']);

  // 2. Items Table
  rows.push(['STT', 'Tên món (Size / Topping / Ghi chú)', 'SL', 'Đơn giá', 'Thành tiền']);

  (invoice.items ?? []).forEach((item, index) => {
    const r = rows.length;
    const unitPrice = toNumber(item.unitPrice);
    const lineTotal = toNumber(item.lineTotal);
    rows.push([index + 1, formatInvoiceItemDisplayName(item), item.quantity, unitPrice, lineTotal]);
    currencyCells.push({ r, c: 3 }, { r, c: 4 });
  });

  rows.push(['', '', '', '', '']);

  // 3. Payment Summary
  pushSummaryMoneyRow('Tổng tiền hàng', toNumber(invoice.subtotal));
  pushSummaryMoneyRow('Giảm giá', toNumber(invoice.discountAmount));
  pushSummaryMoneyRow('Phí dịch vụ', toNumber(invoice.serviceFee));
  pushSummaryMoneyRow('Thuế VAT', toNumber(invoice.vatAmount));
  pushSummaryMoneyRow('TỔNG THANH TOÁN', toNumber(invoice.totalAmount));

  rows.push(['', '', '', '', '']);

  const amountPaid = primaryPayment ? toNumber(primaryPayment.amountPaid) : toNumber(invoice.totalAmount);
  const changeAmount = primaryPayment ? toNumber(primaryPayment.changeAmount) : 0;

  pushSummaryTextRow('Phương thức', getInvoicePaymentMethodLabel(primaryPayment?.method));
  pushSummaryMoneyRow('Khách đã trả', amountPaid);
  pushSummaryMoneyRow('Tiền thừa', changeAmount);

  if (primaryPayment?.transactionRef && primaryPayment.transactionRef.trim()) {
    pushSummaryTextRow('Mã giao dịch', primaryPayment.transactionRef.trim());
  }

  pushSummaryTextRow('Người xác nhận', primaryPayment?.confirmedBy || invoice.staffName);

  if (invoice.note && invoice.note.trim()) {
    pushSummaryTextRow('Ghi chú hóa đơn', invoice.note.trim());
  }

  rows.push(['', '', '', '', '']);
  pushFullWidthRow('Cảm ơn quý khách và hẹn gặp lại!');

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!merges'] = merges;

  // Portrait A4 print-friendly column widths (~79 chars total)
  worksheet['!cols'] = [
    { wch: 6 },  // STT
    { wch: 36 }, // Tên món (Size / Topping / Ghi chú)
    { wch: 6 },  // SL
    { wch: 15 }, // Đơn giá
    { wch: 16 }, // Thành tiền
  ];

  // Apply VND numeric formatting for currency cells
  for (const pos of currencyCells) {
    const addr = XLSX.utils.encode_cell(pos);
    const cell = worksheet[addr];
    if (cell) {
      cell.t = 'n';
      cell.z = '#,##0 "đ"';
    }
  }

  // Configure page margins for portrait printing
  worksheet['!margins'] = {
    left: 0.4,
    right: 0.4,
    top: 0.5,
    bottom: 0.5,
    header: 0.2,
    footer: 0.2,
  };

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'HoaDon');
  return workbook;
}

export interface ExportInvoiceResult {
  fileName: string;
  fileUri?: string;
}

export async function exportInvoiceExcel(invoice: BackendInvoice): Promise<ExportInvoiceResult> {
  const fileName = sanitizeFileName(invoice.invoiceNumber);
  const workbook = buildInvoiceWorkbook(invoice);

  if (Platform.OS === 'web') {
    const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      return { fileName };
    }

    throw new Error('Trình duyệt không hỗ trợ tải xuống tập tin Excel.');
  }

  // Mobile (iOS / Android Expo Go): save via expo-file-system & open share sheet via expo-sharing
  const base64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' }) as string;
  const file = new File(Paths.cache, fileName);
  file.create({ intermediates: true, overwrite: true });
  await file.write(base64, { encoding: 'base64' });

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (!sharingAvailable) {
    throw new Error(`Đã lưu hóa đơn ${fileName} nhưng thiết bị không hỗ trợ chia sẻ tập tin.`);
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: `Xuất hóa đơn ${invoice.invoiceNumber}`,
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });

  return { fileName, fileUri: file.uri };
}
