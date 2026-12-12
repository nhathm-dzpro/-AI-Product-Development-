import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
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
  const [activeTab, setActiveTab] = useState<ActiveTab>('menu');

  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [ingredients, setIngredients] = useState<BackendIngredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'UNAVAILABLE'>('ALL');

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
    const map = new Map<string, string>();
    for (const p of products) {
      if (p.category) map.set(p.category.id, p.category.name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [categories, products]);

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

  const activeBomProduct = useMemo(
    () => (bomProduct ? products.find((p) => p.id === bomProduct.id) ?? bomProduct : null),
    [bomProduct, products]
  );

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
    <div className="space-y-5">
      {/* Top Tabs & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`rounded-xl px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'menu'
                ? 'bg-[#E85D2A] text-white'
                : 'bg-[#F8FAFC] text-[#334155] hover:bg-slate-100'
            }`}
          >
            Thực đơn &amp; Định lượng BOM ({products.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`rounded-xl px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-[#E85D2A] text-white'
                  : 'bg-[#F8FAFC] text-[#334155] hover:bg-slate-100'
              }`}
            >
              Kho nguyên liệu ({ingredients.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          {isAdmin && activeTab === 'menu' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingCatId(null);
                  setConfirmDeleteCatId(null);
                  setNewCatName('');
                  setNewCatDesc('');
                  setCatModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E85D2A] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#E85D2A] hover:bg-[#FFF8F5] cursor-pointer"
              >
                <FolderCog className="h-4 w-4" />
                <span>Quản lý danh mục</span>
              </button>
              <button
                type="button"
                onClick={openCreateProduct}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85D2A] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#C9491B] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm món mới</span>
              </button>
            </>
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85D2A] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#C9491B] cursor-pointer"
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E85D2A] bg-white px-4 py-2 text-[13px] font-semibold text-[#E85D2A] hover:bg-[#FFF8F5] cursor-pointer"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>Kiểm kê / Điều chỉnh</span>
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="text-current opacity-60 hover:opacity-100 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* TAB 1: MENU & BOM TABLE */}
      {activeTab === 'menu' ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white">
          {/* Filter Row */}
          <div className="flex flex-wrap items-center gap-3 border-b border-[#E2E8F0] p-4">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên món, danh mục..."
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[13px] font-semibold text-[#334155] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
            >
              <option value="ALL">Tất cả danh mục</option>
              {availableCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | 'AVAILABLE' | 'UNAVAILABLE')
              }
              className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[13px] font-semibold text-[#334155] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="AVAILABLE">Đang phục vụ (Còn món)</option>
              <option value="UNAVAILABLE">Tạm ngưng (Hết món)</option>
            </select>
          </div>

          {loading && products.length === 0 ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#E85D2A]" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Món ăn</th>
                    <th className="px-5 py-3">Danh mục</th>
                    <th className="px-5 py-3 text-right">Giá bán</th>
                    <th className="px-5 py-3">Định lượng BOM</th>
                    <th className="px-5 py-3">Trạng thái</th>
                    {isAdmin && <th className="px-5 py-3 text-right">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 6 : 5} className="px-5 py-10 text-center text-[#64748B]">
                        Không tìm thấy món ăn phù hợp.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const recipeCount = p.recipes?.length ?? 0;
                      const recipePreview = (p.recipes ?? [])
                        .slice(0, 2)
                        .map(
                          (r) =>
                            `${r.ingredient?.name ?? 'NL'} (${Number(r.quantity)}${
                              r.ingredient?.unit ?? ''
                            })`
                        )
                        .join(', ');

                      return (
                        <tr key={p.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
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
                                <div className="font-bold text-[#0F172A]">{p.name}</div>
                                {p.description && (
                                  <div className="max-w-[280px] truncate text-[12px] text-[#64748B]">
                                    {p.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-medium text-[#334155]">
                            {p.category?.name ?? '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold text-[#0F172A]">
                            {formatVND(p.sellingPrice)}
                          </td>
                          <td className="px-5 py-3.5">
                            {recipeCount > 0 ? (
                              <div>
                                <span className="inline-flex rounded-full bg-[#FFF1EB] px-2.5 py-0.5 text-[12px] font-semibold text-[#C9491B]">
                                  {recipeCount} nguyên liệu
                                </span>
                                <div className="mt-0.5 max-w-[240px] truncate text-[12px] text-[#64748B]">
                                  {recipePreview}
                                  {recipeCount > 2 ? '...' : ''}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[12px] text-[#94A3B8]">Chưa gắn BOM</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <button
                              type="button"
                              disabled={!isAdmin}
                              onClick={() => void handleToggleStatus(p)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold ${
                                p.status === 'AVAILABLE'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                              } ${isAdmin ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  p.status === 'AVAILABLE' ? 'bg-emerald-500' : 'bg-slate-400'
                                }`}
                              />
                              {p.status === 'AVAILABLE' ? 'Còn món' : 'Hết món'}
                            </button>
                          </td>
                          {isAdmin && (
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBomProduct(p);
                                    setBomQty('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
                                >
                                  <Layers className="h-3.5 w-3.5" />
                                  <span>BOM</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  <span>Sửa</span>
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: INVENTORY TABLE (ADMIN) */
        <div className="rounded-2xl border border-[#E2E8F0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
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
                  <tr key={ing.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5 font-bold text-[#0F172A]">{ing.name}</td>
                    <td className="px-5 py-3.5 text-[#334155]">{ing.unit}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-[#0F172A]">
                      {Number(ing.stockQuantity)} {ing.unit}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[#64748B]">
                      {Number(ing.minimumStock)} {ing.unit}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#334155]">
                      {formatVND(ing.currentPrice)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                          ing.stockStatus === 'out_of_stock'
                            ? 'bg-red-50 text-red-700'
                            : ing.stockStatus === 'low_stock'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {ing.stockStatus === 'out_of_stock'
                          ? 'Hết hàng'
                          : ing.stockStatus === 'low_stock'
                            ? 'Sắp hết'
                            : 'Đủ hàng'}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-[520px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <h3 className="text-[18px] font-bold text-[#0F172A]">
                {editingProduct ? 'Chỉnh sửa món ăn' : 'Thêm món ăn mới'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveProduct(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Tên món ăn
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="VD: Combo Lẩu Thái Hải Sản"
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] font-medium text-[#0F172A] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                    Danh mục
                  </label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[14px] font-medium text-[#0F172A] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                    Giá bán (VNĐ)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="150000"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] font-semibold text-[#0F172A] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  URL hình ảnh món ăn (tùy chọn)
                </label>
                <input
                  type="url"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[14px] text-[#0F172A] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Mô tả món ăn
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Mô tả thành phần, khẩu phần..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[14px] text-[#0F172A] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Trạng thái phục vụ
                </label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as 'AVAILABLE' | 'UNAVAILABLE')}
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[14px] font-medium text-[#0F172A] focus:border-[#E85D2A] focus:bg-white focus:outline-none"
                >
                  <option value="AVAILABLE">Đang phục vụ (Còn món)</option>
                  <option value="UNAVAILABLE">Tạm ngưng (Hết món)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-[13px] font-semibold text-[#334155] hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E85D2A] px-5 py-2.5 text-[14px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-[580px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <div>
                <h3 className="text-[18px] font-bold text-[#0F172A]">
                  Định lượng công thức (BOM)
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  Món: <strong className="text-[#0F172A]">{activeBomProduct.name}</strong> — tự động
                  trừ kho khi hoàn tất đơn
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBomProduct(null)}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Existing Recipe List */}
            <div className="mb-5 max-h-[260px] divide-y divide-[#E2E8F0] overflow-y-auto rounded-xl border border-[#E2E8F0]">
              {!activeBomProduct.recipes?.length ? (
                <div className="p-6 text-center text-[13px] text-[#64748B]">
                  Món này chưa có nguyên liệu định lượng nào.
                </div>
              ) : (
                activeBomProduct.recipes.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                  >
                    <div>
                      <div className="font-semibold text-[#0F172A]">
                        {r.ingredient?.name ?? r.ingredientId}
                      </div>
                      <div className="text-[12px] text-[#64748B]">
                        Định mức mỗi phần:{' '}
                        <strong className="text-[#E85D2A]">
                          {Number(r.quantity)} {r.ingredient?.unit ?? ''}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingBom}
                      onClick={() => void handleDeleteBom(r.id)}
                      className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100 cursor-pointer"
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
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
            >
              <div className="text-[13px] font-bold text-[#0F172A]">
                Thêm / Cập nhật nguyên liệu định lượng
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={bomIngredientId}
                  onChange={(e) => setBomIngredientId(e.target.value)}
                  className="h-11 rounded-xl border border-[#E2E8F0] bg-white px-3 text-[13px] font-medium text-[#0F172A] sm:col-span-2 focus:border-[#E85D2A] focus:outline-none"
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
                  className="h-11 rounded-xl border border-[#E2E8F0] bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:border-[#E85D2A] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingBom}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#E85D2A] text-[13px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
              >
                {savingBom && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Lưu vào công thức BOM</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Import Stock Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-[460px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <h3 className="text-[18px] font-bold text-[#0F172A]">Nhập kho nguyên liệu</h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleImportStock(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Nguyên liệu
                </label>
                <select
                  value={invIngId}
                  onChange={(e) => setInvIngId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[14px] font-medium text-[#0F172A]"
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
                  <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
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
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] font-semibold text-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                    Đơn giá nhập (VNĐ)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={invPrice}
                    onChange={(e) => setInvPrice(e.target.value)}
                    placeholder="Tùy chọn"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] font-semibold text-[#0F172A]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Ghi chú / Nhà cung cấp
                </label>
                <input
                  type="text"
                  value={invNote}
                  onChange={(e) => setInvNote(e.target.value)}
                  placeholder="VD: Nhập đầu ngày"
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[14px] text-[#0F172A]"
                />
              </div>
              <button
                type="submit"
                disabled={savingInv}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#E85D2A] text-[14px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
              >
                {savingInv && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Xác nhận nhập kho</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Category CRUD Modal (ADMIN) */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[86vh] w-full max-w-[580px] flex-col rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <div>
                <h3 className="text-[18px] font-bold text-[#0F172A]">Quản lý danh mục thực đơn</h3>
                <p className="text-[12px] text-[#64748B]">
                  Thêm mới, đổi tên hoặc xóa danh mục chưa có món ăn ({categories.length} danh mục)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Add Category Form */}
            <form
              onSubmit={(e) => void handleCreateCategory(e)}
              className="mb-4 space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
            >
              <div className="text-[13px] font-bold text-[#0F172A]">Thêm danh mục mới</div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Tên danh mục (VD: Tráng miệng)"
                  className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-[14px] font-medium text-[#0F172A] focus:border-[#E85D2A] focus:outline-none"
                />
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Mô tả ngắn (tùy chọn)"
                  className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-[14px] text-[#0F172A] focus:border-[#E85D2A] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingCat}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#E85D2A] px-4 text-[13px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
              >
                {savingCat ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                <span>Thêm danh mục</span>
              </button>
            </form>

            {/* Category List */}
            <div className="flex-1 divide-y divide-[#E2E8F0] overflow-y-auto rounded-xl border border-[#E2E8F0]">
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
                    <div key={cat.id} className="p-3.5">
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={editingCatName}
                              onChange={(e) => setEditingCatName(e.target.value)}
                              className="h-9 rounded-lg border border-[#E85D2A] bg-white px-3 text-[13px] font-semibold text-[#0F172A] focus:outline-none"
                            />
                            <input
                              type="text"
                              value={editingCatDesc}
                              onChange={(e) => setEditingCatDesc(e.target.value)}
                              placeholder="Mô tả"
                              className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] text-[#0F172A] focus:border-[#E85D2A] focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => setEditingCatId(null)}
                              className="rounded-lg border border-[#E2E8F0] px-3 py-1 text-[12px] font-semibold text-[#334155] cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => void handleUpdateCategory(cat.id)}
                              className="rounded-lg bg-[#E85D2A] px-3 py-1 text-[12px] font-bold text-white hover:bg-[#C9491B] cursor-pointer"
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
                              className="rounded-lg border border-[#E2E8F0] px-3 py-1 text-[12px] font-semibold text-[#334155] cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={savingCat}
                              onClick={() => void handleDeleteCategory(cat)}
                              className="rounded-lg bg-red-600 px-3 py-1 text-[12px] font-bold text-white hover:bg-red-700 cursor-pointer"
                            >
                              Xóa
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-[14px] font-bold text-[#0F172A]">
                                {cat.name}
                              </span>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#64748B]">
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
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#334155] hover:border-[#E85D2A] hover:text-[#E85D2A] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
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

      {/* Stocktake Adjust Modal */}
      {adjustModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-[460px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <h3 className="text-[18px] font-bold text-[#0F172A]">Kiểm kê / Điều chỉnh tồn kho</h3>
              <button
                type="button"
                onClick={() => setAdjustModalOpen(false)}
                className="rounded-full border border-[#E2E8F0] p-1.5 text-[#334155] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleAdjustStock(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Nguyên liệu cần kiểm kê
                </label>
                <select
                  value={invIngId}
                  onChange={(e) => setInvIngId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[14px] font-medium text-[#0F172A]"
                >
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} ({ing.unit})
                    </option>
                  ))}
                </select>
              </div>
              {selectedAdjustIng && (
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-2.5 text-[13px] text-[#334155]">
                  Tồn sổ sách hiện tại:{' '}
                  <strong className="text-[#0F172A]">
                    {Number(selectedAdjustIng.stockQuantity)} {selectedAdjustIng.unit}
                  </strong>
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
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
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[15px] font-semibold text-[#0F172A]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-semibold text-[#334155]">
                  Lý do điều chỉnh
                </label>
                <input
                  type="text"
                  value={invNote}
                  onChange={(e) => setInvNote(e.target.value)}
                  placeholder="VD: Hao hụt chế biến, Kiểm kê cuối ngày"
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-[14px] text-[#0F172A]"
                />
              </div>
              <button
                type="submit"
                disabled={savingInv}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#E85D2A] text-[14px] font-bold text-white hover:bg-[#C9491B] disabled:opacity-60 cursor-pointer"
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
