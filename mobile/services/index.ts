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
  note?: string | null;
  product?: {
    id: string;
    name: string;
    sellingPrice: number | string;
    imageUrl?: string | null;
  };
}

export type OrderPaymentStatus = 'UNPAID' | 'AWAITING_CONFIRMATION' | 'PAID';

export interface BackendOrder {
  id: string;
  userId?: string | null;
  tableId?: string | null;
  totalAmount: number | string;
  discount: number | string;
  finalAmount: number | string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'PAID' | 'CANCELLED';
  paymentMethod: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
  paymentStatus?: OrderPaymentStatus;
  paymentRequestedAt?: string | null;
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

export interface BackendCategory {
  id: string;
  name: string;
  description?: string | null;
  _count?: { products: number };
}

export interface BackendProduct {
  id: string;
  categoryId: string;
  name: string;
  description?: string | null;
  sellingPrice: number | string;
  imageUrl?: string | null;
  status: 'AVAILABLE' | 'UNAVAILABLE';
  category?: { id: string; name: string };
  recipes?: Array<{
    id: string;
    ingredientId: string;
    quantity: number | string;
    ingredient?: { id: string; name: string; unit: string };
  }>;
}

export interface BackendIngredient {
  id: string;
  name: string;
  unit: string;
  currentPrice: number | string;
  stockQuantity: number | string;
  minimumStock: number | string;
  isLowStock: boolean;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  createdAt: string;
  updatedAt: string;
}

export interface BackendInventoryTx {
  id: string;
  ingredientId: string;
  type: 'IMPORT' | 'EXPORT' | 'ADJUSTMENT';
  quantity: number | string;
  unitPrice?: number | string | null;
  totalCost?: number | string | null;
  createdAt: string;
  ingredient?: { id: string; name: string; unit: string };
}

export interface BackendDashboardSummary {
  todayRevenue: number;
  todayExpenses: number;
  todayProfit: number;
  todayOrdersCount: number;
  pendingOrdersCount: number;
  cookingOrdersCount: number;
  occupiedTables: number;
  totalTables: number;
  weeklyRevenue: Array<{ day: string; date: string; revenue: number; orders: number }>;
  lowStockItems: Array<{
    id: string;
    name: string;
    unit: string;
    stockQuantity: number;
    minimumStock: number;
    status: 'low_stock' | 'out_of_stock';
  }>;
  recentOrders: BackendOrder[];
}

export interface BackendAnalyticsOverview {
  totalOrders: number;
  completedOrdersCount: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  today: {
    revenue: number;
    expenses: number;
    profit: number;
    orders: number;
  };
  dailyTrend: Array<{
    day: string;
    date: string;
    revenue: number;
    expenses: number;
    orders: number;
  }>;
  topProducts: Array<{
    productId: string;
    name: string;
    revenue: number;
    orders: number;
    quantity: number;
  }>;
}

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

export type InvoiceStatus =
  | 'DRAFT'
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'CANCELLED'
  | 'REFUNDED';

export type InvoicePaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'EWALLET';

export interface BackendInvoiceItem {
  id: string;
  invoiceId: string;
  menuItemId?: string | null;
  itemName: string;
  size?: string | null;
  toppings?: string | null;
  note?: string | null;
  quantity: number;
  unitPrice: number | string;
  discount: number | string;
  lineTotal: number | string;
}

export interface BackendPayment {
  id: string;
  invoiceId: string;
  method: InvoicePaymentMethod;
  amountPaid: number | string;
  changeAmount: number | string;
  transactionRef?: string | null;
  confirmedBy: string;
  paidAt: string;
}

export interface BackendInvoice {
  id: string;
  invoiceNumber: string;
  branchCode: string;
  orderId: string;
  tableName: string;
  staffName: string;
  customerName?: string | null;
  customerPhone?: string | null;
  subtotal: number | string;
  discountAmount: number | string;
  serviceFee: number | string;
  vatAmount: number | string;
  totalAmount: number | string;
  status: InvoiceStatus;
  note?: string | null;
  cancelReason?: string | null;
  issuedAt: string;
  paidAt?: string | null;
  items: BackendInvoiceItem[];
  payments: BackendPayment[];
  order?: {
    id: string;
    status: BackendOrder['status'];
    tableId?: string | null;
    createdAt: string;
    table?: {
      id: string;
      tableNumber: string;
      status: 'AVAILABLE' | 'OCCUPIED';
    } | null;
  };
}

export type PaymentMethodPayload = 'CASH' | 'QR_TRANSFER' | 'BANK_TRANSFER' | 'CARD' | 'EWALLET';

export interface BankAccountItem {
  id: string;
  bankId: string;
  bankName: string;
  accountNo: string;
  accountName: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VietQRPaymentInfo {
  orderId: string;
  orderCode: string;
  tableName: string;
  bankAccountId?: string | null;
  bankId: string;
  bankName?: string;
  accountNo: string;
  accountName: string;
  template: string;
  amount: number;
  transferContent: string;
  orderStatus: BackendOrder['status'];
  paymentStatus: OrderPaymentStatus;
  paymentRequestedAt?: string | null;
  qrUrl: string;
}

export interface CreateInvoiceFromOrderPayload {
  branchCode?: string;
  method?: PaymentMethodPayload;
  amountPaid?: number;
  discountAmount?: number;
  serviceFee?: number;
  vatAmount?: number;
  customerName?: string;
  customerPhone?: string;
  transactionRef?: string;
  note?: string;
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
    items: Array<{ productId: string; quantity: number; note?: string }>;
    paymentMethod?: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
  }): Promise<BackendOrder> {
    const res = await api.post<ApiResponse<BackendOrder>>('/public/orders', data);
    return res.data.data;
  },

  async requestPaymentConfirmation(
    orderId: string,
    token: string
  ): Promise<{
    orderId: string;
    orderStatus: BackendOrder['status'];
    paymentStatus: OrderPaymentStatus;
    paymentRequestedAt?: string | null;
    message: string;
  }> {
    const res = await api.post<
      ApiResponse<{
        orderId: string;
        orderStatus: BackendOrder['status'];
        paymentStatus: OrderPaymentStatus;
        paymentRequestedAt?: string | null;
        message: string;
      }>
    >(`/public/orders/${orderId}/request-payment-confirmation`, { token });
    return res.data.data;
  },
};

export const paymentService = {
  async getVietQR(
    orderId: string,
    guestToken?: string,
    bankAccountId?: string
  ): Promise<VietQRPaymentInfo> {
    const params: Record<string, string> = {};
    if (guestToken) params.token = guestToken;
    if (bankAccountId) params.bankAccountId = bankAccountId;
    const res = await api.get<ApiResponse<VietQRPaymentInfo>>(`/payments/vietqr/${orderId}`, {
      params: Object.keys(params).length > 0 ? params : undefined,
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

export const categoryService = {
  async list(): Promise<BackendCategory[]> {
    const res = await api.get<ApiResponse<BackendCategory[]>>('/categories');
    return res.data.data;
  },
  async create(data: { name: string; description?: string }): Promise<BackendCategory> {
    const res = await api.post<ApiResponse<BackendCategory>>('/categories', data);
    return res.data.data;
  },
};

export const productService = {
  async list(categoryId?: string): Promise<BackendProduct[]> {
    const res = await api.get<ApiResponse<BackendProduct[]>>('/products', {
      params: categoryId ? { categoryId } : {},
    });
    return res.data.data;
  },
  async create(data: {
    name: string;
    categoryId: string;
    sellingPrice: number;
    description?: string;
    imageUrl?: string;
    status?: 'AVAILABLE' | 'UNAVAILABLE';
  }): Promise<BackendProduct> {
    const res = await api.post<ApiResponse<BackendProduct>>('/products', data);
    return res.data.data;
  },
  async update(
    id: string,
    data: {
      name?: string;
      categoryId?: string;
      sellingPrice?: number;
      description?: string;
      imageUrl?: string;
      status?: 'AVAILABLE' | 'UNAVAILABLE';
    }
  ): Promise<BackendProduct> {
    const res = await api.patch<ApiResponse<BackendProduct>>(`/products/${id}`, data);
    return res.data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/products/${id}`);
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
    const res = await api.post<ApiResponse<{ ingredient: BackendIngredient; transaction: BackendInventoryTx }>>(
      '/inventory/import',
      data
    );
    return res.data.data;
  },
  async adjustStock(data: { ingredientId: string; stockQuantity: number; reason?: string }) {
    const res = await api.post<ApiResponse<{ ingredient: BackendIngredient; transaction: BackendInventoryTx }>>(
      '/inventory/adjust',
      data
    );
    return res.data.data;
  },
};

export const ingredientService = {
  async list(): Promise<BackendIngredient[]> {
    const res = await api.get<ApiResponse<BackendIngredient[]>>('/ingredients');
    return res.data.data;
  },
  async create(data: {
    name: string;
    unit: string;
    currentPrice: number;
    stockQuantity: number;
    minimumStock: number;
  }): Promise<BackendIngredient> {
    const res = await api.post<ApiResponse<BackendIngredient>>('/ingredients', data);
    return res.data.data;
  },
  async update(
    id: string,
    data: {
      name?: string;
      unit?: string;
      currentPrice?: number;
      stockQuantity?: number;
      minimumStock?: number;
    }
  ): Promise<BackendIngredient> {
    const res = await api.patch<ApiResponse<BackendIngredient>>(`/ingredients/${id}`, data);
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

export const supplierService = {
  async list() {
    const res = await api.get<ApiResponse<Array<{ id: string; name: string; phone?: string; email?: string; address?: string }>>>(
      '/suppliers'
    );
    return res.data.data;
  },
};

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

export const invoiceService = {
  async createFromOrder(
    orderId: string,
    payload?: CreateInvoiceFromOrderPayload
  ): Promise<BackendInvoice> {
    const res = await api.post<ApiResponse<BackendInvoice>>(
      `/invoices/from-order/${orderId}`,
      payload ?? {}
    );
    return res.data.data;
  },

  async getById(id: string): Promise<BackendInvoice> {
    const res = await api.get<ApiResponse<BackendInvoice>>(`/invoices/${id}`);
    return res.data.data;
  },

  async getByOrderId(orderId: string): Promise<BackendInvoice> {
    const res = await api.get<ApiResponse<BackendInvoice>>(`/invoices/by-order/${orderId}`);
    return res.data.data;
  },
};
