import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, ShieldCheck, X } from 'lucide-react';
import { reserveProductAtomic } from '../lib/firestoreService';
import type { LocalReservationReceipt, Product, SiteSettings } from '../lib/types';
import {
  checkReservationRateLimit,
  recordReservationAttempt,
  validateWhatsappContact,
} from '../lib/validation';
import { DeliveryAddressBox } from './DeliveryAddressBox';

interface ReserveModalProps {
  product: Product | null;
  settings: SiteSettings;
  isShowingDemo: boolean;
  onClose: () => void;
  onReservedSuccess: (receipt: LocalReservationReceipt) => void;
}

export const ReserveModal: React.FC<ReserveModalProps> = ({
  product,
  settings,
  isShowingDemo,
  onClose,
  onReservedSuccess,
}) => {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [confirmedIntent, setConfirmedIntent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<LocalReservationReceipt | null>(null);

  useEffect(() => {
    setName('');
    setWhatsapp('');
    setConfirmedIntent(false);
    setErrorMsg(null);
    setReceipt(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isShowingDemo) {
      setErrorMsg(
        'Para ativar reservas temporárias neste item, o administrador precisa acessar /admin e clicar em "Sincronizar catálogo oficial" uma única vez. Enquanto isso, você já pode comprar pelo link do Mercado Livre ou presentear via Pix!'
      );
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMsg('Por favor, informe seu primeiro nome (mínimo 2 caracteres).');
      return;
    }

    const phoneCheck = validateWhatsappContact(whatsapp);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error || 'Número de WhatsApp inválido.');
      return;
    }

    if (!confirmedIntent) {
      setErrorMsg('Confirme sua intenção de presentear marcando a caixa abaixo.');
      return;
    }

    const rate = checkReservationRateLimit();
    if (!rate.allowed) {
      setErrorMsg(`Aguarde ${rate.waitSeconds}s antes de enviar outra reserva.`);
      return;
    }

    setSubmitting(true);
    try {
      recordReservationAttempt();
      const created = await reserveProductAtomic({
        productId: product.id,
        reserverName: trimmedName,
        reserverWhatsapp: phoneCheck.cleaned,
        durationHours: settings.reservationHours,
      });
      setReceipt(created);
      onReservedSuccess(created);
    } catch (err) {
      let friendly = 'Não foi possível concluir a reserva agora. Tente novamente.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          friendly = parsed.error?.includes('permission')
            ? 'Este item não pôde ser reservado (pode já ter sido reservado por outra pessoa).'
            : parsed.error || err.message;
        } catch {
          friendly = err.message;
        }
      }
      setErrorMsg(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171923]/65 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reserve-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FFFDF8] rounded-2xl border border-[#171923]/15 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[#FAF3E6] border-b border-[#171923]/10">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#F46B35]" />
            <h2 id="reserve-modal-title" className="font-display font-bold text-base text-[#171923]">
              Reservar este presente
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de reserva"
            className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[#171923]/70 hover:bg-[#171923]/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {receipt ? (
            <div className="text-center space-y-4 py-2">
              <div className="w-12 h-12 rounded-2xl bg-[#276C79]/15 text-[#276C79] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="font-display text-2xl font-extrabold text-[#171923]">
                Presente reservado com sucesso! 🎉
              </h3>
              <p className="text-sm text-[#171923]/80 leading-relaxed">
                O item <strong>{product.name}</strong> foi reservado para você pelas próximas{' '}
                <strong className="font-mono tabular-nums">{settings.reservationHours} horas</strong>{' '}
                para evitar presentes duplicados.
              </p>
              <div className="rounded-xl bg-[#FAF3E6] border border-[#171923]/10 p-4 text-left text-xs text-[#171923]/80 space-y-1.5">
                <p className="font-semibold text-[#171923] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#F46B35]" />
                  Expira em:{' '}
                  <span className="font-mono tabular-nums">
                    {new Date(receipt.expiresAtMs).toLocaleString('pt-BR')}
                  </span>
                </p>
                <p>
                  A reserva não representa uma compra confirmada. Se mudar de ideia, você pode
                  cancelar antecipadamente direto no card do produto neste navegador.
                </p>
              </div>
              <DeliveryAddressBox variant="compact" />
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-[#171923] text-[#FFFDF8] text-sm font-bold hover:bg-[#276C79] transition-colors cursor-pointer"
              >
                Voltar para a lista
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="rounded-xl bg-[#FAF3E6] border border-[#171923]/10 p-3.5">
                <p className="text-xs font-semibold text-[#171923]/60">Item selecionado</p>
                <p className="font-display font-bold text-sm text-[#171923] mt-0.5">
                  {product.name}
                </p>
                <p className="text-xs text-[#171923]/70 mt-1">
                  Prazo da reserva temporária:{' '}
                  <strong className="font-mono tabular-nums">
                    {settings.reservationHours} horas
                  </strong>
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#F46B35]/12 border border-[#F46B35]/35 px-4 py-3 text-sm text-[#9c2f06] font-medium"
                >
                  {errorMsg}
                </div>
              )}

              <div>
                <label htmlFor="res-name" className="block text-xs font-bold text-[#171923] mb-1.5">
                  Seu primeiro nome *
                </label>
                <input
                  id="res-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Mariana"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm text-[#171923] focus:border-[#276C79]"
                />
              </div>

              <div>
                <label
                  htmlFor="res-whatsapp"
                  className="block text-xs font-bold text-[#171923] mb-1.5"
                >
                  Seu WhatsApp para contato *
                </label>
                <input
                  id="res-whatsapp"
                  type="tel"
                  required
                  maxLength={30}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="(14) 99999-9999"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm text-[#171923] focus:border-[#276C79]"
                />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#171923]/65">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#276C79] shrink-0" />
                  Seu nome e WhatsApp não aparecem publicamente — somente o administrador verá ao fazer login no painel.
                </p>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/12 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmedIntent}
                  onChange={(e) => setConfirmedIntent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#276C79] rounded shrink-0"
                />
                <span className="text-xs text-[#171923]/85 leading-relaxed">
                  Confirmo minha intenção de presentear o Caio com este item. Entendo que esta
                  reserva dura <strong>{settings.reservationHours} horas</strong>, não é uma compra
                  confirmada e será liberada automaticamente após o prazo.
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[#171923]/15 text-sm font-semibold text-[#171923] hover:bg-[#FAF3E6] transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F46B35] text-[#FFFDF8] text-sm font-bold hover:bg-[#dc5723] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  {submitting ? 'Confirmando reserva...' : 'Confirmar reserva'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
