import axios from 'axios';
import type { OrderStatus } from '../types/api';

export function formatVND(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '0đ';
  return `${Math.round(num).toLocaleString('vi-VN')}đ`;
}

export function formatDateTime(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  const dd = pad(d.getDate());
  const mo = pad(d.getMonth() + 1);
  const yyyy = d.getFullYear();
  return `${hh}:${mm} - ${dd}/${mo}/${yyyy}`;
}

export function formatAccountNoGroups(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '');
  return cleaned.replace(/(.{4})(?=.)/g, '$1 ');
}

export function normalizeHolderInput(raw: string): string {
  return raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function extractErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi, vui lòng thử lại'): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMsg) return serverMsg;
    if (err.code === 'ERR_NETWORK') {
      return 'Không kết nối được tới máy chủ API. Hãy kiểm tra Backend đã khởi chạy chưa.';
    }
    if (err.message) return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  PENDING: {
    label: 'Chờ xác nhận',
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
  },
  CONFIRMED: {
    label: 'Đang chế biến',
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-blue-700',
    dot: 'bg-blue-500',
  },
  COMPLETED: {
    label: 'Chờ thanh toán',
    bg: 'bg-orange-50 border-orange-200',
    text: 'text-[#C9491B]',
    dot: 'bg-[#E85D2A]',
  },
  PAID: {
    label: 'Đã thanh toán',
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Đã hủy',
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
  },
};

export function paymentMethodLabel(method?: string | null): string {
  switch (method) {
    case 'CASH':
      return 'Tiền mặt';
    case 'TRANSFER':
    case 'BANK_TRANSFER':
    case 'QR_TRANSFER':
      return 'Chuyển khoản QR / MoMo';
    case 'CARD':
      return 'Thẻ';
    case 'EWALLET':
      return 'Ví điện tử';
    default:
      return 'Khác';
  }
}
