import * as XLSX from 'xlsx';
import type { BackendInvoice, BackendOrder } from '../types/api';
import { formatDateTime, ORDER_STATUS_META, paymentMethodLabel } from './format';

export function exportOrdersToExcel(orders: BackendOrder[], filenamePrefix = 'ALN-HoaDon'): void {
  const rows = orders.map((o, idx) => ({
    STT: idx + 1,
    'Mã đơn': `#${o.id.slice(-8).toUpperCase()}`,
    Bàn: o.table?.tableNumber ?? 'Mang về',
    'Thời gian': formatDateTime(o.createdAt),
    'Số món': o.items.reduce((s, i) => s + i.quantity, 0),
    'Chi tiết món': o.items
      .map((i) => `${i.product?.name ?? 'Món'} x${i.quantity}`)
      .join(', '),
    'Phương thức': paymentMethodLabel(o.paymentMethod),
    'Trạng thái': ORDER_STATUS_META[o.status]?.label ?? o.status,
    'Tổng tiền (VNĐ)': Number(o.finalAmount),
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 12 },
    { wch: 20 },
    { wch: 10 },
    { wch: 42 },
    { wch: 22 },
    { wch: 16 },
    { wch: 18 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DonHang');

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filenamePrefix}-${today}.xlsx`);
}

export function exportOrdersToCSV(orders: BackendOrder[], filenamePrefix = 'ALN-HoaDon'): void {
  const header = [
    'STT',
    'Mã đơn',
    'Bàn',
    'Thời gian',
    'Số món',
    'Chi tiết món',
    'Phương thức',
    'Trạng thái',
    'Tổng tiền (VND)',
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    header.join(','),
    ...orders.map((o, idx) =>
      [
        idx + 1,
        `#${o.id.slice(-8).toUpperCase()}`,
        o.table?.tableNumber ?? 'Mang về',
        formatDateTime(o.createdAt),
        o.items.reduce((s, i) => s + i.quantity, 0),
        o.items.map((i) => `${i.product?.name ?? 'Món'} x${i.quantity}`).join('; '),
        paymentMethodLabel(o.paymentMethod),
        ORDER_STATUS_META[o.status]?.label ?? o.status,
        Number(o.finalAmount),
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  // UTF-8 BOM so Vietnamese opens cleanly in Excel
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportInvoiceToExcel(invoice: BackendInvoice): void {
  const latestPayment = invoice.payments?.[0];
  const aoa: Array<Array<string | number>> = [
    ['ALNrestaurant'],
    ['HÓA ĐƠN THANH TOÁN'],
    [],
    ['Số hóa đơn', invoice.invoiceNumber, '', 'Trạng thái', invoice.status === 'PAID' ? 'Đã thanh toán' : invoice.status],
    ['Ngày lập', formatDateTime(invoice.issuedAt), '', 'Giờ thanh toán', formatDateTime(invoice.paidAt)],
    ['Bàn', invoice.tableName, '', 'Nhân viên lập', invoice.staffName],
    ...(invoice.customerName ? [['Khách hàng', invoice.customerName, '', 'SĐT', invoice.customerPhone ?? '']] : []),
    [],
    ['STT', 'Tên món', 'SL', 'Đơn giá', 'Thành tiền'],
    ...invoice.items.map((item, idx) => [
      idx + 1,
      item.note ? `${item.itemName} (${item.note})` : item.itemName,
      item.quantity,
      Number(item.unitPrice),
      Number(item.lineTotal),
    ]),
    [],
    ['', '', '', 'Tổng tiền hàng', Number(invoice.subtotal)],
    ['', '', '', 'Giảm giá', Number(invoice.discountAmount)],
    ['', '', '', 'Phí dịch vụ', Number(invoice.serviceFee)],
    ['', '', '', 'Thuế VAT', Number(invoice.vatAmount)],
    ['', '', '', 'TỔNG THANH TOÁN', Number(invoice.totalAmount)],
    ...(latestPayment
      ? [
          ['', '', '', 'Phương thức', paymentMethodLabel(latestPayment.method)],
          ['', '', '', 'Khách đã trả', Number(latestPayment.amountPaid)],
          ['', '', '', 'Tiền thừa', Number(latestPayment.changeAmount)],
          ['', '', '', 'Người xác nhận', latestPayment.confirmedBy],
        ]
      : []),
    [],
    ['Cảm ơn quý khách và hẹn gặp lại!'],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 8 }, { wch: 36 }, { wch: 8 }, { wch: 18 }, { wch: 18 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'HoaDon');
  XLSX.writeFile(wb, `${invoice.invoiceNumber}.xlsx`);
}
