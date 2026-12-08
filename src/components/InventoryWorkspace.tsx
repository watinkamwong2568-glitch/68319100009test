import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  History,
  LogOut,
  Menu,
  Package,
  Pencil,
  Plus,
  QrCode,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  createProduct,
  deleteProduct,
  fetchStoreInventory,
  inviteStaffByEmail,
  mapMemberRow,
  mapMovementRow,
  mapProductRow,
  ProductInput,
  recordStockMovement,
  removeMember,
  revokeInvite,
  seedSampleProducts,
  updateMemberRole,
  updateProductDetails,
  updateStoreName,
  WorkspaceResolution,
} from '../lib/inventoryService';
import {
  getStockStatus,
  MemberRole,
  MovementType,
  Product,
  PRODUCT_CATEGORIES,
  StockMovement,
  StoreInvite,
  StoreMember,
} from '../types/inventory';
import { BarcodeScannerView } from './BarcodeScannerView';
import { MovementHistoryView } from './MovementHistoryView';
import { LowStockAlertsView } from './LowStockAlertsView';
import { TeamSettingsView } from './TeamSettingsView';
import { ProductFormModal } from './ProductFormModal';
import { StockMovementModal } from './StockMovementModal';
import { BarcodeLabelModal } from './BarcodeLabelModal';

type NavTab = 'inventory' | 'scanner' | 'movements' | 'alerts' | 'settings';

interface InventoryWorkspaceProps {
  workspace: WorkspaceResolution;
  onSwitchStore: (storeId: string) => Promise<void>;
  onRefreshWorkspace: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function InventoryWorkspace({
  workspace,
  onSwitchStore,
  onRefreshWorkspace,
  onSignOut,
}: InventoryWorkspaceProps) {
  const { store, membership, availableStores } = workspace;
  const isAdmin = membership.role === 'admin';

  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Supabase state
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [members, setMembers] = useState<StoreMember[]>([]);
  const [invites, setInvites] = useState<StoreInvite[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingMovements, setLoadingMovements] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Inventory filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'out' | 'normal'>('all');

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState<string | undefined>(undefined);
  const [movementModalState, setMovementModalState] = useState<{
    open: boolean;
    product: Product | null;
    type: MovementType;
  }>({ open: false, product: null, type: 'in' });
  const [labelProduct, setLabelProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [asyncError, setAsyncError] = useState<string>('');

  const loadAll = useCallback(async () => {
    setLoadingProducts(true);
    setLoadingMovements(true);
    try {
      const data = await fetchStoreInventory(store.id);
      setProducts(data.products);
      setMovements(data.movements);
      setMembers(data.members);
      setInvites(data.invites);
      setLastSyncedAt(new Date());
    } catch (err) {
      setAsyncError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลคลังสินค้าได้');
    } finally {
      setLoadingProducts(false);
      setLoadingMovements(false);
    }
  }, [store.id]);

  // Initial load + Supabase Realtime subscription
  useEffect(() => {
    void loadAll();

    const channel = supabase
      .channel(`store-realtime-${store.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'products',
          filter: `store_id=eq.${store.id}`,
        },
        (payload) => {
          setLastSyncedAt(new Date());
          if (payload.eventType === 'INSERT') {
            const next = mapProductRow(payload.new as never);
            setProducts((prev) =>
              prev.some((p) => p.id === next.id) ? prev : [next, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapProductRow(payload.new as never);
            setProducts((prev) => {
              const without = prev.filter((p) => p.id !== updated.id);
              return [updated, ...without];
            });
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setProducts((prev) => prev.filter((p) => p.id !== oldId));
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'stock_movements',
          filter: `store_id=eq.${store.id}`,
        },
        (payload) => {
          setLastSyncedAt(new Date());
          const next = mapMovementRow(payload.new as never);
          setMovements((prev) =>
            prev.some((m) => m.id === next.id) ? prev : [next, ...prev].slice(0, 100)
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'store_members',
          filter: `store_id=eq.${store.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const next = mapMemberRow(payload.new as never);
            setMembers((prev) =>
              prev.some((m) => m.uid === next.uid) ? prev : [...prev, next]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapMemberRow(payload.new as never);
            setMembers((prev) =>
              prev.map((m) => (m.uid === updated.uid ? updated : m))
            );
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setMembers((prev) => prev.filter((m) => m.id !== oldId));
            }
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [store.id, loadAll]);

  // Derived metrics
  const metrics = useMemo(() => {
    let totalUnits = 0;
    let totalCostValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const p of products) {
      totalUnits += p.quantity;
      totalCostValue += p.quantity * p.costPrice;
      const st = getStockStatus(p.quantity, p.minStock);
      if (st === 'out') outOfStockCount++;
      else if (st === 'low') lowStockCount++;
    }

    const todayKey = new Date().toISOString().slice(0, 10);
    let todayMovementsCount = 0;
    for (const m of movements) {
      if (m.createdAt && m.createdAt.slice(0, 10) === todayKey) {
        todayMovementsCount++;
      }
    }

    return {
      totalSkus: products.length,
      totalUnits,
      totalCostValue,
      lowStockCount,
      outOfStockCount,
      alertTotal: lowStockCount + outOfStockCount,
      todayMovementsCount,
    };
  }, [products, movements]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      const st = getStockStatus(p.quantity, p.minStock);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q)
      );
    });
  }, [products, searchTerm, categoryFilter, statusFilter]);

  const actor = {
    uid: membership.uid,
    displayName: membership.displayName,
  };

  // Handlers
  const handleSaveProduct = async (input: ProductInput) => {
    if (editingProduct) {
      await updateProductDetails(store.id, editingProduct, input, actor);
    } else {
      await createProduct(store.id, input, actor);
    }
    await loadAll();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProduct(store.id, deleteTarget.id);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setAsyncError(err instanceof Error ? err.message : 'ไม่สามารถลบสินค้าได้');
      setDeleteTarget(null);
    }
  };

  const handleRecordMovement = async (params: {
    product: Product;
    type: MovementType;
    amount: number;
    reason: string;
    note: string;
  }) => {
    await recordStockMovement({
      storeId: store.id,
      productId: params.product.id,
      type: params.type,
      quantityAmount: params.amount,
      reason: params.reason,
      note: params.note,
      actor,
    });
    await loadAll();
  };

  const handleSeedSamples = async () => {
    setSeeding(true);
    setAsyncError('');
    try {
      await seedSampleProducts(store.id, actor);
      await loadAll();
    } catch (err) {
      setAsyncError(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มสินค้าตัวอย่างได้');
    } finally {
      setSeeding(false);
    }
  };

  const navItems: { id: NavTab; label: string; icon: typeof Boxes; badge?: number }[] = [
    { id: 'inventory', label: 'คลังสินค้าทั้งหมด', icon: Boxes },
    { id: 'scanner', label: 'สแกน Barcode / QR', icon: QrCode },
    { id: 'movements', label: 'ประวัติรับเข้า-เบิกจ่าย', icon: History },
    {
      id: 'alerts',
      label: 'แจ้งเตือนสินค้าใกล้หมด',
      icon: AlertTriangle,
      badge: metrics.alertTotal > 0 ? metrics.alertTotal : undefined,
    },
    { id: 'settings', label: 'ทีมงานและตั้งค่าคลัง', icon: Settings },
  ];

  const pageTitles: Record<NavTab, string> = {
    inventory: 'ภาพรวมและรายการสินค้าคงเหลือ',
    scanner: 'สแกน Barcode / QR Code',
    movements: 'ประวัติรับเข้าและเบิกจ่ายสินค้า',
    alerts: 'สินค้าใกล้หมดและแผนสั่งซื้อ',
    settings: 'จัดการทีมงานและคลังสินค้า',
  };

  const openAddProductModal = (barcode?: string) => {
    setEditingProduct(null);
    setPrefillBarcode(barcode);
    setProductModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            StockFlow Retail
          </span>
        </div>

        <div className="px-4 py-4 border-b border-slate-100">
          <div className="text-xs font-medium text-slate-400 mb-1">คลังสินค้าที่ใช้งาน</div>
          <div className="text-sm font-semibold text-slate-900 truncate">{store.name}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {isAdmin ? 'ผู้ดูแลคลัง (Admin)' : 'พนักงานคลัง (Staff)'}
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-amber-300' : 'text-red-700 font-semibold'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs text-slate-500">
            <div className="font-medium text-slate-800 truncate">{membership.displayName}</div>
            <div className="font-mono truncate text-[11px]">{membership.email}</div>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-base font-bold text-slate-900">
                StockFlow Retail
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white font-medium'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="font-mono text-xs tabular-nums text-red-600 font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">{store.name}</span>
                <span aria-hidden="true">/</span>
                <span className="truncate text-slate-700 font-medium">
                  {pageTitles[activeTab]}
                </span>
              </div>
              {lastSyncedAt && (
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  ซิงค์ Real-time ล่าสุด {lastSyncedAt.toLocaleTimeString('th-TH')}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:inline">สแกน Barcode/QR</span>
              <span className="sm:hidden">สแกน</span>
            </button>
            <button
              type="button"
              onClick={() => openAddProductModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มสินค้า</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {asyncError && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-xs text-red-700">
              <span>{asyncError}</span>
              <button
                type="button"
                onClick={() => setAsyncError('')}
                className="font-medium underline cursor-pointer"
              >
                ปิด
              </button>
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">รายการสินค้าทั้งหมด</div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {metrics.totalSkus.toLocaleString('th-TH')}
                    <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                      SKU ({metrics.totalUnits.toLocaleString('th-TH')} หน่วย)
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">มูลค่าต้นทุนคงคลัง</div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                    ฿{metrics.totalCostValue.toLocaleString('th-TH', { maximumFractionDigits: 0 })}
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">ใกล้หมด / หมดสต็อก</div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span
                      className={`text-2xl font-bold font-mono tabular-nums ${
                        metrics.alertTotal > 0 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {metrics.alertTotal.toLocaleString('th-TH')}
                    </span>
                    <span className="text-xs text-slate-500">
                      ({metrics.outOfStockCount} หมด · {metrics.lowStockCount} ใกล้หมด)
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500">ความเคลื่อนไหววันนี้</div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {metrics.todayMovementsCount.toLocaleString('th-TH')}
                    <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                      รายการ
                    </span>
                  </div>
                </div>
              </div>

              {metrics.alertTotal > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-sm text-amber-950">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      พบสินค้าต่ำกว่าจุดสั่งซื้อขั้นต่ำ{' '}
                      <strong className="font-mono tabular-nums">{metrics.alertTotal}</strong>{' '}
                      รายการ (หมดสต็อก {metrics.outOfStockCount} รายการ) — แนะนำวางแผนสั่งซื้อเพิ่มเติม
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('alerts')}
                    className="px-3.5 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ดูรายการสั่งซื้อ
                  </button>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                    {(
                      [
                        { id: 'all', label: `ทั้งหมด (${products.length})` },
                        { id: 'normal', label: 'ปกติ' },
                        { id: 'low', label: `ใกล้หมด (${metrics.lowStockCount})` },
                        { id: 'out', label: `หมดสต็อก (${metrics.outOfStockCount})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          statusFilter === tab.id
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="ค้นหาชื่อสินค้า, SKU, Barcode..."
                        className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 w-64 sm:w-72"
                      />
                    </div>

                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="all">ทุกหมวดหมู่</option>
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {loadingProducts ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="h-11 bg-slate-100 rounded animate-pulse" />
                    ))}
                  </div>
                ) : products.length === 0 ? (
                  <div className="py-16 px-6 text-center">
                    <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <h3 className="text-base font-semibold text-slate-900">
                      ยังไม่มีสินค้าในคลังสินค้านี้
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      เริ่มต้นด้วยการเพิ่มสินค้าชิ้นแรก หรือกดนำเข้าชุดข้อมูลตัวอย่างร้านค้าปลีก 8 รายการเพื่อทดลองใช้งานทันที
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => openAddProductModal()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        เพิ่มสินค้าชิ้นแรก
                      </button>
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={() => void handleSeedSamples()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {seeding ? 'กำลังเพิ่มข้อมูล...' : 'นำเข้าสินค้าตัวอย่าง (8 รายการ)'}
                      </button>
                    </div>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="py-12 px-6 text-center text-sm text-slate-500">
                    ไม่พบสินค้าที่ตรงกับเงื่อนไขการค้นหา
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                          <th className="py-3 px-4">สินค้า / รหัส Barcode</th>
                          <th className="py-3 px-4 whitespace-nowrap">หมวดหมู่ · ชั้นวาง</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">คงเหลือ</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">ขั้นต่ำ</th>
                          <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">ราคาขาย</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">จัดการสต็อก</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredProducts.map((p) => {
                          const status = getStockStatus(p.quantity, p.minStock);
                          return (
                            <tr
                              key={p.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-900">{p.name}</div>
                                <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 font-mono">
                                  <span>{p.sku}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{p.barcode}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                                <span>{p.category}</span>
                                <span aria-hidden="true" className="mx-1.5 text-slate-300">
                                  ·
                                </span>
                                <span className="text-slate-500">{p.location || '-'}</span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                {p.quantity.toLocaleString('th-TH')}{' '}
                                <span className="text-xs font-sans font-normal text-slate-500">
                                  {p.unit}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                                {p.minStock.toLocaleString('th-TH')}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                {status === 'out' && (
                                  <span className="text-xs font-semibold text-red-700">
                                    หมดสต็อก
                                  </span>
                                )}
                                {status === 'low' && (
                                  <span className="text-xs font-semibold text-amber-700">
                                    ใกล้หมด
                                  </span>
                                )}
                                {status === 'normal' && (
                                  <span className="text-xs font-medium text-emerald-700">
                                    ปกติ
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                ฿{p.sellPrice.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMovementModalState({ open: true, product: p, type: 'in' })
                                    }
                                    title="รับเข้าสินค้า"
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                                  >
                                    <ArrowDownLeft className="w-3.5 h-3.5" />
                                    รับเข้า
                                  </button>
                                  <button
                                    type="button"
                                    disabled={p.quantity === 0}
                                    onClick={() =>
                                      setMovementModalState({ open: true, product: p, type: 'out' })
                                    }
                                    title="เบิกจ่ายสินค้า"
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-md transition-colors cursor-pointer"
                                  >
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                    เบิกออก
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setLabelProduct(p)}
                                    title="ดูป้าย Barcode / QR Code"
                                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                  >
                                    <QrCode className="w-4 h-4" />
                                  </button>
                                  {isAdmin && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingProduct(p);
                                          setPrefillBarcode(undefined);
                                          setProductModalOpen(true);
                                        }}
                                        title="แก้ไขข้อมูลสินค้า"
                                        className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeleteTarget(p)}
                                        title="ลบสินค้า"
                                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'scanner' && (
            <BarcodeScannerView
              products={products}
              onQuickMovement={handleRecordMovement}
              onCreateFromBarcode={(code) => openAddProductModal(code)}
            />
          )}

          {activeTab === 'movements' && (
            <MovementHistoryView
              movements={movements}
              products={products}
              loading={loadingMovements}
              onOpenMovementModal={(product, type) =>
                setMovementModalState({ open: true, product, type })
              }
            />
          )}

          {activeTab === 'alerts' && (
            <LowStockAlertsView
              products={products}
              onQuickRestock={(product, type) =>
                setMovementModalState({ open: true, product, type })
              }
            />
          )}

          {activeTab === 'settings' && (
            <TeamSettingsView
              store={store}
              currentMember={membership}
              members={members}
              invites={invites}
              availableStores={availableStores}
              productCount={products.length}
              onUpdateStoreName={async (name) => {
                await updateStoreName(store.id, name);
                await onRefreshWorkspace();
              }}
              onSwitchStore={onSwitchStore}
              onInviteStaff={async (email: string, role: MemberRole) => {
                await inviteStaffByEmail(store.id, email, role, membership.uid);
                await loadAll();
              }}
              onRevokeInvite={async (inviteId: string) => {
                await revokeInvite(store.id, inviteId);
                await loadAll();
              }}
              onUpdateMemberRole={async (member: StoreMember, role: MemberRole) => {
                await updateMemberRole(store.id, member, role);
                await loadAll();
              }}
              onRemoveMember={async (uid: string) => {
                await removeMember(store.id, uid);
                await loadAll();
              }}
              onSeedSampleProducts={handleSeedSamples}
            />
          )}
        </main>
      </div>

      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        initialBarcode={prefillBarcode}
        onClose={() => setProductModalOpen(false)}
        onSubmit={handleSaveProduct}
      />

      <StockMovementModal
        open={movementModalState.open}
        product={movementModalState.product}
        initialType={movementModalState.type}
        onClose={() => setMovementModalState((s) => ({ ...s, open: false }))}
        onSubmit={handleRecordMovement}
      />

      <BarcodeLabelModal
        product={labelProduct}
        onClose={() => setLabelProduct(null)}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-2">
              ยืนยันการลบสินค้าออกจากคลัง
            </h3>
            <p className="text-sm text-slate-600 mb-5">
              ต้องการลบสินค้า <strong>{deleteTarget.name}</strong> ({deleteTarget.sku}) ออกจากรายการสินค้าหรือไม่? ประวัติการรับเข้า-เบิกจ่ายเดิมจะยังคงถูกเก็บไว้เพื่อการตรวจสอบ
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer"
              >
                ลบสินค้า
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
