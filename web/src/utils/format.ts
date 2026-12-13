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
  return `${dd}/${mo}/${yyyy} ${hh}:${mm}`;
}

export function formatTimeOnly(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatVietnameseToday(date = new Date()): string {
  const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Hôm nay, ${weekdays[date.getDay()]}, ${pad(date.getDate())}/${pad(
    date.getMonth() + 1
  )}/${date.getFullYear()}`;
}

export function formatAccountNoGroups(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '');
  return cleaned.replace(/(.{4})(?=.)/g, '$1 ');
}

export function maskAccountNo(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '');
  if (cleaned.length <= 4) return cleaned;
  return `**** ${cleaned.slice(-4)}`;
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
    bg: 'bg-[#FEF3C7] border-[#FDE68A]',
    text: 'text-[#B45309]',
    dot: 'bg-[#D97706]',
  },
  CONFIRMED: {
    label: 'Đang phục vụ',
    bg: 'bg-[#DBEAFE] border-[#BFDBFE]',
    text: 'text-[#1D4ED8]',
    dot: 'bg-[#2563EB]',
  },
  COMPLETED: {
    label: 'Chờ thanh toán',
    bg: 'bg-[#FEF3C7] border-[#FDE68A]',
    text: 'text-[#B45309]',
    dot: 'bg-[#D97706]',
  },
  PAID: {
    label: 'Hoàn thành',
    bg: 'bg-[#DCFCE7] border-[#BBF7D0]',
    text: 'text-[#15803D]',
    dot: 'bg-[#16A34A]',
  },
  CANCELLED: {
    label: 'Đã hủy',
    bg: 'bg-[#F1F5F9] border-[#E2E8F0]',
    text: 'text-[#475569]',
    dot: 'bg-[#94A3B8]',
  },
};

export function paymentMethodLabel(method?: string | null): string {
  switch (method) {
    case 'CASH':
      return 'Tiền mặt';
    case 'TRANSFER':
    case 'BANK_TRANSFER':
    case 'QR_TRANSFER':
      return 'VietQR / Chuyển khoản';
    case 'CARD':
      return 'Thẻ';
    case 'EWALLET':
      return 'Ví điện tử';
    default:
      return 'Khác';
  }
}
