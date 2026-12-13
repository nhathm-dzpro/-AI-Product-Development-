import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Pencil,
  Layers,
  Trash2,
  X,
  RefreshCw,
  Loader2,
  PackagePlus,
  ClipboardCheck,
  AlertCircle,
  CheckCircle2,
  UtensilsCrossed,
  FolderCog,
  MoreHorizontal,
  ArrowRight,
  Package,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  categoryService,
  inventoryService,
  productService,
  recipeService,
} from '../services';
import type {
  BackendCategory,
  BackendIngredient,
  BackendProduct,
} from '../types/api';
import { extractErrorMessage, formatVND } from '../utils/format';

type ActiveTab = 'menu' | 'inventory';

export function MenuPage() {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab =
    searchParams.get('tab') === 'inventory' && isAdmin ? 'inventory' : 'menu';
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);

  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [ingredients, setIngredients] = useState<BackendIngredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Filters & Selection
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'UNAVAILABLE'>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [openMenuRowId, setOpenMenuRowId] = useState<string | null>(null);

  // Product Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<BackendProduct | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formStatus, setFormStatus] = useState<'AVAILABLE' | 'UNAVAILABLE'>('AVAILABLE');
  const [savingProduct, setSavingProduct] = useState(false);

  // BOM Modal
  const [bomProduct, setBomProduct] = useState<BackendProduct | null>(null);
  const [bomIngredientId, setBomIngredientId] = useState('');
  const [bomQty, setBomQty] = useState('');
  const [savingBom, setSavingBom] = useState(false);

  // Category CRUD Modal (ADMIN)
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingCatDesc, setEditingCatDesc] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [savingCat, setSavingCat] = useState(false);

  // Inventory Modals (Import & Stocktake Adjust)
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [invIngId, setInvIngId] = useState('');
  const [invQty, setInvQty] = useState('');
  const [invPrice, setInvPrice] = useState('');
  const [invNote, setInvNote] = useState('');
  const [savingInv, setSavingInv] = useState(false);

  useEffect(() => {
    if (searchParams.get('tab') === 'inventory' && isAdmin) {
      setActiveTab('inventory');
    }
  }, [searchParams, isAdmin]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'inventory') {
      setSearchParams({ tab: 'inventory' });
    } else {
      setSearchParams({});
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, cats, ings] = await Promise.all([
        productService.list(),
        isAdmin ? categoryService.list() : Promise.resolve([] as BackendCategory[]),
        isAdmin ? inventoryService.list() : Promise.resolve([] as BackendIngredient[]),
      ]);
      setProducts(prods);
      setCategories(cats);
      setIngredients(ings);
      if (cats.length > 0 && !formCategoryId) setFormCategoryId(cats[0].id);
      if (ings.length > 0 && !bomIngredientId) setBomIngredientId(ings[0].id);
      if (ings.length > 0 && !invIngId) setInvIngId(ings[0].id);
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể tải dữ liệu thực đơn.') });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, formCategoryId, bomIngredientId, invIngId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Derived categories fallback when STAFF doesn't have /api/categories access
  const availableCategories = useMemo(() => {
    if (categories.length > 0) return categories;
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const p of products) {
      if (p.category) {
        const cur = map.get(p.category.id);
        map.set(p.category.id, {
          id: p.category.id,
          name: p.category.name,
          count: (cur?.count ?? 0) + 1,
        });
      }
    }
    return Array.from(map.values()).map((c) => ({
      id: c.id,
      name: c.name,
      _count: { products: c.count },
    }));
  }, [categories, products]);

  const productCountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.categoryId, (map.get(p.categoryId) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const ingredientMap = useMemo(() => {
    const map = new Map<string, BackendIngredient>();
    for (const ing of ingredients) map.set(ing.id, ing);
    return map;
  }, [ingredients]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          (p.category?.name ?? '').toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [products, categoryFilter, statusFilter, search]);

  // Keep a product selected for the bottom BOM card
  const selectedProduct = useMemo(() => {
    if (selectedProductId) {
      const found = filteredProducts.find((p) => p.id === selectedProductId);
      if (found) return found;
    }
    return filteredProducts[0] ?? products[0] ?? null;
  }, [selectedProductId, filteredProducts, products]);

  const activeBomProduct = useMemo(
    () => (bomProduct ? products.find((p) => p.id === bomProduct.id) ?? bomProduct : null),
    [bomProduct, products]
  );

  function getProductStockBadge(p: BackendProduct) {
    if (p.status === 'UNAVAILABLE') {
      return { label: 'Tạm ngưng', bg: 'bg-[#F1F5F9]', text: 'text-[#475569]', dot: 'bg-[#94A3B8]' };
    }
    const recipes = p.recipes ?? [];
    if (recipes.length > 0 && ingredients.length > 0) {
      const hasLow = recipes.some((r) => {
        const ing = ingredientMap.get(r.ingredientId);
        return ing && (ing.stockStatus === 'low_stock' || ing.stockStatus === 'out_of_stock');
      });
      if (hasLow) {
        return { label: 'Sắp hết', bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', dot: 'bg-[#D97706]' };
      }
    }
    return { label: 'Còn nhiều', bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', dot: 'bg-[#16A34A]' };
  }

  function openCreateProduct() {
    setEditingProduct(null);
    setFormName('');
    setFormCategoryId(categories[0]?.id ?? '');
    setFormPrice('');
    setFormDesc('');
    setFormImageUrl('');
    setFormStatus('AVAILABLE');
    setProductModalOpen(true);
  }

  function openEditProduct(p: BackendProduct) {
    setEditingProduct(p);
    setFormName(p.name);
    setFormCategoryId(p.categoryId);
    setFormPrice(String(Number(p.sellingPrice)));
    setFormDesc(p.description ?? '');
    setFormImageUrl(p.imageUrl ?? '');
    setFormStatus(p.status);
    setOpenMenuRowId(null);
    setProductModalOpen(true);
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    const priceNum = Number(formPrice);
    if (!formName.trim() || !formCategoryId || Number.isNaN(priceNum) || priceNum < 0) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập đầy đủ tên món, danh mục và giá bán hợp lệ.' });
      return;
    }

    setSavingProduct(true);
    setFeedback(null);
    try {
      if (editingProduct) {
        await productService.update(editingProduct.id, {
          name: formName.trim(),
          categoryId: formCategoryId,
          sellingPrice: priceNum,
          description: formDesc.trim() || undefined,
          imageUrl: formImageUrl.trim() || undefined,
          status: formStatus,
        });
        setFeedback({ type: 'success', text: `Đã cập nhật món "${formName.trim()}".` });
      } else {
        await productService.create({
          name: formName.trim(),
          categoryId: formCategoryId,
          sellingPrice: priceNum,
          description: formDesc.trim() || undefined,
          imageUrl: formImageUrl.trim() || undefined,
          status: formStatus,
        });
        setFeedback({ type: 'success', text: `Đã thêm món mới "${formName.trim()}".` });
      }
      setProductModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể lưu món ăn.') });
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleToggleStatus(p: BackendProduct) {
    if (!isAdmin) return;
    setOpenMenuRowId(null);
    const nextStatus = p.status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    try {
      await productService.update(p.id, { status: nextStatus });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể đổi trạng thái món.') });
    }
  }

  async function handleAddBom(e: FormEvent) {
    e.preventDefault();
    if (!activeBomProduct || !bomIngredientId) return;
    const qtyNum = Number(bomQty);
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      setFeedback({ type: 'error', text: 'Định lượng nguyên liệu phải lớn hơn 0.' });
      return;
    }
    setSavingBom(true);
    setFeedback(null);
    try {
      await recipeService.upsert({
        productId: activeBomProduct.id,
        ingredientId: bomIngredientId,
        quantity: qtyNum,
      });
      setBomQty('');
      setFeedback({ type: 'success', text: 'Đã lưu định lượng nguyên liệu vào công thức BOM.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể lưu định lượng BOM.') });
    } finally {
      setSavingBom(false);
    }
  }

  async function handleDeleteBom(recipeId: string) {
    setSavingBom(true);
    try {
      await recipeService.remove(recipeId);
      setFeedback({ type: 'success', text: 'Đã xóa nguyên liệu khỏi công thức món.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể xóa định lượng.') });
    } finally {
      setSavingBom(false);
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    setSavingCat(true);
    setFeedback(null);
    try {
      await categoryService.create({
        name: trimmed,
        description: newCatDesc.trim() || undefined,
      });
      setNewCatName('');
      setNewCatDesc('');
      setFeedback({ type: 'success', text: `Đã thêm danh mục "${trimmed}".` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể thêm danh mục.') });
    } finally {
      setSavingCat(false);
    }
  }

  async function handleUpdateCategory(catId: string) {
    const trimmed = editingCatName.trim();
    if (!trimmed) return;
    setSavingCat(true);
    setFeedback(null);
    try {
      await categoryService.update(catId, {
        name: trimmed,
        description: editingCatDesc.trim() || undefined,
      });
      setEditingCatId(null);
      setFeedback({ type: 'success', text: `Đã cập nhật danh mục "${trimmed}".` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Không thể cập nhật danh mục.') });
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDeleteCategory(cat: BackendCategory) {
    setSavingCat(true);
    setFeedback(null);
    try {
      await categoryService.remove(cat.id);
      setConfirmDeleteCatId(null);
      if (categoryFilter === cat.id) setCategoryFilter('ALL');
      setFeedback({ type: 'success', text: `Đã xóa danh mục "${cat.name}".` });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractErrorMessage(
          err,
          'Không thể xóa danh mục đang có món ăn. Hãy chuyển hoặc xóa món trước.'
        ),
      });
    } finally {
      setSavingCat(false);
    }
  }

  async function handleImportStock(e: FormEvent) {
    e.preventDefault();
    const qtyNum = Number(invQty);
    const priceNum = invPrice ? Number(invPrice) : undefined;
    if (!invIngId || Number.isNaN(qtyNum) || qtyNum <= 0) {
      setFeedback({ type: 'error', text: 'Vui lòng chọn nguyên liệu và nhập số lượng > 0.' });
      return;
    }
    setSavingInv(true);
    setFeedback(null);
    try {
      await inventoryService.importStock({
        ingredientId: invIngId,
        quantity: qtyNum,
        unitPrice: priceNum,
        note: invNote.trim() || undefined,
      });
      setImportModalOpen(false);
      setInvQty('');
      setInvPrice('');
      setInvNote('');
      setFeedback({ type: 'success', text: 'Đã ghi nhận phiếu nhập kho thành công.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Nhập kho thất bại.') });
    } finally {
      setSavingInv(false);
    }
  }

  async function handleAdjustStock(e: FormEvent) {
    e.preventDefault();
    const qtyNum = Number(invQty);
    if (!invIngId || Number.isNaN(qtyNum) || qtyNum < 0) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập tồn kho thực tế >= 0.' });
      return;
    }
    setSavingInv(true);
    setFeedback(null);
    try {
      await inventoryService.adjustStock({
        ingredientId: invIngId,
        stockQuantity: qtyNum,
        reason: invNote.trim() || 'Kiểm kê kho',
      });
      setAdjustModalOpen(false);
      setInvQty('');
      setInvNote('');
      setFeedback({ type: 'success', text: 'Đã cập nhật kết quả kiểm kê tồn kho.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Điều chỉnh tồn kho thất bại.') });
    } finally {
      setSavingInv(false);
    }
  }

  const selectedAdjustIng = ingredients.find((i) => i.id === invIngId);

  return (
    <div className="space-y-4">
      {/* Page Title & Top Right CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold text-slate-900">Thực đơn &amp; Kho BOM</h1>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Quản lý danh mục món ăn, định lượng công thức chế biến và tồn kho nguyên liệu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5">
              <button
                type="button"
                onClick={() => switchTab('menu')}
                className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeTab === 'menu'
                    ? 'bg-[#2E6F40] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Thực đơn ({products.length})
              </button>
              <button
                type="button"
                onClick={() => switchTab('inventory')}
                className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  activeTab === 'inventory'
                    ? 'bg-[#2E6F40] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kho nguyên liệu ({ingredients.length})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-slate-700 hover:border-[#2E6F40] hover:text-[#2E6F40] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          {isAdmin && activeTab === 'menu' && (
            <button
              type="button"
              onClick={openCreateProduct}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-4 py-2 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#245833] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm món</span>
            </button>
          )}

          {isAdmin && activeTab === 'inventory' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setInvQty('');
                  setInvPrice('');
                  setInvNote('');
                  setImportModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
              >
                <PackagePlus className="h-4 w-4" />
                <span>Nhập kho</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInvQty('');
                  setInvNote('');
                  setAdjustModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E6F40] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#2E6F40] hover:bg-[#E8F5E9] cursor-pointer"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>Kiểm kê</span>
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] font-medium ${
            feedback.type === 'success'
              ? 'border-[#BBF7D0] bg-[#DCFCE7]/70 text-[#15803D]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === 'menu' ? (
        <>
          {/* Horizontal Category Filter Tabs + Compact Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                  categoryFilter === 'ALL'
                    ? 'bg-[#2E6F40] text-white shadow-xs'
                    : 'border border-[#E2E8F0] bg-white text-slate-700 hover:border-[#2E6F40]/50'
                }`}
              >
                Tất cả
              </button>
              {availableCategories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-[#2E6F40] font-semibold text-white shadow-xs'
                      : 'border border-[#E2E8F0] bg-white text-slate-700 hover:border-[#2E6F40]/50'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên món..."
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white pl-8.5 pr-3 text-[13px] text-slate-900 placeholder:text-[#94A3B8] focus:border-[#2E6F40] focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'ALL' | 'AVAILABLE' | 'UNAVAILABLE')
                }
                className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-medium text-slate-700 focus:border-[#2E6F40] focus:outline-none"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="AVAILABLE">Còn món</option>
                <option value="UNAVAILABLE">Tạm ngưng</option>
              </select>
            </div>
          </div>

          {/* UPPER BLOCK: 25% Left Categories List / 75% Right Menu Table */}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            {/* Left (25%): Categories List */}
            <div className="surface-card p-4 lg:col-span-3">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-slate-900">Danh mục</h2>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setConfirmDeleteCatId(null);
                      setNewCatName('');
                      setNewCatDesc('');
                      setCatModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-[#2E6F40] hover:bg-[#E8F5E9] cursor-pointer"
                    title="Quản lý danh mục"
                  >
                    <FolderCog className="h-3.5 w-3.5" />
                    <span>Quản lý</span>
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] transition-colors cursor-pointer ${
                    categoryFilter === 'ALL'
                      ? 'bg-[#E8F5E9] font-semibold text-[#2E6F40]'
                      : 'text-slate-700 hover:bg-[#F5F7F6]'
                  }`}
                >
                  <span className="truncate">Tất cả món</span>
                  <span className="text-[12px] font-semibold tabular-nums text-[#64748B]">
                    {products.length}
                  </span>
                </button>

                {availableCategories.map((cat) => {
                  const count = productCountByCat.get(cat.id) ?? cat._count?.products ?? 0;
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E8F5E9] font-semibold text-[#2E6F40]'
                          : 'text-slate-700 hover:bg-[#F5F7F6]'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="text-[12px] font-semibold tabular-nums text-[#64748B]">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right (75%): Menu Table */}
            <div className="surface-card overflow-hidden lg:col-span-9">
              {loading && products.length === 0 ? (
                <div className="flex min-h-[260px] items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-[#2E6F40]" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-[#E2E8F0] bg-[#F5F7F6] text-[12px] font-semibold text-[#64748B]">
                      <tr>
                        <th className="px-4 py-3">Tên món</th>
                        <th className="px-4 py-3 text-right">Giá bán</th>
                        <th className="px-4 py-3">Tồn kho</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-[#64748B]">
                            Không tìm thấy món ăn phù hợp.
                          </td>
                        </tr>
                      ) : (
                        filteredProducts.map((p) => {
                          const badge = getProductStockBadge(p);
                          const recipeCount = p.recipes?.length ?? 0;
                          const isSelected = selectedProduct?.id === p.id;

                          return (
                            <tr
                              key={p.id}
                              onClick={() => setSelectedProductId(p.id)}
                              className={`transition-colors cursor-pointer ${
                                isSelected ? 'bg-[#E8F5E9]/55' : 'hover:bg-[#F5F7F6]/70'
                              }`}
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F5F7F6]">
                                    {p.imageUrl ? (
                                      <img
                                        src={p.imageUrl}
                                        alt={p.name}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <UtensilsCrossed className="h-4 w-4 text-[#94A3B8]" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900">{p.name}</div>
                                    <div className="truncate text-[12px] text-[#64748B]">
                                      {p.category?.name ?? 'Chưa phân loại'}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                                {formatVND(p.sellingPrice)}
                              </td>
                              <td className="px-4 py-3 text-[12px] text-[#64748B] tabular-nums">
                                {recipeCount > 0 ? `${recipeCount} nguyên liệu BOM` : 'Chưa gắn BOM'}
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  disabled={!isAdmin}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleToggleStatus(p);
                                  }}
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${badge.bg} ${badge.text} ${
                                    isAdmin ? 'cursor-pointer hover:opacity-80' : 'cursor-default'
                                  }`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                                  {badge.label}
                                </button>
                              </td>
                              <td
                                className="relative px-4 py-3 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {isAdmin ? (
                                  <div className="relative inline-block">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenMenuRowId((prev) => (prev === p.id ? null : p.id))
                                      }
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                      aria-label="Thao tác"
                                    >
                                      <MoreHorizontal className="h-4 w-4" />
                                    </button>
                                    {openMenuRowId === p.id && (
                                      <div className="absolute right-0 top-9 z-20 w-44 rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-left shadow-lg">
                                        <button
                                          type="button"
                                          onClick={() => openEditProduct(p)}
                                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-[#F5F7F6] cursor-pointer"
                                        >
                                          <Pencil className="h-3.5 w-3.5 text-[#2E6F40]" />
                                          <span>Chỉnh sửa món</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setBomProduct(p);
                                            setBomQty('');
                                            setOpenMenuRowId(null);
                                          }}
                                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-[#F5F7F6] cursor-pointer"
                                        >
                                          <Layers className="h-3.5 w-3.5 text-[#2E6F40]" />
                                          <span>Cấu hình BOM</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[12px] text-[#94A3B8]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* LOWER BLOCK: BOM Detail Card for Selected Dish */}
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-slate-900">
                  Định lượng nguyên liệu (BOM)
                </h2>
                <p className="text-[12px] text-[#64748B]">
                  Chọn một món ở bảng phía trên để xem chi tiết định mức trừ kho tự động
                </p>
              </div>
              {isAdmin && selectedProduct && (
                <button
                  type="button"
                  onClick={() => {
                    setBomProduct(selectedProduct);
                    setBomQty('');
                  }}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2E6F40] hover:text-[#245833] cursor-pointer"
                >
                  <span>Chỉnh sửa định lượng</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {!selectedProduct ? (
              <div className="py-6 text-center text-[13px] text-[#64748B]">
                Chưa có món ăn nào được chọn.
              </div>
            ) : (
              <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12">
                {/* Left Dish Summary Card */}
                <div className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F5F7F6]/70 p-4 md:col-span-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                    {selectedProduct.imageUrl ? (
                      <img
                        src={selectedProduct.imageUrl}
                        alt={selectedProduct.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UtensilsCrossed className="h-7 w-7 text-[#94A3B8]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-bold text-slate-900">
                      {selectedProduct.name}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#64748B]">
                      {selectedProduct.category?.name ?? 'Thực đơn'}
                    </div>
                    <div className="mt-1.5 text-[15px] font-bold text-[#2E6F40] tabular-nums">
                      {formatVND(selectedProduct.sellingPrice)}
                    </div>
                  </div>
                </div>

                {/* Right Ingredient Deductions List */}
                <div className="md:col-span-8">
                  {!selectedProduct.recipes?.length ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F5F7F6]/50 px-4 py-5">
                      <div className="flex items-center gap-2.5 text-[13px] text-[#64748B]">
                        <Package className="h-5 w-5 text-[#94A3B8]" />
                        <span>Món này chưa được gắn công thức định lượng nguyên liệu.</span>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setBomProduct(selectedProduct);
                            setBomQty('');
                          }}
                          className="rounded-lg bg-[#2E6F40] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
                        >
                          + Gắn nguyên liệu
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {selectedProduct.recipes.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2 text-[13px] font-medium text-slate-800">
                            <span className="h-2 w-2 rounded-full bg-[#2E6F40]" />
                            <span>{r.ingredient?.name ?? r.ingredientId}</span>
                          </div>
                          <span className="text-[13px] font-bold text-slate-900 tabular-nums">
                            {Number(r.quantity)} {r.ingredient?.unit ?? ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        /* TAB 2: INVENTORY TABLE (ADMIN) */
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F5F7F6] text-[12px] font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Nguyên liệu</th>
                  <th className="px-5 py-3">Đơn vị</th>
                  <th className="px-5 py-3 text-right">Tồn kho hiện tại</th>
                  <th className="px-5 py-3 text-right">Ngưỡng cảnh báo</th>
                  <th className="px-5 py-3 text-right">Giá vốn bình quân</th>
                  <th className="px-5 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {ingredients.map((ing) => (
                  <tr key={ing.id} className="hover:bg-[#F5F7F6]/70">
                    <td className="px-5 py-3 font-semibold text-slate-900">{ing.name}</td>
                    <td className="px-5 py-3 text-slate-700">{ing.unit}</td>
                    <td className="px-5 py-3 text-right font-bold text-slate-900 tabular-nums">
                      {Number(ing.stockQuantity)} {ing.unit}
                    </td>
                    <td className="px-5 py-3 text-right text-[#64748B] tabular-nums">
                      {Number(ing.minimumStock)} {ing.unit}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-700 tabular-nums">
                      {formatVND(ing.currentPrice)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                          ing.stockStatus === 'out_of_stock'
                            ? 'bg-red-50 text-red-700'
                            : ing.stockStatus === 'low_stock'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#DCFCE7] text-[#15803D]'
                        }`}
                      >
                        {ing.stockStatus === 'out_of_stock'
                          ? 'Hết hàng'
                          : ing.stockStatus === 'low_stock'
                            ? 'Sắp hết'
                            : 'Còn nhiều'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[500px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-[16px] font-semibold text-slate-900">
                {editingProduct ? 'Chỉnh sửa món ăn' : 'Thêm món ăn mới'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveProduct(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Tên món ăn
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="VD: Phở bò tái"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 text-[14px] font-medium text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                    Danh mục
                  </label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] font-medium text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                    Giá bán (VNĐ)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="85000"
                    className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 text-[14px] font-semibold text-slate-900 tabular-nums focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  URL hình ảnh món ăn (tùy chọn)
                </label>
                <input
                  type="url"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 text-[13px] text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Mô tả món ăn
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Mô tả thành phần, khẩu phần..."
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] p-3 text-[13px] text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Trạng thái phục vụ
                </label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as 'AVAILABLE' | 'UNAVAILABLE')}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] font-medium text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                >
                  <option value="AVAILABLE">Đang phục vụ (Còn món)</option>
                  <option value="UNAVAILABLE">Tạm ngưng (Hết món)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
                >
                  {savingProduct && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editingProduct ? 'Lưu thay đổi' : 'Tạo món ăn'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BOM Recipe Modal */}
      {activeBomProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[560px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900">
                  Định lượng công thức (BOM)
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  Món: <strong className="text-slate-900">{activeBomProduct.name}</strong> — tự động
                  trừ kho khi hoàn tất đơn
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBomProduct(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Existing Recipe List */}
            <div className="mb-4 max-h-[240px] divide-y divide-[#E2E8F0] overflow-y-auto rounded-lg border border-[#E2E8F0]">
              {!activeBomProduct.recipes?.length ? (
                <div className="p-6 text-center text-[13px] text-[#64748B]">
                  Món này chưa có nguyên liệu định lượng nào.
                </div>
              ) : (
                activeBomProduct.recipes.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {r.ingredient?.name ?? r.ingredientId}
                      </div>
                      <div className="text-[12px] text-[#64748B]">
                        Định mức mỗi phần:{' '}
                        <strong className="text-[#2E6F40] tabular-nums">
                          {Number(r.quantity)} {r.ingredient?.unit ?? ''}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingBom}
                      onClick={() => void handleDeleteBom(r.id)}
                      className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                      aria-label="Xóa nguyên liệu"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Upsert Recipe Row */}
            <form
              onSubmit={(e) => void handleAddBom(e)}
              className="space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] p-4"
            >
              <div className="text-[13px] font-semibold text-slate-900">
                Thêm / Cập nhật nguyên liệu định lượng
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select
                  value={bomIngredientId}
                  onChange={(e) => setBomIngredientId(e.target.value)}
                  className="h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-slate-900 sm:col-span-2 focus:border-[#2E6F40] focus:outline-none"
                >
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} ({ing.unit} · tồn {Number(ing.stockQuantity)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={bomQty}
                  onChange={(e) => setBomQty(e.target.value)}
                  placeholder="SL (VD: 0.2)"
                  className="h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] font-semibold text-slate-900 tabular-nums focus:border-[#2E6F40] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingBom}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2E6F40] text-[13px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
              >
                {savingBom && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Lưu vào công thức BOM</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Category CRUD Modal (ADMIN) */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="flex max-h-[86vh] w-full max-w-[560px] flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-[16px] font-semibold text-slate-900">
                  Quản lý danh mục thực đơn
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  Thêm mới, đổi tên hoặc xóa danh mục chưa có món ăn ({categories.length} danh mục)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Add Category Form */}
            <form
              onSubmit={(e) => void handleCreateCategory(e)}
              className="mb-4 space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] p-3.5"
            >
              <div className="text-[13px] font-semibold text-slate-900">Thêm danh mục mới</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Tên danh mục (VD: Tráng miệng)"
                  className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-slate-900 focus:border-[#2E6F40] focus:outline-none"
                />
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Mô tả ngắn (tùy chọn)"
                  className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] text-slate-900 focus:border-[#2E6F40] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingCat}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2E6F40] px-3.5 text-[12px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
              >
                {savingCat ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Thêm danh mục</span>
              </button>
            </form>

            {/* Category List */}
            <div className="flex-1 divide-y divide-[#E2E8F0] overflow-y-auto rounded-lg border border-[#E2E8F0]">
              {categories.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-[#64748B]">
                  Chưa có danh mục nào.
                </div>
              ) : (
                categories.map((cat) => {
                  const isEditing = editingCatId === cat.id;
                  const isConfirmDel = confirmDeleteCatId === cat.id;
                  const productCount = cat._count?.products ?? 0;

                  return (
                    <div key={cat.id} className="p-3">
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={editingCatName}
                              onChange={(e) => setEditingCatName(e.target.value)}
                              className="h-9 rounded-lg border border-[#2E6F40] bg-white px-3 text-[13px] font-semibold text-slate-900 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={editingCatDesc}
                              onChange={(e) => setEditingCatDesc(e.target.value)}
                              placeholder="Mô tả"
                              className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] text-slate-900 focus:border-[#2E6F40] focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => setEditingCatId(null)}
                              className="rounded-lg border border-[#E2E8F0] px-3 py-1 text-[12px] font-medium text-slate-700 cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => void handleUpdateCategory(cat.id)}
                              className="rounded-lg bg-[#2E6F40] px-3 py-1 text-[12px] font-semibold text-white hover:bg-[#245833] cursor-pointer"
                            >
                              Lưu
                            </button>
                          </div>
                        </div>
                      ) : isConfirmDel ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-red-700">
                            Xóa danh mục &ldquo;{cat.name}&rdquo;?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => setConfirmDeleteCatId(null)}
                              className="rounded-lg border border-[#E2E8F0] px-3 py-1 text-[12px] font-medium text-slate-700 cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => void handleDeleteCategory(cat)}
                              className="rounded-lg bg-red-600 px-3 py-1 text-[12px] font-semibold text-white hover:bg-red-700 cursor-pointer"
                            >
                              Xóa
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-semibold text-slate-900">
                                {cat.name}
                              </span>
                              <span className="rounded-full bg-[#F5F7F6] px-2 py-0.5 text-[11px] font-semibold text-[#64748B] tabular-nums">
                                {productCount} món
                              </span>
                            </div>
                            {cat.description && (
                              <div className="truncate text-[12px] text-[#64748B]">
                                {cat.description}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setEditingCatName(cat.name);
                                setEditingCatDesc(cat.description ?? '');
                                setConfirmDeleteCatId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[12px] font-medium text-slate-700 hover:border-[#2E6F40] hover:text-[#2E6F40] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Đổi tên</span>
                            </button>
                            <button
                              type="button"
                              disabled={productCount > 0}
                              title={
                                productCount > 0
                                  ? 'Không thể xóa danh mục đang chứa món ăn'
                                  : 'Xóa danh mục'
                              }
                              onClick={() => setConfirmDeleteCatId(cat.id)}
                              className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Import Stock Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[440px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-[16px] font-semibold text-slate-900">Nhập kho nguyên liệu</h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleImportStock(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Nguyên liệu
                </label>
                <select
                  value={invIngId}
                  onChange={(e) => setInvIngId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] font-medium text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                >
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} ({ing.unit} · tồn {Number(ing.stockQuantity)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                    Số lượng nhập
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={invQty}
                    onChange={(e) => setInvQty(e.target.value)}
                    placeholder="VD: 10"
                    className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[14px] font-semibold text-slate-900 tabular-nums focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                    Đơn giá nhập (VNĐ)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={invPrice}
                    onChange={(e) => setInvPrice(e.target.value)}
                    placeholder="Tùy chọn"
                    className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[14px] font-semibold text-slate-900 tabular-nums focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Ghi chú / Nhà cung cấp
                </label>
                <input
                  type="text"
                  value={invNote}
                  onChange={(e) => setInvNote(e.target.value)}
                  placeholder="VD: Nhập đầu ngày"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingInv}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2E6F40] text-[13px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
              >
                {savingInv && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Xác nhận nhập kho</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Stocktake Adjust Modal */}
      {adjustModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-[440px] rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-[16px] font-semibold text-slate-900">
                Kiểm kê / Điều chỉnh tồn kho
              </h3>
              <button
                type="button"
                onClick={() => setAdjustModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleAdjustStock(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Nguyên liệu cần kiểm kê
                </label>
                <select
                  value={invIngId}
                  onChange={(e) => setInvIngId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] font-medium text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                >
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} ({ing.unit})
                    </option>
                  ))}
                </select>
              </div>
              {selectedAdjustIng && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3.5 py-2.5 text-[13px] text-slate-700">
                  Tồn sổ sách hiện tại:{' '}
                  <strong className="text-slate-900 tabular-nums">
                    {Number(selectedAdjustIng.stockQuantity)} {selectedAdjustIng.unit}
                  </strong>
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Tồn thực tế đếm được
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={invQty}
                  onChange={(e) => setInvQty(e.target.value)}
                  placeholder="Nhập số lượng thực tế"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[14px] font-semibold text-slate-900 tabular-nums focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Lý do điều chỉnh
                </label>
                <input
                  type="text"
                  value={invNote}
                  onChange={(e) => setInvNote(e.target.value)}
                  placeholder="VD: Hao hụt chế biến, Kiểm kê cuối ngày"
                  className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7F6] px-3 text-[13px] text-slate-900 focus:border-[#2E6F40] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingInv}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2E6F40] text-[13px] font-semibold text-white hover:bg-[#245833] disabled:opacity-60 cursor-pointer"
              >
                {savingInv && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Lưu kết quả kiểm kê</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
