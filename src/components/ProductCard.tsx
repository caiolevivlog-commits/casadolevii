import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Lock,
  PartyPopper,
  RotateCcw,
} from 'lucide-react';
import { formatCurrencyBRL } from '../lib/constants';
import type { LocalReservationReceipt, Product } from '../lib/types';
import {
  formatRemainingTime,
  getEffectiveProductStatus,
  isSafeExternalHttpsUrl,
} from '../lib/validation';
import { CategoryIllustration } from './LeviLogo';

interface ProductCardProps {
  product: Product;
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
      className={`group flex flex-col bg-[#FFFDF8] rounded-2xl border transition-all duration-150 overflow-hidden ${
        isReceived
          ? 'border-[#276C79]/30 opacity-95'
          : isReserved
            ? 'border-[#F46B35]/35'
            : 'border-[#171923]/12 hover:-translate-y-0.5 hover:shadow-md hover:border-[#171923]/25'
      }`}
    >
      {/* Product image / illustrated fallback (65% visual presence, uniform 4:3 aspect ratio) */}
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="relative aspect-[4/3] w-full bg-[#FAF3E6] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#276C79]"
        aria-label={`Ver detalhes de ${product.name}`}
      >
        {product.imageUrl && !imgFailed ? (
          <div className="w-full h-full bg-white p-3 flex items-center justify-center">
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
        ) : (
          <CategoryIllustration
            categoryId={product.categoryId}
            productName={product.name}
            isDemo={product.isDemo}
          />
        )}

        {/* Measured scrim celebration strip ONLY when item is already received */}
        {isReceived && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171923]/85 via-[#171923]/55 to-transparent px-4 py-3 flex items-center gap-2 text-[#FFFDF8]">
            <PartyPopper className="w-4 h-4 text-[#FFBF27] shrink-0" />
            <span className="font-display font-bold text-sm tracking-wide">JÁ GANHEI! 🎉</span>
          </div>
        )}
      </button>

      {/* Card body: clean unboxed metadata (zero-pill discipline) */}
      <div className="flex flex-col flex-1 p-5">
        {/* Clean inline metadata kicker */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs font-medium text-[#171923]/60">
          <span className="text-[#276C79] font-semibold">{categoryName}</span>
          {product.brand && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[140px]">{product.brand}</span>
            </>
          )}
          {product.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#F46B35] font-semibold">Demonstração</span>
            </>
          )}
        </div>

        {/* Title */}
        <h3 className="mt-1.5 font-display text-lg font-bold text-[#171923] leading-snug line-clamp-2">
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="text-left hover:text-[#276C79] transition-colors cursor-pointer"
          >
            {product.name}
          </button>
        </h3>

        {/* Model & color line */}
        {(product.model || product.color) && (
          <p className="mt-1 text-xs text-[#171923]/65 line-clamp-1">
            {[product.model, product.color].filter(Boolean).join(' · ')}
          </p>
        )}

        {/* Status + Price row */}
        <div className="mt-4 pt-3 border-t border-[#171923]/8 flex items-baseline justify-between gap-3">
          <div>
            <p className="text-[11px] text-[#171923]/55 font-medium">Preço estimado</p>
            <p className="font-mono tabular-nums text-base font-bold text-[#171923]">
              {formatCurrencyBRL(product.estimatedPrice)}
            </p>
          </div>

          <div className="text-right">
            {isAvailable && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#276C79]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                DISPONÍVEL
              </span>
            )}
            {isReserved && (
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F46B35]">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  RESERVADO
                </span>
                {remainingText && (
                  <p className="font-mono tabular-nums text-[11px] text-[#171923]/65">
                    Expira em {remainingText}
                  </p>
                )}
              </div>
            )}
            {isReceived && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#276C79]">
                <PartyPopper className="w-3.5 h-3.5 shrink-0" />
                JÁ GANHEI! 💙
              </span>
            )}
          </div>
        </div>

        {/* Received message if received */}
        {isReceived && (
          <p className="mt-3 text-xs text-[#171923]/80 bg-[#F5E9D5]/70 rounded-xl px-3.5 py-2.5 leading-relaxed">
            {product.publicGiverName
              ? `Esse presente já chegou para a Casa do Levi! Obrigado, ${product.publicGiverName}! 💙`
              : 'Esse presente já chegou para a Casa do Levi! Muito obrigado pelo carinho! 💙'}
          </p>
        )}

        {/* Actions */}
        <div className="mt-auto pt-4 flex flex-col gap-2">
          {isAvailable && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {hasValidMlLink ? (
                  <a
                    href={product.mercadoLivreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold hover:bg-[#f0b018] transition-colors whitespace-nowrap"
                  >
                    Mercado Livre
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(product)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold hover:bg-[#f0b018] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    Ver opções
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenReserve(product)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  Reservar
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="w-full py-2 text-xs font-semibold text-[#171923]/70 hover:text-[#276C79] transition-colors cursor-pointer"
              >
                Ver especificações e outras lojas
              </button>
            </>
          )}

          {isReserved && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#171923]/15 text-[#171923] text-xs font-semibold hover:bg-[#F5E9D5] transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Ver detalhes do item
              </button>

              {isOwnedByVisitor && localReceipt && (
                <button
                  type="button"
                  disabled={cancellingId === localReceipt.reservationId}
                  onClick={() => onCancelOwnReservation(localReceipt)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F46B35]/12 text-[#c84a19] text-xs font-bold hover:bg-[#F46B35]/20 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {cancellingId === localReceipt.reservationId
                    ? 'Cancelando...'
                    : 'Você reservou · Cancelar reserva'}
                </button>
              )}
            </div>
          )}

          {isReceived && (
            <div className="space-y-2">
              <div className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#276C79]/12 text-[#276C79] text-xs font-bold select-none">
                <PartyPopper className="w-3.5 h-3.5 shrink-0" />
                Presente ganho · Indisponível para compra
              </div>
              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="w-full py-1.5 text-xs font-semibold text-[#171923]/65 hover:text-[#276C79] transition-colors cursor-pointer"
              >
                Ver detalhes do item recebido
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
