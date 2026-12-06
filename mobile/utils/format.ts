export function formatVND(value: number | string): string {
  const num = typeof value === 'number' ? value : Number(value) || 0;
  return new Intl.NumberFormat('vi-VN').format(num) + 'đ';
}

export function formatCurrency(value: number | string): string {
  const num = typeof value === 'number' ? value : Number(value) || 0;
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
}

export function formatCompactCurrency(value: number | string): string {
  const num = typeof value === 'number' ? value : Number(value) || 0;
  if (Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  }
  if (Math.abs(num) >= 1_000) {
    return `${Math.round(num / 1_000)}k`;
  }
  return `${num}đ`;
}

export function formatDateTime(dateInput: string | Date | number): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm} - ${dd}/${mo}/${yyyy}`;
}

export function greetingByHour(hour: number): string {
  if (hour < 11) return 'Good morning';
  if (hour < 14) return 'Good afternoon';
  if (hour < 18) return 'Good evening';
  return 'Good night';
}
