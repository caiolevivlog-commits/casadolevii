import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  HeartHandshake,
  Lock,
  MessageCircle,
  PartyPopper,
  RotateCcw,
  ShoppingBag,
  Store,
  Ticket,
  X,
  Zap,
} from 'lucide-react';
import { buildPixWhatsAppUrl, formatCurrencyBRL } from '../lib/constants';
import type { LocalReservationReceipt, MeliLiveOffer, Product, SiteSettings } from '../lib/types';
import {
  formatRemainingTime,
  getEffectiveProductStatus,
  isSafeExternalHttpsUrl,
} from '../lib/validation';
import { DeliveryAddressBox } from './DeliveryAddressBox';
import { CategoryIllustration } from './LeviLogo';

interface ProductDetailModalProps {
  product: Product | null;
  liveOffer?: MeliLiveOffer;
  categoryName: string;
  settings: SiteSettings;
  nowMs: number;
  localReceipt?: LocalReservationReceipt;
  onClose: () => void;
  onOpenReserve: (product: Product) => void;
  onCancelOwnReservation: (receipt: LocalReservationReceipt) => void;
  cancellingId: string | null;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  liveOffer,
  categoryName,
  settings,
  nowMs,
  localReceipt,
  onClose,
  onOpenReserve,
  onCancelOwnReservation,
  cancellingId,
}) => {
  const [showOtherStoreNotice, setShowOtherStoreNotice] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setShowOtherStoreNotice(false);
    setImgFailed(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const effectiveStatus = getEffectiveProductStatus(product, nowMs);
  const isAvailable = effectiveStatus === 'available';
  const isReserved = effectiveStatus === 'reserved';
  const isReceived = effectiveStatus === 'received';

  const hasValidMlLink =
    Boolean(product.mercadoLivreUrl?.trim()) && isSafeExternalHttpsUrl(product.mercadoLivreUrl);
  const pixUrl = buildPixWhatsAppUrl(settings.whatsappNumber, settings.pixWhatsappMessage);

  const isOwnedByVisitor =
    isReserved &&
    Boolean(localReceipt) &&
    localReceipt?.reservationId === product.activeReservationId;

  const remainingText =
    isReserved && product.reservedUntil
      ? formatRemainingTime(product.reservedUntil.toMillis(), nowMs)
      : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171923]/65 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-[#FFFDF8] rounded-2xl border border-[#171923]/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#171923]/10 bg-[#FAF3E6]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#171923]/70">
            <span className="text-[#276C79]">{categoryName}</span>
            {product.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F46B35]">Item de demonstração</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do produto"
            className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[#171923]/70 hover:bg-[#171923]/10 hover:text-[#171923] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Image */}
            <div className="md:col-span-5 aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#171923]/10 flex items-center justify-center">
              {product.imageUrl && !imgFailed ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className={
                    product.imageUrl.startsWith('/assets/')
                      ? 'w-full h-full object-cover object-center'
                      : 'max-w-full max-h-full object-contain p-3'
                  }
                />
              ) : (
                <CategoryIllustration
                  categoryId={product.categoryId}
                  productName={product.name}
                  isDemo={product.isDemo}
                />
              )}
            </div>

            {/* Info */}
            <div className="md:col-span-7 space-y-4">
              <div>
                <h2
                  id="product-detail-title"
                  className="font-display text-2xl font-extrabold text-[#171923] leading-tight"
                >
                  {product.name}
                </h2>
                <div className="mt-2 flex items-center gap-3 flex-wrap">
                  <span className="font-mono tabular-nums text-xl font-bold text-[#171923]">
                    {product.estimatedPrice === null ? 'Valor livre' : formatCurrencyBRL(product.estimatedPrice)}
                  </span>
                  {isAvailable &&
                    liveOffer?.previousPrice &&
                    product.estimatedPrice !== null &&
                    liveOffer.previousPrice > product.estimatedPrice && (
                      <span className="font-mono tabular-nums text-sm text-[#171923]/45 line-through">
                        {formatCurrencyBRL(liveOffer.previousPrice)}
                      </span>
                    )}
                  <span aria-hidden="true" className="text-[#171923]/25">
                    ·
                  </span>
                  {isAvailable && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#276C79]">
                      <CheckCircle2 className="w-4 h-4" />
                      DISPONÍVEL
                    </span>
                  )}
                  {isReserved && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F46B35]">
                      <Clock className="w-4 h-4" />
                      RESERVADO TEMPORARIAMENTE ({remainingText})
                    </span>
                  )}
                  {isReceived && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#276C79]">
                      <PartyPopper className="w-4 h-4" />
                      JÁ GANHEI! 🎉
                    </span>
                  )}
                </div>
              </div>

              {product.description && (
                <p className="text-sm text-[#171923]/80 leading-relaxed">{product.description}</p>
              )}

              {/* Specs grid */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#171923]/10 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-[#171923]/55">Marca</dt>
                  <dd className="font-semibold text-[#171923] mt-0.5">
                    {product.brand || 'Conforme especificação'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[#171923]/55">Modelo exato</dt>
                  <dd className="font-semibold text-[#171923] mt-0.5">
                    {product.model || 'Conforme anúncio'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[#171923]/55">Cor</dt>
                  <dd className="font-semibold text-[#171923] mt-0.5">
                    {product.color || 'Padrão do modelo'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[#171923]/55">Código do item</dt>
                  <dd className="font-mono text-xs text-[#171923]/75 mt-1">{product.id}</dd>
                </div>
              </dl>

              {product.specs && (
                <div className="pt-2">
                  <h3 className="text-xs font-semibold text-[#171923]/55 mb-1">
                    Especificações técnicas
                  </h3>
                  <p className="text-sm text-[#171923]/85 whitespace-pre-line leading-relaxed bg-[#FAF3E6] rounded-xl p-3.5 border border-[#171923]/8">
                    {product.specs}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Gift status / 3 Gifting Modalities */}
          <div className="pt-5 border-t border-[#171923]/10">
            {isReceived ? (
              <div className="rounded-2xl bg-[#276C79]/10 border border-[#276C79]/25 p-5 text-center space-y-2">
                <p className="font-display text-lg font-extrabold text-[#276C79]">
                  {product.name} — JÁ GANHEI! 💙
                </p>
                {product.publicGiverName ? (
                  <>
                    <p className="text-sm font-bold text-[#171923]">
                      Presenteado por {product.publicGiverName} 🎉
                    </p>
                    <p className="text-xs sm:text-sm text-[#171923]/80">
                      Esse presente já chegou para a Casa do Levi! Muito obrigado, {product.publicGiverName}!
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#171923]/80">
                    Esse presente já chegou para a Casa do Levi! Muito obrigado pelo carinho!
                  </p>
                )}
              </div>
            ) : isReserved ? (
              <div className="rounded-2xl bg-[#F46B35]/10 border border-[#F46B35]/25 p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#F46B35] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-display font-bold text-[#171923]">
                      Este presente está reservado temporariamente
                    </p>
                    <p className="text-sm text-[#171923]/80 mt-1">
                      Alguém reservou este item para presentear o Caio e evitar duplicidade. Prazo
                      restante: <strong className="font-mono tabular-nums">{remainingText}</strong>.
                      Se a reserva expirar, o item volta automaticamente a ficar disponível.
                    </p>
                  </div>
                </div>
                {isOwnedByVisitor && localReceipt && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={cancellingId === localReceipt.reservationId}
                      onClick={() => onCancelOwnReservation(localReceipt)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#c84a19] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" />
                      {cancellingId === localReceipt.reservationId
                        ? 'Cancelando reserva...'
                        : 'Cancelar minha reserva antecipadamente'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {(liveOffer?.isLightningDeal || liveOffer?.hasCoupon) && hasValidMlLink && (
                  <div className="rounded-xl bg-[#171923] text-[#FFFDF8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFBF27]">
                        {liveOffer.isLightningDeal ? (
                          <Zap className="w-4 h-4 shrink-0" />
                        ) : (
                          <Ticket className="w-4 h-4 shrink-0" />
                        )}
                        {liveOffer.isLightningDeal && liveOffer.hasCoupon
                          ? `OFERTA RELÂMPAGO · ${liveOffer.couponLabel || 'Cupom disponível'}`
                          : liveOffer.isLightningDeal
                            ? 'OFERTA RELÂMPAGO ATIVA NO MERCADO LIVRE'
                            : `CUPOM DE DESCONTO · ${liveOffer.couponLabel || 'Disponível no anúncio'}`}
                      </p>
                      <p className="text-xs text-[#F5E9D5]/80">
                        Clique para abrir o anúncio no Mercado Livre e resgatar o cupom ou garantir o preço promocional.
                      </p>
                    </div>
                    <a
                      href={product.mercadoLivreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFBF27] text-[#171923] text-xs font-bold hover:bg-[#f0b018] transition-colors whitespace-nowrap shrink-0"
                    >
                      {liveOffer.hasCoupon ? 'Resgatar cupom no ML' : 'Ver oferta relâmpago'}
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                )}

                <h3 className="font-display text-lg font-bold text-[#171923]">
                  Como você quer presentear o Caio com este item?
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Modalidade 1: Mercado Livre */}
                  {hasValidMlLink ? (
                    <a
                      href={product.mercadoLivreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col justify-between p-4 rounded-xl bg-[#FFBF27] text-[#171923] hover:bg-[#f2b118] transition-colors border border-[#171923]/15"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <ShoppingBag className="w-5 h-5" />
                        <ExternalLink className="w-4 h-4" />
                      </div>
                      <span className="font-display font-bold text-sm">
                        COMPRAR NO MERCADO LIVRE
                      </span>
                      <span className="text-xs text-[#171923]/75 mt-1">
                        Abre o anúncio exato em nova aba
                      </span>
                    </a>
                  ) : (
                    <div className="flex flex-col justify-between p-4 rounded-xl bg-[#FAF3E6] text-[#171923]/65 border border-[#171923]/12">
                      <ShoppingBag className="w-5 h-5 mb-2" />
                      <span className="font-display font-bold text-sm text-[#171923]">
                        LINK DO MERCADO LIVRE
                      </span>
                      <span className="text-xs mt-1">
                        Link ainda não cadastrado pelo administrador
                      </span>
                    </div>
                  )}

                  {/* Modalidade 2: Outra loja */}
                  <button
                    type="button"
                    onClick={() => setShowOtherStoreNotice(true)}
                    className="text-left flex flex-col justify-between p-4 rounded-xl bg-[#FFFDF8] text-[#171923] border border-[#171923]/20 hover:border-[#276C79] hover:bg-[#FAF3E6] transition-colors cursor-pointer"
                  >
                    <Store className="w-5 h-5 text-[#276C79] mb-2" />
                    <span className="font-display font-bold text-sm">
                      VOU COMPRAR EM OUTRA LOJA
                    </span>
                    <span className="text-xs text-[#171923]/70 mt-1">
                      Compre onde preferir e reserve por {settings.reservationHours}h
                    </span>
                  </button>

                  {/* Modalidade 3: Pix via WhatsApp */}
                  <a
                    href={pixUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col justify-between p-4 rounded-xl bg-[#276C79] text-[#FFFDF8] hover:bg-[#1e5560] transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <MessageCircle className="w-5 h-5" />
                      <ExternalLink className="w-4 h-4 opacity-80" />
                    </div>
                    <span className="font-display font-bold text-sm">
                      QUERO PRESENTEAR COM PIX 💚
                    </span>
                    <span className="text-xs text-[#FFFDF8]/80 mt-1">
                      Abre o WhatsApp do Caio para pedir a chave
                    </span>
                  </a>
                </div>

                {/* Notice for Modalidade 2 — Outra Loja */}
                {showOtherStoreNotice && (
                  <div className="rounded-xl bg-[#276C79]/10 border border-[#276C79]/25 p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <HeartHandshake className="w-5 h-5 text-[#276C79] shrink-0 mt-0.5" />
                      <p className="text-sm text-[#171923] leading-relaxed font-medium">
                        Você pode comprar onde preferir! Só peço que respeite a marca, o modelo, a
                        cor e as especificações do produto escolhido. 💙
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenReserve(product)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#276C79] transition-colors cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      RESERVAR ESTE PRESENTE POR {settings.reservationHours}H
                    </button>
                  </div>
                )}

                {/* Direct temporary reservation option */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF3E6] rounded-xl p-4 border border-[#171923]/10">
                  <div className="text-xs text-[#171923]/80">
                    <p className="font-bold text-[#171923] text-sm">
                      Vai comprar agora? Reserve para evitar presentes repetidos!
                    </p>
                    <p className="mt-0.5">
                      A reserva temporária dura {settings.reservationHours} horas e não é uma compra
                      confirmada.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenReserve(product)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F46B35] text-[#FFFDF8] text-xs font-bold hover:bg-[#dc5723] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    RESERVAR ESTE PRESENTE
                  </button>
                </div>

                {/* Delivery address with 1-click copy */}
                <DeliveryAddressBox variant="compact" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
