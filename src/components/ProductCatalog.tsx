import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Info, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, LocalReservationReceipt, Product } from '../lib/types';
import { getEffectiveProductStatus } from '../lib/validation';
import { ProductCard } from './ProductCard';

interface ProductCatalogProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  isShowingDemo: boolean;
  nowMs: number;
  localReceipts: LocalReservationReceipt[];
  onOpenDetail: (product: Product) => void;
  onOpenReserve: (product: Product) => void;
  onCancelOwnReservation: (receipt: LocalReservationReceipt) => void;
  cancellingId: string | null;
}

type AvailabilityFilter = 'all' | 'available' | 'reserved' | 'received';
type SortOption = 'order' | 'price_asc' | 'price_desc' | 'name_asc';

const RECEIVED_CATEGORY_ID = '__received__';

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  products,
  categories,
  loading,
  isShowingDemo,
  nowMs,
  localReceipts,
  onOpenDetail,
  onOpenReserve,
  onCancelOwnReservation,
  cancellingId,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('price_asc');

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const receiptByProductId = useMemo(() => {
    const map = new Map<string, LocalReservationReceipt>();
    for (const r of localReceipts) map.set(r.productId, r);
    return map;
  }, [localReceipts]);

  const receivedCount = useMemo(() => {
    let received = 0;
    for (const item of products) {
      if (getEffectiveProductStatus(item, nowMs) === 'received') {
        received += 1;
      }
    }
    return received;
  }, [products, nowMs]);

  const isViewingReceivedCategory = selectedCategory === RECEIVED_CATEGORY_ID;

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    if (catId === RECEIVED_CATEGORY_ID) {
      setAvailabilityFilter('received');
    } else if (availabilityFilter === 'received') {
      setAvailabilityFilter('all');
    }
  };

  const handleAvailabilityChange = (next: AvailabilityFilter) => {
    setAvailabilityFilter(next);
    if (next === 'received') {
      setSelectedCategory(RECEIVED_CATEGORY_ID);
    } else if (selectedCategory === RECEIVED_CATEGORY_ID) {
      setSelectedCategory('all');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((item) => {
      const effStatus = getEffectiveProductStatus(item, nowMs);

      if (isViewingReceivedCategory) {
        if (effStatus !== 'received') return false;
      } else {
        if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
          return false;
        }

        if (availabilityFilter !== 'all' && effStatus !== availabilityFilter) {
          return false;
        }
      }

      if (q) {
        const haystack = [
          item.name,
          item.brand,
          item.model,
          item.color,
          item.specs,
          item.description,
          item.publicGiverName || '',
          categoryMap.get(item.categoryId) || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }

      return true;
    });

    const compareItems = (a: Product, b: Product) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name, 'pt-BR');
      if (sortBy === 'price_asc') {
        const pa = a.estimatedPrice ?? Number.MAX_SAFE_INTEGER;
        const pb = b.estimatedPrice ?? Number.MAX_SAFE_INTEGER;
        if (pa !== pb) return pa - pb;
        return a.name.localeCompare(b.name, 'pt-BR');
      }
      if (sortBy === 'price_desc') {
        const pa = a.estimatedPrice ?? -1;
        const pb = b.estimatedPrice ?? -1;
        if (pa !== pb) return pb - pa;
        return a.name.localeCompare(b.name, 'pt-BR');
      }
      return (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
    };

    if (availabilityFilter === 'all' && !isViewingReceivedCategory) {
      const openItems: Product[] = [];
      const receivedItems: Product[] = [];
      for (const item of list) {
        if (getEffectiveProductStatus(item, nowMs) === 'received') {
          receivedItems.push(item);
        } else {
          openItems.push(item);
        }
      }
      openItems.sort(compareItems);
      receivedItems.sort((a, b) => {
        if (sortBy === 'price_asc') {
          const pa = a.estimatedPrice ?? 0;
          const pb = b.estimatedPrice ?? 0;
          if (pa !== pb) return pa - pb;
          return a.name.localeCompare(b.name, 'pt-BR');
        }
        return compareItems(a, b);
      });

      const interleaved: Product[] = [];
      let oIdx = 0;
      let rIdx = 0;
      while (oIdx < openItems.length || rIdx < receivedItems.length) {
        for (let k = 0; k < 2 && oIdx < openItems.length; k += 1) {
          interleaved.push(openItems[oIdx++]);
        }
        for (let k = 0; k < 2 && rIdx < receivedItems.length; k += 1) {
          interleaved.push(receivedItems[rIdx++]);
        }
      }
      return interleaved;
    }

    return [...list].sort(compareItems);
  }, [
    products,
    selectedCategory,
    isViewingReceivedCategory,
    availabilityFilter,
    searchQuery,
    sortBy,
    categoryMap,
    nowMs,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedCategory !== 'all' || availabilityFilter !== 'all';

  return (
    <section id="presentes" className="py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="space-y-1.5">
            <p className="text-xs font-bold tracking-wide text-[#F46B35]">
              Catálogo oficial da casa nova
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171923]">
              {isViewingReceivedCategory ? 'Presentes que já ganhei! 🎉' : 'Lista de presentes do Caio'}
            </h2>
            <p className="text-sm sm:text-base text-[#171923]/75 max-w-2xl">
              {isViewingReceivedCategory
                ? 'Estes presentes já fazem parte da Casa do Levi! Muito obrigado a cada pessoa incrível que ajudou nessa missão.'
                : 'Escolha um item, veja as especificações exatas ou faça uma reserva temporária para evitar presentes repetidos.'}
            </p>
          </div>

          <p className="text-sm font-medium text-[#171923]/65 tabular-nums whitespace-nowrap">
            Exibindo <strong className="text-[#171923]">{filteredProducts.length}</strong> de{' '}
            <strong className="text-[#171923]">
              {isViewingReceivedCategory ? receivedCount : products.length}
            </strong>{' '}
            {isViewingReceivedCategory ? 'itens já ganhos' : 'itens'}
          </p>
        </div>

        {/* Clear notice when demonstration items are shown */}
        {isShowingDemo && (
          <div className="mb-8 rounded-2xl bg-[#FFBF27]/20 border border-[#171923]/15 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-[#171923] shrink-0 mt-0.5" />
              <div className="text-sm text-[#171923]">
                <p className="font-bold">Modo de demonstração ativo</p>
                <p className="text-[#171923]/80">
                  Os itens abaixo são exemplos demonstrativos sem marcas ou anúncios inventados.
                  Assim que o Caio cadastrar os produtos reais no painel administrativo, eles
                  aparecerão automaticamente aqui.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Controls bar: Search, Availability filter, Sort */}
        <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-4 sm:p-5 space-y-4 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Search input */}
            <div className="md:col-span-6 relative">
              <Search
                className="w-4 h-4 text-[#171923]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar presente, marca, modelo ou cômodo..."
                aria-label="Buscar presente"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/12 text-sm text-[#171923] placeholder:text-[#171923]/45 focus:bg-[#FFFDF8] focus:border-[#276C79] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#171923]/50 hover:text-[#171923] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Availability segmented filter */}
            <div className="md:col-span-3 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#171923]/50 shrink-0 hidden sm:block" />
              <select
                value={availabilityFilter}
                onChange={(e) => handleAvailabilityChange(e.target.value as AvailabilityFilter)}
                aria-label="Filtrar por disponibilidade"
                className="w-full py-2.5 px-3 rounded-xl bg-[#FAF3E6] border border-[#171923]/12 text-sm font-medium text-[#171923] focus:bg-[#FFFDF8] focus:border-[#276C79] cursor-pointer"
              >
                <option value="all">Todos os status</option>
                <option value="available">Disponíveis</option>
                <option value="reserved">Reservados</option>
                <option value="received">Já ganhei! ({receivedCount})</option>
              </select>
            </div>

            {/* Sort selector */}
            <div className="md:col-span-3 flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-[#171923]/50 shrink-0 hidden sm:block" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Ordenar presentes"
                className="w-full py-2.5 px-3 rounded-xl bg-[#FAF3E6] border border-[#171923]/12 text-sm font-medium text-[#171923] focus:bg-[#FFFDF8] focus:border-[#276C79] cursor-pointer"
              >
                <option value="price_asc">Menor preço ao maior</option>
                <option value="price_desc">Maior preço ao menor</option>
                <option value="name_asc">Nome (A–Z)</option>
                <option value="order">Ordem da lista</option>
              </select>
            </div>
          </div>

          {/* Interactive category filter buttons */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
            role="tablist"
            aria-label="Filtrar por categoria"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => handleSelectCategory('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#171923] text-[#FFFDF8]'
                  : 'bg-[#FAF3E6] text-[#171923]/75 hover:bg-[#FFBF27]/35 hover:text-[#171923]'
              }`}
            >
              Todas as categorias
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#171923] text-[#FFFDF8]'
                    : 'bg-[#FAF3E6] text-[#171923]/75 hover:bg-[#FFBF27]/35 hover:text-[#171923]'
                }`}
              >
                {cat.name}
              </button>
            ))}
            <button
              type="button"
              role="tab"
              aria-selected={isViewingReceivedCategory}
              onClick={() => handleSelectCategory(RECEIVED_CATEGORY_ID)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isViewingReceivedCategory
                  ? 'bg-[#276C79] text-[#FFFDF8]'
                  : 'bg-[#276C79]/12 text-[#276C79] hover:bg-[#276C79]/22'
              }`}
            >
              Já ganhei! 🎉 ({receivedCount})
            </button>
          </div>
        </div>

        {/* Loading skeleton */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-[#FFFDF8] rounded-xl sm:rounded-2xl border border-[#171923]/10 overflow-hidden animate-pulse"
              >
                <div className="aspect-square sm:aspect-[4/3] bg-[#F5E9D5]" />
                <div className="p-3 sm:p-5 space-y-2.5 sm:space-y-3">
                  <div className="h-3 w-20 sm:w-24 bg-[#F5E9D5] rounded" />
                  <div className="h-4 sm:h-5 w-3/4 bg-[#F5E9D5] rounded" />
                  <div className="h-3.5 sm:h-4 w-1/2 bg-[#F5E9D5] rounded" />
                  <div className="h-9 sm:h-10 w-full bg-[#F5E9D5] rounded-xl mt-3 sm:mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-10 text-center">
            <p className="font-display text-xl font-bold text-[#171923]">
              Nenhum presente encontrado com esses filtros
            </p>
            <p className="mt-2 text-sm text-[#171923]/70">
              Tente limpar a busca ou escolher outra categoria da Casa do Levi.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setAvailabilityFilter('all');
                }}
                className="mt-5 px-5 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-sm font-semibold hover:bg-[#276C79] transition-colors cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 lg:gap-7">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={categoryMap.get(product.categoryId) || 'Casa do Levi'}
                nowMs={nowMs}
                localReceipt={receiptByProductId.get(product.id)}
                onOpenDetail={onOpenDetail}
                onOpenReserve={onOpenReserve}
                onCancelOwnReservation={onCancelOwnReservation}
                cancellingId={cancellingId}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
