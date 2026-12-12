import { api } from './api';
import type {
  ApiResponse,
  AuthPayload,
  AuthUser,
  BackendAnalyticsOverview,
  BackendCategory,
  BackendDashboardSummary,
  BackendIngredient,
  BackendInventoryTx,
  BackendInvoice,
  BackendOrder,
  BackendProduct,
  BankAccountItem,
  ListOrdersResult,
  PaymentMethodPayload,
  ProductRecipeItem,
  TableItem,
  VietQRPaymentInfo,
} from '../types/api';

export const authService = {
  async login(identifier: string, password: string): Promise<AuthPayload> {
    const res = await api.post<ApiResponse<AuthPayload>>('/auth/login', {
      identifier,
      password,
    });
    return res.data.data;
  },

  async me(): Promise<AuthUser> {
    const res = await api.get<ApiResponse<AuthUser>>('/auth/me');
    return res.data.data;
  },
};

export const dashboardService = {
  async summary(): Promise<BackendDashboardSummary> {
    const res = await api.get<ApiResponse<BackendDashboardSummary>>('/dashboard');
    return res.data.data;
  },
};

export const analyticsService = {
  async overview(days = 7): Promise<BackendAnalyticsOverview> {
    const res = await api.get<ApiResponse<BackendAnalyticsOverview>>('/analytics', {
      params: { days },
    });
    return res.data.data;
  },
};

export const tableService = {
  async list(): Promise<TableItem[]> {
    const res = await api.get<ApiResponse<TableItem[]>>('/tables');
    return res.data.data;
  },
  async create(tableNumber: string, qrToken?: string): Promise<TableItem> {
    const res = await api.post<ApiResponse<TableItem>>('/tables', {
      tableNumber,
      ...(qrToken ? { qrToken } : {}),
    });
    return res.data.data;
  },
  async resetQr(id: string): Promise<TableItem> {
    const res = await api.post<ApiResponse<TableItem>>(`/tables/${id}/reset-qr`);
    return res.data.data;
  },
  async updateStatus(
    id: string,
    status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED'
  ): Promise<TableItem> {
    const res = await api.patch<ApiResponse<TableItem>>(`/tables/${id}`, { status });
    return res.data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/tables/${id}`);
  },
};

export const orderService = {
  async list(params?: {
    status?: string;
    tableId?: string;
    fromDate?: string;
    toDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ListOrdersResult> {
    const query: Record<string, string | number> = {
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
    };
    if (params?.status && params.status !== 'ALL') query.status = params.status;
    if (params?.tableId) query.tableId = params.tableId;
    if (params?.fromDate) query.fromDate = params.fromDate;
    if (params?.toDate) query.toDate = params.toDate;
    if (params?.search?.trim()) query.search = params.search.trim();
    const res = await api.get<ApiResponse<ListOrdersResult>>('/orders', { params: query });
    return res.data.data;
  },

  async create(payload: {
    tableId?: string;
    paymentMethod?: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
    discount?: number;
    items: Array<{ productId: string; quantity: number; note?: string }>;
  }): Promise<BackendOrder> {
    const res = await api.post<ApiResponse<BackendOrder>>('/orders', payload);
    return res.data.data;
  },

  async updateStatus(id: string, status: string): Promise<BackendOrder> {
    const res = await api.patch<ApiResponse<BackendOrder>>(`/orders/${id}/status`, { status });
    return res.data.data;
  },

  async pay(
    id: string,
    payload: {
      paymentMethod: PaymentMethodPayload;
      amountPaid?: number;
      transactionRef?: string;
      note?: string;
    }
  ): Promise<BackendInvoice> {
    const res = await api.post<ApiResponse<BackendInvoice>>(`/orders/${id}/pay`, payload);
    return res.data.data;
  },
};

export const paymentService = {
  async getVietQR(orderId: string, bankAccountId?: string): Promise<VietQRPaymentInfo> {
    const res = await api.get<ApiResponse<VietQRPaymentInfo>>(`/payments/vietqr/${orderId}`, {
      params: bankAccountId ? { bankAccountId } : undefined,
    });
    return res.data.data;
  },
};

export const bankAccountService = {
  async list(): Promise<BankAccountItem[]> {
    const res = await api.get<ApiResponse<BankAccountItem[]>>('/bank-accounts');
    return res.data.data;
  },
  async create(payload: {
    bankId: string;
    bankName: string;
    accountNo: string;
    accountName: string;
    isDefault?: boolean;
  }): Promise<BankAccountItem> {
    const res = await api.post<ApiResponse<BankAccountItem>>('/bank-accounts', payload);
    return res.data.data;
  },
  async setDefault(id: string): Promise<BankAccountItem> {
    const res = await api.patch<ApiResponse<BankAccountItem>>(`/bank-accounts/${id}/default`);
    return res.data.data;
  },
  async remove(id: string): Promise<{ deletedId: string; nextDefaultId: string | null }> {
    const res = await api.delete<ApiResponse<{ deletedId: string; nextDefaultId: string | null }>>(
      `/bank-accounts/${id}`
    );
    return res.data.data;
  },
};

export const categoryService = {
  async list(): Promise<BackendCategory[]> {
    const res = await api.get<ApiResponse<BackendCategory[]>>('/categories');
    return res.data.data;
  },
  async create(payload: { name: string; description?: string }): Promise<BackendCategory> {
    const res = await api.post<ApiResponse<BackendCategory>>('/categories', payload);
    return res.data.data;
  },
  async update(
    id: string,
    payload: { name?: string; description?: string }
  ): Promise<BackendCategory> {
    const res = await api.patch<ApiResponse<BackendCategory>>(`/categories/${id}`, payload);
    return res.data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/categories/${id}`);
  },
};

export const productService = {
  async list(categoryId?: string): Promise<BackendProduct[]> {
    const res = await api.get<ApiResponse<BackendProduct[]>>('/products', {
      params: categoryId ? { categoryId } : undefined,
    });
    return res.data.data;
  },
  async create(payload: {
    name: string;
    categoryId: string;
    sellingPrice: number;
    description?: string;
    imageUrl?: string;
    status?: 'AVAILABLE' | 'UNAVAILABLE';
  }): Promise<BackendProduct> {
    const res = await api.post<ApiResponse<BackendProduct>>('/products', payload);
    return res.data.data;
  },
  async update(
    id: string,
    payload: {
      name?: string;
      categoryId?: string;
      sellingPrice?: number;
      description?: string;
      imageUrl?: string;
      status?: 'AVAILABLE' | 'UNAVAILABLE';
    }
  ): Promise<BackendProduct> {
    const res = await api.patch<ApiResponse<BackendProduct>>(`/products/${id}`, payload);
    return res.data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/products/${id}`);
  },
};

export const recipeService = {
  async list(productId?: string): Promise<ProductRecipeItem[]> {
    const res = await api.get<ApiResponse<ProductRecipeItem[]>>('/recipes', {
      params: productId ? { productId } : undefined,
    });
    return res.data.data;
  },
  async upsert(payload: {
    productId: string;
    ingredientId: string;
    quantity: number;
  }): Promise<ProductRecipeItem> {
    const res = await api.post<ApiResponse<ProductRecipeItem>>('/recipes', payload);
    return res.data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/recipes/${id}`);
  },
};

export const inventoryService = {
  async list(): Promise<BackendIngredient[]> {
    const res = await api.get<ApiResponse<BackendIngredient[]>>('/inventory');
    return res.data.data;
  },
  async transactions(): Promise<BackendInventoryTx[]> {
    const res = await api.get<ApiResponse<BackendInventoryTx[]>>('/inventory/transactions');
    return res.data.data;
  },
  async importStock(data: {
    ingredientId: string;
    quantity: number;
    unitPrice?: number;
    supplierName?: string;
    note?: string;
  }) {
    const res = await api.post<ApiResponse<{ ingredient: BackendIngredient }>>(
      '/inventory/import',
      data
    );
    return res.data.data;
  },
  async adjustStock(data: { ingredientId: string; stockQuantity: number; reason?: string }) {
    const res = await api.post<ApiResponse<{ ingredient: BackendIngredient }>>(
      '/inventory/adjust',
      data
    );
    return res.data.data;
  },
};

export const invoiceService = {
  async getByOrderId(orderId: string): Promise<BackendInvoice> {
    const res = await api.get<ApiResponse<BackendInvoice>>(`/invoices/by-order/${orderId}`);
    return res.data.data;
  },
};
