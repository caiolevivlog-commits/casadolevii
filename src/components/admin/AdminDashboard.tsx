import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Clock,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Gift,
  History,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Package,
  PartyPopper,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  Trash2,
  XCircle,
} from 'lucide-react';
import { DEFAULT_SITE_SETTINGS, formatCurrencyBRL } from '../../lib/constants';
import {
  addAdminUserRecord,
  bootstrapInitialDatabase,
  cancelReservationAdmin,
  clearDemoProductsAdmin,
  deleteCategoryAdmin,
  deleteProductAdmin,
  importOfficialCatalogAdmin,
  markExpiredReservationsAdmin,
  removeAdminUserRecord,
  revertProductToAvailableAdmin,
  saveCategoryAdmin,
  subscribeAdminCategories,
  subscribeAdminProducts,
  subscribeAdminReceivedGifts,
  subscribeAdminReservations,
  subscribeAdminUsers,
  subscribeAuditLogs,
  subscribeSiteSettings,
  updateProductOrderAdmin,
  updateReceivedGiftPrivacyAdmin,
} from '../../lib/firestoreService';
import type {
  AdminUser,
  AuditLog,
  Category,
  Product,
  ReceivedGift,
  Reservation,
  SiteSettings,
} from '../../lib/types';
import { OFFICIAL_CATALOG_SEED } from '../../lib/officialCatalog';
import {
  formatRemainingTime,
  formatWhatsappLink,
  getEffectiveProductStatus,
} from '../../lib/validation';
import { LeviLogo } from '../LeviLogo';
import { AdminSettingsTab } from './AdminSettingsTab';
import { ConfirmReceivedModal } from './ConfirmReceivedModal';
import { ProductFormModal } from './ProductFormModal';

interface AdminDashboardProps {
  user: User;
  onSignOut: () => void;
  onBackToSite: () => void;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'reservations'
  | 'received'
  | 'categories'
  | 'settings'
  | 'security';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  onSignOut,
  onBackToSite,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [receivedGifts, setReceivedGifts] = useState<ReceivedGift[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const [toast, setToast] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [reservationFilter, setReservationFilter] = useState<'all' | 'active' | 'expired' | 'done'>(
    'active'
  );

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [receivingContext, setReceivingContext] = useState<{
    product: Product;
    defaultGiverName?: string;
    reservationId?: string | null;
  } | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<Product | null>(null);

  // Category quick form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  // Admin add form
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const actorUid = user.uid;
  const actorEmail = user.email || 'admin@casadolevi';

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    const unsubs = [
      subscribeAdminProducts(setProducts),
      subscribeAdminCategories(setCategories),
      subscribeAdminReservations(setReservations),
      subscribeAdminReceivedGifts(setReceivedGifts),
      subscribeAdminUsers(setAdmins),
      subscribeAuditLogs(setAuditLogs),
      subscribeSiteSettings(setSettings),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const nowMs = Date.now();

  const stats = useMemo(() => {
    const activeItems = products.filter((p) => p.status !== 'archived');
    let available = 0;
    let reserved = 0;
    let received = 0;
    for (const p of activeItems) {
      const eff = getEffectiveProductStatus(p, nowMs);
      if (eff === 'available') available += 1;
      else if (eff === 'reserved') reserved += 1;
      else if (eff === 'received') received += 1;
    }
    const total = activeItems.length;
    const percentage = total > 0 ? Math.round((received / total) * 100) : 0;
    const expiredActiveCount = reservations.filter(
      (r) => r.status === 'active' && r.expiresAt && r.expiresAt.toMillis() <= nowMs
    ).length;
    return { total, available, reserved, received, percentage, expiredActiveCount };
  }, [products, reservations, nowMs]);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.name, p.brand, p.model, p.status, categoryNameById.get(p.categoryId) || '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [products, productSearch, categoryNameById]);

  const filteredReservations = useMemo(() => {
    return reservations.filter((r) => {
      const isExpiredNow =
        r.status === 'expired' ||
        (r.status === 'active' && r.expiresAt && r.expiresAt.toMillis() <= nowMs);
      if (reservationFilter === 'active') return r.status === 'active' && !isExpiredNow;
      if (reservationFilter === 'expired') return isExpiredNow;
      if (reservationFilter === 'done') return r.status === 'confirmed' || r.status === 'cancelled';
      return true;
    });
  }, [reservations, reservationFilter, nowMs]);

  const handleBootstrap = async (includeDemoProducts: boolean) => {
    setBusyAction('bootstrap');
    try {
      await bootstrapInitialDatabase({ includeDemoProducts, actorUid, actorEmail });
      notify(
        includeDemoProducts
          ? 'Banco inicializado com 8 categorias, configurações e itens demonstrativos!'
          : 'Banco inicializado com as 8 categorias oficiais e configurações padrão!'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao inicializar banco.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportOfficialCatalog = async () => {
    setBusyAction('import_official');
    try {
      const result = await importOfficialCatalogAdmin({
        existingProducts: products,
        existingCategoryIds: categories.map((c) => c.id),
        actorUid,
        actorEmail,
      });
      const totalChanges =
        result.addedProducts +
        result.removedProducts +
        result.updatedReceived +
        result.addedCategories;
      if (totalChanges === 0) {
        notify(`O Firestore já está 100% sincronizado com os ${OFFICIAL_CATALOG_SEED.length} produtos oficiais!`);
      } else {
        const parts: string[] = [];
        if (result.addedProducts > 0) parts.push(`+${result.addedProducts} adicionado(s)`);
        if (result.removedProducts > 0) parts.push(`-${result.removedProducts} removido(s)`);
        if (result.updatedReceived > 0) parts.push(`${result.updatedReceived} marcado(s) como ganho(s)`);
        if (result.addedCategories > 0) parts.push(`+${result.addedCategories} categoria(s)`);
        notify(`Catálogo sincronizado no Firestore: ${parts.join(', ')}!`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao sincronizar catálogo oficial.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearDemos = async () => {
    setBusyAction('clear_demos');
    try {
      const count = await clearDemoProductsAdmin(products, actorUid, actorEmail);
      notify(
        count > 0
          ? `${count} item(ns) de demonstração removido(s)!`
          : 'Não há itens demonstrativos para remover.'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover itens de demonstração.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setBusyAction(product.id);
    try {
      await deleteProductAdmin(product, actorUid, actorEmail);
      setConfirmDeleteProduct(null);
      notify(`Produto "${product.name}" excluído.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao excluir produto.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSwapOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= filteredProducts.length) return;
    const a = filteredProducts[index];
    const b = filteredProducts[targetIdx];
    try {
      await Promise.all([
        updateProductOrderAdmin(a.id, b.displayOrder === a.displayOrder ? targetIdx + 1 : b.displayOrder),
        updateProductOrderAdmin(b.id, a.displayOrder === b.displayOrder ? index + 1 : a.displayOrder),
      ]);
      notify('Ordem de exibição atualizada.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao reordenar.');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setBusyAction('save_cat');
    try {
      await saveCategoryAdmin(
        {
          id: editingCatId || undefined,
          name: catName.trim(),
          description: catDesc.trim(),
          displayOrder: categories.length + 1,
          active: true,
        },
        actorUid,
        actorEmail
      );
      setCatName('');
      setCatDesc('');
      setEditingCatId(null);
      notify('Categoria salva com sucesso!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar categoria.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleGiftPublicName = async (gift: ReceivedGift) => {
    setBusyAction(gift.id);
    try {
      await updateReceivedGiftPrivacyAdmin({
        gift,
        giverName: gift.giverName,
        showGiverName: !gift.showGiverName,
        notes: gift.notes,
        actorUid,
        actorEmail,
      });
      notify(
        !gift.showGiverName
          ? `Nome de "${gift.giverName}" agora está visível publicamente.`
          : `Nome ocultado na página pública.`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao atualizar privacidade.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('add_admin');
    try {
      await addAdminUserRecord({
        uid: newAdminUid,
        email: newAdminEmail,
        displayName: newAdminName,
        actorUid,
        actorEmail,
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      notify('Novo administrador autorizado!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao adicionar administrador.');
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'overview', label: 'Visão Geral', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Produtos', icon: <Package className="w-4 h-4" />, count: products.length },
    {
      id: 'reservations',
      label: 'Reservas',
      icon: <Clock className="w-4 h-4" />,
      count: reservations.filter((r) => r.status === 'active').length,
    },
    {
      id: 'received',
      label: 'Recebidos',
      icon: <Gift className="w-4 h-4" />,
      count: receivedGifts.length,
    },
    {
      id: 'categories',
      label: 'Categorias',
      icon: <FolderKanban className="w-4 h-4" />,
      count: categories.length,
    },
    { id: 'settings', label: 'Configurações', icon: <Settings className="w-4 h-4" /> },
    { id: 'security', label: 'Admins & Log', icon: <Shield className="w-4 h-4" /> },
  ];

  const demoCount = products.filter((p) => p.isDemo).length;
  const officialSyncDiff = useMemo(() => {
    const officialIdSet = new Set(OFFICIAL_CATALOG_SEED.map((item) => item.id));
    const existingById = new Map<string, Product>();
    products.forEach((p) => existingById.set(p.id, p));

    const added = OFFICIAL_CATALOG_SEED.filter((item) => !existingById.has(item.id)).length;
    const removed = products.filter(
      (p) => p.id.startsWith('ml-') && !officialIdSet.has(p.id) && p.status !== 'reserved'
    ).length;
    const receivedUpdates = OFFICIAL_CATALOG_SEED.filter((item) => {
      const existing = existingById.get(item.id);
      return item.status === 'received' && existing && existing.status === 'available';
    }).length;

    return {
      added,
      removed,
      receivedUpdates,
      totalPending: added + removed + receivedUpdates,
    };
  }, [products]);

  return (
    <div className="min-h-screen bg-levi-vintage flex flex-col">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 bg-[#171923] text-[#FFFDF8] border-b border-[#FFFDF8]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <LeviLogo customLogoUrl={settings.customLogoUrl} size="sm" showWordmark={false} />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-sm sm:text-base text-[#FFBF27] truncate">
                Painel Casa do Levi
              </p>
              <p className="text-[11px] text-[#F5E9D5]/70 truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF8]/10 text-[#FFFDF8] text-xs font-semibold hover:bg-[#FFFDF8]/20 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ver site público</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F46B35] text-[#FFFDF8] text-xs font-bold hover:bg-[#dc5723] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#171923] text-[#FFFDF8] border border-[#FFBF27]/40 rounded-xl px-4 py-3 text-sm font-medium shadow-xl flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-[#FFBF27] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Navigation tabs */}
      <div className="bg-[#FFFDF8] border-b border-[#171923]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto py-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#171923] text-[#FFFDF8]'
                  : 'text-[#171923]/75 hover:bg-[#FAF3E6]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono tabular-nums opacity-75">({tab.count})</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* ================= OVERVIEW TAB ================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {officialSyncDiff.totalPending > 0 && (
              <div className="rounded-2xl bg-[#FFBF27]/25 border border-[#171923]/20 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-extrabold text-[#171923] flex items-center gap-2">
                    <Database className="w-5 h-5" />
                    Sincronizar catálogo oficial no Firestore ({officialSyncDiff.totalPending} atualização(ões))
                  </h2>
                  <p className="text-sm text-[#171923]/80">
                    Lista atual com {OFFICIAL_CATALOG_SEED.length} itens oficiais pronta para sincronizar
                    {officialSyncDiff.added > 0 ? ` (+${officialSyncDiff.added} novo(s)` : ' ('}
                    {officialSyncDiff.removed > 0 ? `${officialSyncDiff.added > 0 ? ', ' : ''}-${officialSyncDiff.removed} removido(s)` : ''}
                    {officialSyncDiff.receivedUpdates > 0
                      ? `${officialSyncDiff.added > 0 || officialSyncDiff.removed > 0 ? ', ' : ''}${officialSyncDiff.receivedUpdates} marcado(s) como ganho(s)`
                      : ''}
                    ). Clique ao lado para aplicar tudo de uma vez no Firestore.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyAction === 'import_official'}
                    onClick={handleImportOfficialCatalog}
                    className="px-5 py-3 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === 'import_official'
                      ? 'Sincronizando no Firestore...'
                      : `Sincronizar catálogo oficial (${OFFICIAL_CATALOG_SEED.length} itens)`}
                  </button>
                  {categories.length === 0 && (
                    <button
                      type="button"
                      disabled={busyAction === 'bootstrap'}
                      onClick={() => handleBootstrap(false)}
                      className="px-4 py-3 rounded-xl bg-[#FFFDF8] text-[#171923] border border-[#171923]/20 text-xs font-bold hover:bg-[#FAF3E6] cursor-pointer disabled:opacity-50"
                    >
                      Apenas 8 categorias + configs
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Ativos na lista', value: stats.total, color: 'text-[#171923]' },
                { label: 'Disponíveis', value: stats.available, color: 'text-[#171923]' },
                { label: 'Reservados agora', value: stats.reserved, color: 'text-[#F46B35]' },
                { label: 'Recebidos', value: stats.received, color: 'text-[#276C79]' },
                { label: 'Concluído', value: `${stats.percentage}%`, color: 'text-[#276C79]' },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-5"
                >
                  <p className="text-xs font-semibold text-[#171923]/60">{kpi.label}</p>
                  <p className={`mt-1 font-mono tabular-nums text-3xl font-bold ${kpi.color}`}>
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Quick actions */}
            <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-lg font-extrabold text-[#171923]">Ações rápidas</h3>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F46B35] text-[#FFFDF8] text-xs font-bold hover:bg-[#dc5723] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar novo presente
                </button>

                {stats.expiredActiveCount > 0 && (
                  <button
                    type="button"
                    disabled={busyAction === 'expire'}
                    onClick={async () => {
                      setBusyAction('expire');
                      const n = await markExpiredReservationsAdmin(
                        reservations,
                        products,
                        actorUid,
                        actorEmail
                      );
                      notify(`${n} reserva(s) expirada(s) liberada(s)!`);
                      setBusyAction(null);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold hover:bg-[#f0b018] cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Liberar {stats.expiredActiveCount} reserva(s) expirada(s)
                  </button>
                )}

                {demoCount > 0 && (
                  <button
                    type="button"
                    disabled={busyAction === 'clear_demos'}
                    onClick={handleClearDemos}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#171923]/20 text-[#171923] text-xs font-bold hover:bg-[#FAF3E6] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remover {demoCount} item(ns) de demonstração
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= PRODUCTS TAB ================= */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Buscar produto por nome, marca, categoria ou status..."
                className="flex-1 max-w-md px-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/15 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (categories.length === 0) {
                    notify('Inicialize as categorias na aba Visão Geral antes de cadastrar.');
                    setActiveTab('overview');
                    return;
                  }
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F46B35] text-[#FFFDF8] text-xs font-bold hover:bg-[#dc5723] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Cadastrar produto
              </button>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-10 text-center space-y-2">
                <p className="font-display font-bold text-lg text-[#171923]">
                  Nenhum produto cadastrado ainda
                </p>
                <p className="text-sm text-[#171923]/70">
                  Clique em “Cadastrar produto” para adicionar itens reais da Casa do Levi.
                </p>
              </div>
            ) : (
              <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl divide-y divide-[#171923]/10 overflow-hidden">
                {filteredProducts.map((product, index) => {
                  const eff = getEffectiveProductStatus(product, nowMs);
                  const activeRes =
                    eff === 'reserved' && product.activeReservationId
                      ? reservations.find((r) => r.id === product.activeReservationId)
                      : undefined;
                  return (
                    <div
                      key={product.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-16 h-12 rounded-lg bg-[#FAF3E6] border border-[#171923]/10 overflow-hidden shrink-0 flex items-center justify-center text-xs text-[#171923]/40">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center flex-wrap gap-x-2 text-xs text-[#171923]/60">
                            <span className="font-mono tabular-nums">#{product.displayOrder}</span>
                            <span>·</span>
                            <span className="text-[#276C79] font-semibold">
                              {categoryNameById.get(product.categoryId) || product.categoryId}
                            </span>
                            <span>·</span>
                            <span className="font-bold uppercase">
                              {eff === 'available'
                                ? 'Disponível'
                                : eff === 'reserved'
                                  ? 'Reservado'
                                  : eff === 'received'
                                    ? 'Já Ganhei'
                                    : 'Arquivado'}
                            </span>
                            {activeRes && (
                              <>
                                <span>·</span>
                                <span className="text-[#F46B35] font-bold">
                                  Por {activeRes.reserverName}
                                </span>
                              </>
                            )}
                            {product.isDemo && (
                              <>
                                <span>·</span>
                                <span className="text-[#F46B35] font-bold">DEMO</span>
                              </>
                            )}
                          </div>
                          <p className="font-display font-bold text-base text-[#171923] truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#171923]/70">
                            {[product.brand, product.model, formatCurrencyBRL(product.estimatedPrice)]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSwapOrder(index, -1)}
                          disabled={index === 0}
                          aria-label="Mover para cima"
                          className="p-2 rounded-lg border border-[#171923]/12 text-[#171923]/70 hover:bg-[#FAF3E6] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwapOrder(index, 1)}
                          disabled={index === filteredProducts.length - 1}
                          aria-label="Mover para baixo"
                          className="p-2 rounded-lg border border-[#171923]/12 text-[#171923]/70 hover:bg-[#FAF3E6] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        {eff !== 'received' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setReceivingContext({
                                product,
                                defaultGiverName: activeRes?.reserverName,
                                reservationId: activeRes?.id ?? null,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#276C79] text-[#FFFDF8] text-xs font-bold hover:bg-[#1e5560] cursor-pointer"
                          >
                            <PartyPopper className="w-3.5 h-3.5" />
                            Já ganhei!
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              await revertProductToAvailableAdmin(product, actorUid, actorEmail);
                              notify(`"${product.name}" voltou para DISPONÍVEL.`);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#276C79]/30 text-[#276C79] text-xs font-bold hover:bg-[#276C79]/10 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reverter
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(product);
                            setProductModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#FAF3E6] text-[#171923] text-xs font-bold hover:bg-[#FFBF27]/40 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProduct(product)}
                          aria-label={`Excluir ${product.name}`}
                          className="p-2 rounded-lg border border-[#F46B35]/25 text-[#F46B35] hover:bg-[#F46B35]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= RESERVATIONS TAB ================= */}
        {activeTab === 'reservations' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 bg-[#FFFDF8] p-1 rounded-xl border border-[#171923]/12">
                {(
                  [
                    ['active', 'Ativas'],
                    ['expired', 'Expiradas'],
                    ['done', 'Confirmadas / Canceladas'],
                    ['all', 'Todas'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setReservationFilter(val)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      reservationFilter === val
                        ? 'bg-[#171923] text-[#FFFDF8]'
                        : 'text-[#171923]/70 hover:bg-[#FAF3E6]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {stats.expiredActiveCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const n = await markExpiredReservationsAdmin(
                      reservations,
                      products,
                      actorUid,
                      actorEmail
                    );
                    notify(`${n} reserva(s) expirada(s) liberada(s)!`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Liberar expiradas ({stats.expiredActiveCount})
                </button>
              )}
            </div>

            {filteredReservations.length === 0 ? (
              <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-10 text-center text-sm text-[#171923]/70">
                Nenhuma reserva encontrada neste filtro.
              </div>
            ) : (
              <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl divide-y divide-[#171923]/10">
                {filteredReservations.map((res) => {
                  const expMs = res.expiresAt?.toMillis() ?? 0;
                  const isExpiredNow = res.status === 'expired' || (res.status === 'active' && expMs <= nowMs);
                  const linkedProduct = products.find((p) => p.id === res.productId);

                  return (
                    <div
                      key={res.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center flex-wrap gap-x-2 text-xs text-[#171923]/60">
                          <span className="font-bold uppercase text-[#F46B35]">
                            {isExpiredNow
                              ? 'Expirada'
                              : res.status === 'active'
                                ? `Ativa · ${formatRemainingTime(expMs, nowMs)}`
                                : res.status === 'confirmed'
                                  ? 'Confirmada (Recebido)'
                                  : 'Cancelada'}
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            Expira: {expMs ? new Date(expMs).toLocaleString('pt-BR') : '—'}
                          </span>
                        </div>
                        <p className="font-display font-bold text-base text-[#171923]">
                          {res.productName}
                        </p>
                        <p className="text-sm text-[#171923]/80">
                          Interessado(a): <strong>{res.reserverName}</strong> · WhatsApp privado:{' '}
                          <span className="font-mono font-semibold text-[#276C79]">
                            {res.reserverWhatsapp}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center flex-wrap gap-2 shrink-0">
                        <a
                          href={formatWhatsappLink(
                            res.reserverWhatsapp,
                            `Oi ${res.reserverName}! Aqui é o Caio da Casa do Levi, tudo bem? Vi sua reserva do presente "${res.productName}".`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#276C79]/12 text-[#276C79] text-xs font-bold hover:bg-[#276C79]/20"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chamar no WhatsApp
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        {res.status === 'active' && linkedProduct && (
                          <button
                            type="button"
                            onClick={() =>
                              setReceivingContext({
                                product: linkedProduct,
                                defaultGiverName: res.reserverName,
                                reservationId: res.id,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#276C79] text-[#FFFDF8] text-xs font-bold hover:bg-[#1e5560] cursor-pointer"
                          >
                            <PartyPopper className="w-3.5 h-3.5" />
                            Confirmar recebimento
                          </button>
                        )}

                        {res.status === 'active' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await cancelReservationAdmin(res, actorUid, actorEmail);
                              notify(`Reserva de ${res.reserverName} cancelada.`);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#F46B35]/30 text-[#F46B35] text-xs font-bold hover:bg-[#F46B35]/10 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancelar reserva
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= RECEIVED GIFTS TAB ================= */}
        {activeTab === 'received' && (
          <div className="space-y-4">
            <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#171923]">
                  Histórico de Presentes Recebidos
                </h3>
                <p className="text-xs text-[#171923]/70">
                  Controle aqui se o nome de cada presenteador aparece publicamente no site.
                </p>
              </div>
            </div>

            {receivedGifts.length === 0 ? (
              <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-10 text-center text-sm text-[#171923]/70">
                Nenhum presente marcado como recebido ainda. Use o botão “Já ganhei!” na aba
                Produtos ou Reservas.
              </div>
            ) : (
              <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl divide-y divide-[#171923]/10">
                {receivedGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#171923]/60 font-mono tabular-nums">
                        Recebido em{' '}
                        {gift.receivedAt
                          ? new Date(gift.receivedAt.toMillis()).toLocaleDateString('pt-BR')
                          : '—'}
                      </p>
                      <p className="font-display font-bold text-base text-[#171923]">
                        {gift.productName}
                      </p>
                      <p className="text-sm text-[#171923]/80">
                        Presenteador(a): <strong>{gift.giverName}</strong> · Exibição pública:{' '}
                        <strong className={gift.showGiverName ? 'text-[#276C79]' : 'text-[#F46B35]'}>
                          {gift.showGiverName ? 'Nome visível no site' : 'Nome privado (oculto)'}
                        </strong>
                      </p>
                      {gift.notes && (
                        <p className="text-xs text-[#171923]/65">Obs. interna: {gift.notes}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={busyAction === gift.id}
                      onClick={() => handleToggleGiftPublicName(gift)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#171923]/15 text-xs font-bold text-[#171923] hover:bg-[#FAF3E6] shrink-0 cursor-pointer"
                    >
                      {gift.showGiverName ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          Ocultar nome
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          Exibir nome no site
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= CATEGORIES TAB ================= */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveCategory}
              className="lg:col-span-4 bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-display font-bold text-base text-[#171923]">
                {editingCatId ? 'Editar categoria' : 'Nova categoria'}
              </h3>
              <div>
                <label className="block text-xs font-bold text-[#171923] mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Ex.: Área Gourmet"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#171923] mb-1">Descrição</label>
                <input
                  type="text"
                  maxLength={240}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Breve descrição da categoria"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busyAction === 'save_cat'}
                  className="flex-1 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] cursor-pointer"
                >
                  {editingCatId ? 'Salvar' : 'Criar categoria'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName('');
                      setCatDesc('');
                    }}
                    className="px-3 py-2.5 rounded-xl border border-[#171923]/15 text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-8 bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl divide-y divide-[#171923]/10">
              {categories.map((cat) => (
                <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-display font-bold text-sm text-[#171923]">
                      {cat.displayOrder}. {cat.name}
                    </p>
                    <p className="text-xs text-[#171923]/65">{cat.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setCatName(cat.name);
                        setCatDesc(cat.description);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#FAF3E6] text-xs font-bold text-[#171923] cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteCategoryAdmin(cat, actorUid, actorEmail);
                        notify(`Categoria "${cat.name}" excluída.`);
                      }}
                      className="p-1.5 rounded-lg text-[#F46B35] hover:bg-[#F46B35]/10 cursor-pointer"
                      aria-label={`Excluir categoria ${cat.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= SETTINGS & INSTAGRAM TAB ================= */}
        {activeTab === 'settings' && (
          <AdminSettingsTab
            settings={settings}
            actorUid={actorUid}
            actorEmail={actorEmail}
            onNotify={notify}
          />
        )}

        {/* ================= SECURITY & AUDIT LOG TAB ================= */}
        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-5 space-y-3">
                <h3 className="font-display font-bold text-base text-[#171923]">
                  Administradores autorizados
                </h3>
                <p className="text-xs text-[#171923]/70">
                  O e-mail principal (<strong>caiolevivlog@gmail.com</strong>) tem acesso permanente
                  verificado pelas regras do Firestore. Adicione abaixo outros UIDs do Firebase
                  Auth se desejar compartilhar a gestão.
                </p>

                <form onSubmit={handleAddAdmin} className="space-y-2.5 pt-2">
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Firebase Auth UID"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-xs font-mono"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="E-mail Google do administrador"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Nome de exibição"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busyAction === 'add_admin'}
                    className="w-full py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] cursor-pointer"
                  >
                    Autorizar administrador
                  </button>
                </form>

                {admins.length > 0 && (
                  <div className="pt-3 border-t border-[#171923]/10 space-y-2">
                    {admins.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-2 text-xs bg-[#FAF3E6] px-3 py-2 rounded-lg"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#171923] truncate">{a.displayName}</p>
                          <p className="text-[#171923]/65 truncate">{a.email}</p>
                        </div>
                        {a.id !== actorUid && (
                          <button
                            type="button"
                            onClick={async () => {
                              await removeAdminUserRecord(a, actorUid, actorEmail);
                              notify(`Administrador ${a.email} removido.`);
                            }}
                            className="text-[#F46B35] font-bold hover:underline cursor-pointer shrink-0"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#276C79]" />
                <h3 className="font-display font-bold text-base text-[#171923]">
                  Histórico de alterações (Audit Log)
                </h3>
              </div>

              {auditLogs.length === 0 ? (
                <p className="text-xs text-[#171923]/65 py-4">
                  Nenhuma alteração registrada ainda.
                </p>
              ) : (
                <div className="divide-y divide-[#171923]/10 max-h-[520px] overflow-y-auto">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="py-3 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-[#171923]/55">
                        <span className="font-mono font-semibold text-[#276C79]">{log.action}</span>
                        <span className="font-mono tabular-nums">
                          {log.createdAt
                            ? new Date(log.createdAt.toMillis()).toLocaleString('pt-BR')
                            : 'Agora'}
                        </span>
                      </div>
                      <p className="font-medium text-[#171923]">{log.summary}</p>
                      <p className="text-[11px] text-[#171923]/55">Por {log.actorEmail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        categories={categories}
        nextDisplayOrder={products.length + 1}
        actorUid={actorUid}
        actorEmail={actorEmail}
        onClose={() => setProductModalOpen(false)}
        onSaved={notify}
      />

      <ConfirmReceivedModal
        product={receivingContext?.product ?? null}
        defaultGiverName={receivingContext?.defaultGiverName}
        reservationId={receivingContext?.reservationId}
        actorUid={actorUid}
        actorEmail={actorEmail}
        onClose={() => setReceivingContext(null)}
        onConfirmed={notify}
      />

      {/* In-app delete confirmation modal (no window.confirm) */}
      {confirmDeleteProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171923]/65"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDeleteProduct(null)}
        >
          <div
            className="max-w-sm w-full bg-[#FFFDF8] rounded-2xl p-6 space-y-4 border border-[#171923]/15"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-extrabold text-[#171923]">
              Excluir produto?
            </h3>
            <p className="text-sm text-[#171923]/75">
              Tem certeza que deseja excluir permanentemente{' '}
              <strong>{confirmDeleteProduct.name}</strong>? Se preferir manter no histórico, edite e
              altere o status para Arquivado.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                className="px-4 py-2 rounded-xl border border-[#171923]/15 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyAction === confirmDeleteProduct.id}
                onClick={() => handleDeleteProduct(confirmDeleteProduct)}
                className="px-4 py-2 rounded-xl bg-[#F46B35] text-[#FFFDF8] text-xs font-bold hover:bg-[#dc5723] cursor-pointer"
              >
                Excluir definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
