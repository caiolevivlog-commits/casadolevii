import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Lock,
  PartyPopper,
  RotateCcw,
  Ticket,
  Zap,
} from 'lucide-react';
import { formatCurrencyBRL } from '../lib/constants';
import type { LocalReservationReceipt, MeliLiveOffer, Product } from '../lib/types';
import {
  formatRemainingTime,
  getEffectiveProductStatus,
  isSafeExternalHttpsUrl,
} from '../lib/validation';
import { CategoryIllustration } from './LeviLogo';

interface ProductCardProps {
  product: Product;
  liveOffer?: MeliLiveOffer;
  categoryName: string;
  nowMs: number;
  localReceipt?: LocalReservationReceipt;
  onOpenDetail: (product: Product) => void;
  onOpenReserve: (product: Product) => void;
  onCancelOwnReservation: (receipt: LocalReservationReceipt) => void;
  cancellingId: string | null;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  liveOffer,
  categoryName,
  nowMs,
  localReceipt,
  onOpenDetail,
  onOpenReserve,
  onCancelOwnReservation,
  cancellingId,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const effectiveStatus = getEffectiveProductStatus(product, nowMs);
  const isAvailable = effectiveStatus === 'available';
  const isReserved = effectiveStatus === 'reserved';
  const isReceived = effectiveStatus === 'received';

  const hasValidMlLink =
    Boolean(product.mercadoLivreUrl?.trim()) && isSafeExternalHttpsUrl(product.mercadoLivreUrl);

  const isOwnedByVisitor =
    isReserved &&
    Boolean(localReceipt) &&
    localReceipt?.reservationId === product.activeReservationId;

  const remainingText =
    isReserved && product.reservedUntil
      ? formatRemainingTime(product.reservedUntil.toMillis(), nowMs)
      : '';

  return (
    <article
      className={`group flex flex-col bg-[#FFFDF8] rounded-xl sm:rounded-2xl border transition-all duration-150 overflow-hidden ${
        isReceived
          ? 'border-[#276C79]/30 opacity-95'
          : isReserved
            ? 'border-[#F46B35]/35'
            : 'border-[#171923]/12 hover:-translate-y-0.5 hover:shadow-md hover:border-[#171923]/25'
      }`}
    >
      {/* Product image / illustrated fallback */}
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="relative aspect-square sm:aspect-[4/3] w-full bg-[#FAF3E6] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#276C79]"
        aria-label={`Ver detalhes de ${product.name}`}
      >
        {product.imageUrl && !imgFailed ? (
          product.imageUrl.startsWith('/assets/') ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover object-center transition-transform duration-300 ${
                isReceived ? 'opacity-90' : 'group-hover:scale-[1.04]'
              }`}
            />
          ) : (
            <div className="w-full h-full bg-white p-2 sm:p-3 flex items-center justify-center">
              <img
                src={product.imageUrl}
                alt={product.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={`max-w-full max-h-full object-contain transition-transform duration-300 ${
                  isReceived ? 'grayscale-[30%] opacity-80' : 'group-hover:scale-[1.04]'
                }`}
              />
            </div>
          )
        ) : (
          <CategoryIllustration
            categoryId={product.categoryId}
            productName={product.name}
            isDemo={product.isDemo}
          />
        )}

        {/* Measured scrim celebration strip ONLY when item is already received */}
        {isReceived && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171923]/90 via-[#171923]/65 to-transparent px-2.5 py-2 sm:px-4 sm:py-3 text-[#FFFDF8]">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <PartyPopper className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FFBF27] shrink-0" />
              <span className="font-display font-bold text-xs sm:text-sm tracking-wide">
                JÁ GANHEI! 🎉
              </span>
            </div>
            {product.publicGiverName && (
              <p className="mt-0.5 text-[10px] sm:text-xs font-semibold text-[#FFBF27] truncate">
                De: {product.publicGiverName}
              </p>
            )}
          </div>
        )}

        {/* Measured scrim for active Lightning Deal on available items */}
        {isAvailable && liveOffer?.isLightningDeal && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171923]/90 via-[#171923]/60 to-transparent px-2.5 py-2 sm:px-4 sm:py-2.5 flex items-center gap-1.5 text-[#FFBF27]">
            <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="font-display font-bold text-[11px] sm:text-xs tracking-wide">
              OFERTA RELÂMPAGO
            </span>
          </div>
        )}
      </button>

      {/* Card body: clean unboxed metadata (zero-pill discipline) */}
      <div className="flex flex-col flex-1 p-3 sm:p-5">
        {/* Clean inline metadata kicker */}
        <div className="flex items-center gap-x-1.5 sm:gap-x-2 text-[10px] sm:text-xs font-medium text-[#171923]/60 min-w-0">
          <span className="text-[#276C79] font-semibold truncate">{categoryName}</span>
          {product.brand && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline truncate max-w-[140px]">{product.brand}</span>
            </>
          )}
          {product.isDemo && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline text-[#F46B35] font-semibold">Demonstração</span>
            </>
          )}
        </div>

        {/* Title */}
        <h3 className="mt-1 sm:mt-1.5 font-display text-sm sm:text-lg font-bold text-[#171923] leading-snug line-clamp-2">
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="text-left hover:text-[#276C79] transition-colors cursor-pointer"
          >
            {product.name}
          </button>
        </h3>

        {/* Model & color line (shown on sm+ to keep 2-column mobile cards crisp) */}
        {(product.model || product.color) && (
          <p className="hidden sm:block mt-1 text-xs text-[#171923]/65 line-clamp-1">
            {[product.model, product.color].filter(Boolean).join(' · ')}
          </p>
        )}

        {/* Status + Price row */}
        <div className="mt-2.5 sm:mt-4 pt-2 sm:pt-3 border-t border-[#171923]/8 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-3">
          <div>
            <p className="text-[10px] sm:text-[11px] text-[#171923]/55 font-medium">
              {product.estimatedPrice === null ? 'Contribuição' : 'Preço estimado'}
            </p>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#171923]">
                {product.estimatedPrice === null
                  ? 'Valor livre'
                  : formatCurrencyBRL(product.estimatedPrice)}
              </p>
              {isAvailable &&
                liveOffer?.previousPrice &&
                product.estimatedPrice !== null &&
                liveOffer.previousPrice > product.estimatedPrice && (
                  <span className="font-mono tabular-nums text-[10px] sm:text-xs text-[#171923]/45 line-through">
                    {formatCurrencyBRL(liveOffer.previousPrice)}
                  </span>
                )}
            </div>
          </div>

          <div className="text-left sm:text-right">
            {isAvailable && (
              <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-bold text-[#276C79]">
                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                DISPONÍVEL
              </span>
            )}
            {isReserved && (
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-bold text-[#F46B35]">
                  <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  RESERVADO
                </span>
                {remainingText && (
                  <p className="font-mono tabular-nums text-[10px] sm:text-[11px] text-[#171923]/65">
                    Expira em {remainingText}
                  </p>
                )}
              </div>
            )}
            {isReceived && (
              <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-bold text-[#276C79]">
                <PartyPopper className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                JÁ GANHEI! 💙
              </span>
            )}
          </div>
        </div>

        {/* Active discount coupon callout with direct link to redeem on Mercado Livre */}
        {isAvailable && liveOffer?.hasCoupon && hasValidMlLink && (
          <a
            href={product.mercadoLivreUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 sm:mt-2.5 flex items-center justify-between gap-1.5 rounded-lg sm:rounded-xl bg-[#276C79]/10 border border-[#276C79]/25 px-2.5 py-1.5 sm:px-3 sm:py-2 text-[10px] sm:text-xs font-bold text-[#276C79] hover:bg-[#276C79]/18 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Ticket className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {liveOffer.couponLabel || 'Cupom disponível'} · Resgatar
              </span>
            </span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        )}

        {/* Received message if received */}
        {isReceived && (
          <div className="mt-2.5 sm:mt-3 rounded-lg sm:rounded-xl bg-[#276C79]/10 border border-[#276C79]/20 px-2.5 py-2 sm:px-3.5 sm:py-2.5 leading-snug">
            {product.publicGiverName ? (
              <>
                <p className="text-[10px] sm:text-[11px] font-semibold text-[#276C79]">
                  Presenteado por
                </p>
                <p className="font-display font-extrabold text-xs sm:text-sm text-[#171923] mt-0.5 break-words">
                  {product.publicGiverName} 💙
                </p>
              </>
            ) : (
              <p className="text-[11px] sm:text-xs text-[#171923]/80 leading-relaxed">
                Esse presente já chegou para a Casa do Levi! Muito obrigado! 💙
              </p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="mt-auto pt-3 sm:pt-4 flex flex-col gap-1.5 sm:gap-2">
          {isAvailable && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                {hasValidMlLink ? (
                  <a
                    href={product.mercadoLivreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl bg-[#FFBF27] text-[#171923] text-[11px] sm:text-xs font-bold hover:bg-[#f0b018] transition-colors whitespace-nowrap"
                  >
                    Mercado Livre
                    <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(product)}
                    className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl bg-[#FFBF27] text-[#171923] text-[11px] sm:text-xs font-bold hover:bg-[#f0b018] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    Ver opções
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenReserve(product)}
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl bg-[#171923] text-[#FFFDF8] text-[11px] sm:text-xs font-bold hover:bg-[#276C79] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  Reservar
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="w-full py-1 sm:py-2 text-[11px] sm:text-xs font-semibold text-[#171923]/70 hover:text-[#276C79] transition-colors cursor-pointer"
              >
                <span className="sm:hidden">Ver detalhes</span>
                <span className="hidden sm:inline">Ver especificações e outras lojas</span>
              </button>
            </>
          )}

          {isReserved && (
            <div className="space-y-1.5 sm:space-y-2">
              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl border border-[#171923]/15 text-[#171923] text-[11px] sm:text-xs font-semibold hover:bg-[#F5E9D5] transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Ver detalhes</span>
                <span className="hidden sm:inline">Ver detalhes do item</span>
              </button>

              {isOwnedByVisitor && localReceipt && (
                <button
                  type="button"
                  disabled={cancellingId === localReceipt.reservationId}
                  onClick={() => onCancelOwnReservation(localReceipt)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg sm:rounded-xl bg-[#F46B35]/12 text-[#c84a19] text-[11px] sm:text-xs font-bold hover:bg-[#F46B35]/20 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  {cancellingId === localReceipt.reservationId
                    ? 'Cancelando...'
                    : 'Cancelar reserva'}
                </button>
              )}
            </div>
          )}

          {isReceived && (
            <div className="space-y-1.5 sm:space-y-2">
              <div className="w-full inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl bg-[#276C79]/12 text-[#276C79] text-[10px] sm:text-xs font-bold text-center leading-tight select-none">
                <PartyPopper className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Presente ganho</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="w-full py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-[#171923]/65 hover:text-[#276C79] transition-colors cursor-pointer"
              >
                Ver detalhes
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
