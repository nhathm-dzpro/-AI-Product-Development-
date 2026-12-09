export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type UserRole = 'ADMIN' | 'STAFF';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  createdAt?: string;
}

export interface AuthPayload {
  token: string;
  user: AuthUser;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'PAID' | 'CANCELLED';
export type OrderPaymentStatus = 'UNPAID' | 'AWAITING_CONFIRMATION' | 'PAID';
export type PaymentMethodPayload = 'CASH' | 'QR_TRANSFER' | 'BANK_TRANSFER' | 'CARD' | 'EWALLET';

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

export interface BackendOrder {
  id: string;
  userId?: string | null;
  tableId?: string | null;
  totalAmount: number | string;
  discount: number | string;
  finalAmount: number | string;
  status: OrderStatus;
  paymentMethod: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
  paymentStatus?: OrderPaymentStatus;
  paymentRequestedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  table?: {
    id: string;
    tableNumber: string;
    status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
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

export interface TableItem {
  id: string;
  tableNumber: string;
  qrToken: string;
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
  createdAt: string;
  updatedAt: string;
  _count?: {
    orders: number;
  };
}

export interface BackendCategory {
  id: string;
  name: string;
  description?: string | null;
  _count?: { products: number };
}

export interface ProductRecipeItem {
  id: string;
  productId?: string;
  ingredientId: string;
  quantity: number | string;
  ingredient?: {
    id: string;
    name: string;
    unit: string;
    stockQuantity?: number | string;
  };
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
  recipes?: ProductRecipeItem[];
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
  orderStatus: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentRequestedAt?: string | null;
  qrUrl: string;
}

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
  method: 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'EWALLET';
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
  status: 'DRAFT' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED' | 'REFUNDED';
  note?: string | null;
  issuedAt: string;
  paidAt?: string | null;
  items: BackendInvoiceItem[];
  payments: BackendPayment[];
}
