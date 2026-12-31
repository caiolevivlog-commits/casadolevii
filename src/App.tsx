import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { HowToGiftSection } from './components/HowToGiftSection';
import { InstagramSection } from './components/InstagramSection';
import { MissionProgress } from './components/MissionProgress';
import { NotFoundPage } from './components/NotFoundPage';
import { ProductCatalog } from './components/ProductCatalog';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ReserveModal } from './components/ReserveModal';
import { SoundController } from './components/SoundController';
import { AdminGate } from './components/admin/AdminGate';
import {
  buildDefaultCategories,
  DEFAULT_SITE_SETTINGS,
} from './lib/constants';
import { buildOfficialCatalogProducts } from './lib/officialCatalog';
import {
  cancelReservationByVisitor,
  releaseExpiredProduct,
  subscribePublicCategories,
  subscribePublicProducts,
  subscribeSiteSettings,
} from './lib/firestoreService';
import type {
  Category,
  LocalReservationReceipt,
  MeliLiveOffer,
  MissionStats,
  Product,
  SiteSettings,
} from './lib/types';
import {
  getEffectiveProductStatus,
  getLocalReservationReceipts,
} from './lib/validation';

function getCurrentRoute(): 'home' | 'admin' | 'not-found' {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return 'home';
  if (path === '/admin') return 'admin';
  return 'not-found';
}

function CasaDoLeviApp() {
  const [route, setRoute] = useState<'home' | 'admin' | 'not-found'>(getCurrentRoute);
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [firestoreCategories, setFirestoreCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [localReceipts, setLocalReceipts] = useState<LocalReservationReceipt[]>(() =>
    getLocalReservationReceipts()
  );

  const [selectedDetailProductId, setSelectedDetailProductId] = useState<string | null>(null);
  const [reservingProduct, setReservingProduct] = useState<Product | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const DAILY_SYNC_STORAGE_KEY = 'casadolevi_daily_meli_offers_v1';

  const getTodayKey = () => {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  };

  const readCachedDailySnapshot = () => {
    try {
      const raw = window.localStorage.getItem(DAILY_SYNC_STORAGE_KEY);
      if (!raw) return { prices: {} as Record<string, number>, offers: {} as Record<string, MeliLiveOffer>, syncDate: '' };
      const parsed = JSON.parse(raw) as {
        syncDate?: string;
        savedAt?: number;
        prices?: Record<string, number>;
        offers?: Record<string, MeliLiveOffer>;
      };
      if (
        typeof parsed.savedAt === 'number' &&
        Date.now() - parsed.savedAt < 24 * 60 * 60 * 1000 &&
        parsed.prices &&
        typeof parsed.prices === 'object'
      ) {
        return {
          prices: parsed.prices,
          offers: parsed.offers && typeof parsed.offers === 'object' ? parsed.offers : {},
          syncDate: typeof parsed.syncDate === 'string' ? parsed.syncDate : '',
        };
      }
    } catch {
      // Ignore storage read errors
    }
    return { prices: {} as Record<string, number>, offers: {} as Record<string, MeliLiveOffer>, syncDate: '' };
  };

  const initialDailySnapshot = useMemo(() => readCachedDailySnapshot(), []);
  const [livePrices, setLivePrices] = useState<Record<string, number>>(initialDailySnapshot.prices);
  const [liveOffers, setLiveOffers] = useState<Record<string, MeliLiveOffer>>(initialDailySnapshot.offers);
  const lastSyncedDayRef = useRef<string>(initialDailySnapshot.syncDate);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  // SPA navigation helper
  const navigateTo = (path: '/' | '/admin') => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path === '/admin' ? 'admin' : 'home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPopState = () => setRoute(getCurrentRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Update countdown timer every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  // Subscribe to public Firestore collections when on storefront
  useEffect(() => {
    if (route !== 'home') return;
    let firstLoadDone = false;
    const unsubProducts = subscribePublicProducts(
      (items) => {
        setFirestoreProducts(items);
        if (!firstLoadDone) {
          firstLoadDone = true;
          setLoadingCatalog(false);
        }
      },
      () => {
        setLoadingCatalog(false);
      }
    );
    const unsubCategories = subscribePublicCategories(setFirestoreCategories);
    const unsubSettings = subscribeSiteSettings(setSettings);

    return () => {
      unsubProducts();
      unsubCategories();
      unsubSettings();
    };
  }, [route]);

  // Automatically release expired reservations on active Firestore items
  useEffect(() => {
    if (route !== 'home' || firestoreProducts.length === 0) return;
    const expiredItems = firestoreProducts.filter(
      (p) => p.status === 'reserved' && p.reservedUntil && p.reservedUntil.toMillis() <= nowMs
    );
    for (const item of expiredItems) {
      void releaseExpiredProduct(item.id);
    }
  }, [firestoreProducts, nowMs, route]);

  const firestoreById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of firestoreProducts) map.set(p.id, p);
    return map;
  }, [firestoreProducts]);

  // Always reflect the latest official catalog (additions, removals, and received items)
  // while preserving live Firestore reservations, giver names, and custom admin-created products.
  const baseProducts = useMemo(() => {
    const officialItems = buildOfficialCatalogProducts();
    const officialIdSet = new Set(officialItems.map((item) => item.id));
    const merged: Product[] = [];

    for (const official of officialItems) {
      const live = firestoreById.get(official.id);
      if (live) {
        const mergedItem: Product = {
          ...live,
          estimatedPrice: official.estimatedPrice,
          publicGiverName: live.publicGiverName ?? official.publicGiverName ?? null,
        };
        if (official.status === 'received' && live.status === 'available') {
          merged.push({
            ...mergedItem,
            status: 'received',
            receivedAt: live.receivedAt ?? official.receivedAt,
          });
        } else {
          merged.push(mergedItem);
        }
      } else {
        merged.push(official);
      }
    }

    for (const live of firestoreProducts) {
      if (officialIdSet.has(live.id)) continue;
      // Hide obsolete ml-* items that were removed from the official catalog unless actively reserved
      if (live.id.startsWith('ml-') && live.status !== 'reserved') continue;
      merged.push(live);
    }

    return merged;
  }, [firestoreById, firestoreProducts]);

  // Stable signature of product IDs + Mercado Livre links to trigger automatic live price sync
  const meliPriceTargets = useMemo(
    () =>
      baseProducts
        .filter((p) => typeof p.mercadoLivreUrl === 'string' && p.mercadoLivreUrl.startsWith('https://'))
        .map((p) => ({ id: p.id, url: p.mercadoLivreUrl })),
    [baseProducts]
  );

  const meliTargetsSignature = useMemo(
    () => meliPriceTargets.map((t) => `${t.id}:${t.url}`).join('|'),
    [meliPriceTargets]
  );

  // Automatically sync Mercado Livre prices, coupons & lightning deals 1x/day
  useEffect(() => {
    if (route !== 'home' || meliPriceTargets.length === 0) return;

    let active = true;
    const syncDailyOffers = async (forceIfMissingToday = false) => {
      const todayKey = getTodayKey();
      if (!forceIfMissingToday && lastSyncedDayRef.current === todayKey) {
        return;
      }
      try {
        const res = await fetch('/api/meli-prices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: meliPriceTargets }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          prices?: Record<string, number>;
          offers?: Record<string, MeliLiveOffer>;
          syncDate?: string;
        };
        if (!active || !data.prices || typeof data.prices !== 'object') return;

        const resolvedSyncDate =
          typeof data.syncDate === 'string' && data.syncDate ? data.syncDate : todayKey;
        lastSyncedDayRef.current = resolvedSyncDate;

        const cleanPrices: Record<string, number> = {};
        for (const [id, price] of Object.entries(data.prices)) {
          if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
            cleanPrices[id] = price;
          }
        }

        const cleanOffers: Record<string, MeliLiveOffer> = {};
        if (data.offers && typeof data.offers === 'object') {
          for (const [id, offer] of Object.entries(data.offers)) {
            if (offer && typeof offer.price === 'number' && Number.isFinite(offer.price) && offer.price > 0) {
              cleanOffers[id] = offer;
            }
          }
        }

        setLivePrices((prev) => ({ ...prev, ...cleanPrices }));
        setLiveOffers((prev) => ({ ...prev, ...cleanOffers }));

        try {
          window.localStorage.setItem(
            DAILY_SYNC_STORAGE_KEY,
            JSON.stringify({
              syncDate: resolvedSyncDate,
              savedAt: Date.now(),
              prices: cleanPrices,
              offers: cleanOffers,
            })
          );
        } catch {
          // Ignore storage errors
        }
      } catch {
        // Keep stored estimated prices seamlessly if live fetch fails
      }
    };

    // Fetch if today's daily snapshot is not yet cached (or if offers map is empty)
    const needsInitialDailyFetch =
      lastSyncedDayRef.current !== getTodayKey() || Object.keys(liveOffers).length === 0;
    if (needsInitialDailyFetch) {
      void syncDailyOffers(true);
    }

    // Check once per hour if the Brasília day rolled over (runs actual sync 1x/day)
    const intervalId = window.setInterval(() => {
      void syncDailyOffers(false);
    }, 60 * 60 * 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && lastSyncedDayRef.current !== getTodayKey()) {
        void syncDailyOffers(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [route, meliTargetsSignature]);

  // Apply live Mercado Livre prices dynamically and sort from lowest to highest price
  const displayProducts = useMemo(() => {
    return baseProducts
      .map((item) => {
        const livePrice = livePrices[item.id];
        if (typeof livePrice === 'number' && Number.isFinite(livePrice) && livePrice > 0) {
          return { ...item, estimatedPrice: livePrice };
        }
        return item;
      })
      .sort((a, b) => {
        const pa = a.estimatedPrice ?? Number.MAX_SAFE_INTEGER;
        const pb = b.estimatedPrice ?? Number.MAX_SAFE_INTEGER;
        if (pa !== pb) return pa - pb;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
  }, [baseProducts, livePrices]);

  const displayCategories = useMemo(() => {
    if (firestoreCategories.length > 0) return firestoreCategories;
    return buildDefaultCategories();
  }, [firestoreCategories]);

  // Dynamic mission statistics (avoiding division by zero)
  const stats: MissionStats = useMemo(() => {
    const total = displayProducts.length;
    let available = 0;
    let reserved = 0;
    let received = 0;
    for (const p of displayProducts) {
      const eff = getEffectiveProductStatus(p, nowMs);
      if (eff === 'available') available += 1;
      else if (eff === 'reserved') reserved += 1;
      else if (eff === 'received') received += 1;
    }
    const percentage = total > 0 ? Math.round((received / total) * 100) : 0;
    return { total, available, reserved, received, percentage };
  }, [displayProducts, nowMs]);

  const selectedDetailProduct = useMemo(
    () => displayProducts.find((p) => p.id === selectedDetailProductId) ?? null,
    [displayProducts, selectedDetailProductId]
  );

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of displayCategories) map.set(c.id, c.name);
    return map;
  }, [displayCategories]);

  const handleCancelOwnReservation = async (receipt: LocalReservationReceipt) => {
    setCancellingId(receipt.reservationId);
    try {
      await cancelReservationByVisitor({
        productId: receipt.productId,
        reservationId: receipt.reservationId,
        cancelSecret: receipt.cancelSecret,
      });
      setLocalReceipts(getLocalReservationReceipts());
      showToast(`Reserva de "${receipt.productName}" cancelada. O presente está disponível novamente!`);
    } catch {
      showToast('Não foi possível cancelar a reserva (ela pode já ter sido atualizada pelo Caio).');
    } finally {
      setCancellingId(null);
    }
  };

  if (route === 'admin') {
    return <AdminGate onBackToSite={() => navigateTo('/')} />;
  }

  if (route === 'not-found') {
    return <NotFoundPage onGoHome={() => navigateTo('/')} />;
  }

  return (
    <div className="min-h-screen bg-levi-vintage text-[#171923] flex flex-col">
      <Header settings={settings} />

      <main className="flex-1">
        <HeroSection settings={settings} />

        <MissionProgress
          stats={stats}
          settings={settings}
          isShowingDemo={false}
        />

        <ProductCatalog
          products={displayProducts}
          categories={displayCategories}
          liveOffers={liveOffers}
          loading={loadingCatalog}
          isShowingDemo={false}
          nowMs={nowMs}
          localReceipts={localReceipts}
          onOpenDetail={(p) => setSelectedDetailProductId(p.id)}
          onOpenReserve={(p) => setReservingProduct(p)}
          onCancelOwnReservation={handleCancelOwnReservation}
          cancellingId={cancellingId}
        />

        <HowToGiftSection settings={settings} />

        <InstagramSection settings={settings} />
      </main>

      <Footer settings={settings} onNavigateAdmin={() => navigateTo('/admin')} />

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedDetailProduct}
        liveOffer={selectedDetailProduct ? liveOffers[selectedDetailProduct.id] : undefined}
        categoryName={
          selectedDetailProduct
            ? categoryNameById.get(selectedDetailProduct.categoryId) || 'Casa do Levi'
            : ''
        }
        settings={settings}
        nowMs={nowMs}
        localReceipt={localReceipts.find((r) => r.productId === selectedDetailProduct?.id)}
        onClose={() => setSelectedDetailProductId(null)}
        onOpenReserve={(p) => {
          setSelectedDetailProductId(null);
          setReservingProduct(p);
        }}
        onCancelOwnReservation={handleCancelOwnReservation}
        cancellingId={cancellingId}
      />

      {/* Temporary Reservation Modal */}
      <ReserveModal
        product={reservingProduct}
        settings={settings}
        isShowingDemo={Boolean(reservingProduct && !firestoreById.has(reservingProduct.id))}
        onClose={() => setReservingProduct(null)}
        onReservedSuccess={(receipt) => {
          setLocalReceipts(getLocalReservationReceipts());
          showToast(`"${receipt.productName}" reservado com sucesso por ${settings.reservationHours}h!`);
        }}
      />

      {/* Floating sound pause/play controller */}
      <SoundController />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-5 z-50 max-w-sm bg-[#171923] text-[#FFFDF8] border border-[#FFBF27]/40 rounded-xl px-4 py-3 text-sm font-medium shadow-xl flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-[#FFBF27] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CasaDoLeviApp />
    </ErrorBoundary>
  );
}
