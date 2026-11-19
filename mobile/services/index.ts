import { api } from './api';
import type { ApiResponse } from './auth.service';

export interface PublicTableInfo {
  id: string;
  tableNumber: string;
  status: 'AVAILABLE' | 'OCCUPIED';
}

export interface PublicMenuItem {
  id: string;
  name: string;
  description?: string | null;
  sellingPrice: number | string;
  imageUrl?: string | null;
  categoryId: string;
  categoryName?: string;
  category?: { id: string; name: string };
}

export interface PublicMenuResponse {
  table: PublicTableInfo;
  menu: PublicMenuItem[];
  products?: PublicMenuItem[];
}

export interface BackendOrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: number | string;
  subtotal: number | string;
  product?: {
    id: string;
    name: string;
    sellingPrice: number | string;
    imageUrl?: string | null;
  };
}

export interface BackendOrder {
  id: string;
  userId?: string | null;
  tableId?: string | null;
  totalAmount: number | string;
  discount: number | string;
  finalAmount: number | string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  paymentMethod: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
  createdAt: string;
  updatedAt: string;
  table?: {
    id: string;
    tableNumber: string;
    status: 'AVAILABLE' | 'OCCUPIED';
  } | null;
  user?: {
    id: string;
    name: string;
    email: string;
    role?: string;
  } | null;
  items: BackendOrderItem[];
}

export interface ListOrdersResult {
  orders: BackendOrder[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const publicService = {
  async getMenu(table: string, token: string): Promise<PublicMenuResponse> {
    const res = await api.get<ApiResponse<PublicMenuResponse>>('/public/menu', {
      params: { table, token },
    });
    return res.data.data;
  },

  async submitOrder(data: {
    token: string;
    table?: string;
    tableNumber?: string;
    items: Array<{ productId: string; quantity: number }>;
    paymentMethod?: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
  }): Promise<BackendOrder> {
    const res = await api.post<ApiResponse<BackendOrder>>('/public/orders', data);
    return res.data.data;
  },
};

export const orderService = {
  async list(status?: string, tableId?: string): Promise<ListOrdersResult> {
    const params: Record<string, string> = {};
    if (status && status !== 'all') params.status = status;
    if (tableId) params.tableId = tableId;

    const res = await api.get<ApiResponse<ListOrdersResult>>('/orders', { params });
    return res.data.data;
  },

  async getById(id: string): Promise<BackendOrder> {
    const res = await api.get<ApiResponse<BackendOrder>>(`/orders/${id}`);
    return res.data.data;
  },

  async updateStatus(id: string, status: string): Promise<BackendOrder> {
    const res = await api.patch<ApiResponse<BackendOrder>>(`/orders/${id}/status`, { status });
    return res.data.data;
  },
};

export const productService = {
  async list(categoryId?: string) {
    const res = await api.get<ApiResponse<any[]>>('/products', {
      params: categoryId ? { categoryId } : {},
    });
    return res.data.data;
  },
};

export const analyticsService = {
  async overview() {
    const res = await api.get<ApiResponse<{
      totalOrders: number;
      completedOrdersCount: number;
      totalRevenue: number;
      totalExpenses: number;
      netProfit: number;
    }>>('/analytics');
    return res.data.data;
  },
};

export const inventoryService = {
  async list() {
    const res = await api.get<ApiResponse<any[]>>('/inventory');
    return res.data.data;
  },
};

export interface TableItem {
  id: string;
  tableNumber: string;
  qrToken: string;
  status: 'AVAILABLE' | 'OCCUPIED';
  createdAt: string;
  updatedAt: string;
  _count?: {
    orders: number;
  };
}

export const tableService = {
  async list(): Promise<TableItem[]> {
    const res = await api.get<ApiResponse<TableItem[]>>('/tables');
    return res.data.data;
  },
  async create(tableNumber: string, qrToken?: string): Promise<TableItem> {
    const res = await api.post<ApiResponse<TableItem>>('/tables', { tableNumber, qrToken });
    return res.data.data;
  },
  async resetQr(id: string): Promise<TableItem> {
    const res = await api.post<ApiResponse<TableItem>>(`/tables/${id}/reset-qr`);
    return res.data.data;
  },
  async updateStatus(id: string, status: 'AVAILABLE' | 'OCCUPIED'): Promise<TableItem> {
    const res = await api.patch<ApiResponse<TableItem>>(`/tables/${id}`, { status });
    return res.data.data;
  },
};

