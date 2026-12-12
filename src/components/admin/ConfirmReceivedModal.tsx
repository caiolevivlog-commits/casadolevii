import React, { useEffect, useState } from 'react';
import { PartyPopper, X } from 'lucide-react';
import { confirmGiftReceivedAdmin } from '../../lib/firestoreService';
import type { Product } from '../../lib/types';

interface ConfirmReceivedModalProps {
  product: Product | null;
  defaultGiverName?: string;
  reservationId?: string | null;
  actorUid: string;
  actorEmail: string;
  onClose: () => void;
  onConfirmed: (msg: string) => void;
}

export const ConfirmReceivedModal: React.FC<ConfirmReceivedModalProps> = ({
  product,
  defaultGiverName = '',
  reservationId = null,
  actorUid,
  actorEmail,
  onClose,
  onConfirmed,
}) => {
  const [giverName, setGiverName] = useState(defaultGiverName);
  const [showGiverName, setShowGiverName] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setGiverName(defaultGiverName);
    setShowGiverName(false);
    setNotes('');
    setErrorMsg(null);
  }, [product?.id, defaultGiverName]);

  if (!product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giverName.trim()) {
      setErrorMsg('Informe o nome do presenteador (mesmo que escolha não exibir publicamente).');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await confirmGiftReceivedAdmin({
        product,
        giverName: giverName.trim(),
        showGiverName,
        notes: notes.trim(),
        reservationId,
        actorUid,
        actorEmail,
      });
      onConfirmed(`"${product.name}" marcado como JÁ GANHEI! 🎉`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao confirmar recebimento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171923]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-received-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#FFFDF8] rounded-2xl border border-[#171923]/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[#FAF3E6] border-b border-[#171923]/10">
          <div className="flex items-center gap-2">
            <PartyPopper className="w-5 h-5 text-[#276C79]" />
            <h2 id="confirm-received-title" className="font-display font-bold text-base text-[#171923]">
              Confirmar presente recebido
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[#171923]/70 hover:bg-[#171923]/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-xl bg-[#FAF3E6] p-3.5 border border-[#171923]/10">
            <p className="text-xs text-[#171923]/60">Produto</p>
            <p className="font-display font-bold text-sm text-[#171923]">{product.name}</p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#F46B35]/12 border border-[#F46B35]/35 px-4 py-3 text-xs text-[#9c2f06]">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">
              Nome do presenteador *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={giverName}
              onChange={(e) => setGiverName(e.target.value)}
              placeholder="Ex.: Mariana"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
            />
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/12 cursor-pointer">
            <input
              type="checkbox"
              checked={showGiverName}
              onChange={(e) => setShowGiverName(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#276C79]"
            />
            <span className="text-xs text-[#171923]/85 leading-relaxed">
              <strong>Autorizo exibir o nome publicamente no site.</strong>
              <br />
              Se desmarcado, o site exibirá apenas a mensagem de agradecimento sem divulgar o nome.
            </span>
          </label>

          <div>
            <label className="block text-xs font-bold text-[#171923] mb-1">
              Observações internas (privadas — somente admin vê)
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Chegou via Mercado Livre em perfeito estado."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#171923]/20 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#171923]/15 text-sm font-semibold text-[#171923] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#276C79] text-[#FFFDF8] text-sm font-bold hover:bg-[#1e5560] cursor-pointer disabled:opacity-50"
            >
              <PartyPopper className="w-4 h-4" />
              {saving ? 'Confirmando...' : 'Marcar como JÁ GANHEI!'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
