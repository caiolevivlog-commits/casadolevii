import React, { useState } from 'react';
import { Check, Copy, MapPin } from 'lucide-react';
import { DELIVERY_ADDRESS } from '../lib/constants';

interface DeliveryAddressBoxProps {
  variant?: 'banner' | 'compact';
}

export const DeliveryAddressBox: React.FC<DeliveryAddressBoxProps> = ({ variant = 'banner' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(DELIVERY_ADDRESS.fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = DELIVERY_ADDRESS.fullText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  if (variant === 'compact') {
    return (
      <div className="rounded-xl bg-[#FAF3E6] border border-[#171923]/12 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
        <div className="flex items-start gap-2.5 min-w-0">
          <MapPin className="w-4 h-4 text-[#276C79] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-[#171923]/85 min-w-0">
            <p className="font-bold text-[#171923]">Endereço para entrega direta</p>
            <p className="mt-0.5">
              {DELIVERY_ADDRESS.street} · {DELIVERY_ADDRESS.neighborhood}
            </p>
            <p className="font-mono text-[11px] font-semibold text-[#276C79]">
              CEP: {DELIVERY_ADDRESS.cep}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            copied
              ? 'bg-[#276C79] text-[#FFFDF8]'
              : 'bg-[#FFFDF8] text-[#171923] border border-[#171923]/15 hover:border-[#276C79] hover:text-[#276C79]'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              Endereço copiado!
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copiar endereço
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-6 bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
      <div className="flex items-start gap-4 min-w-0">
        <div className="w-11 h-11 rounded-xl bg-[#276C79]/12 text-[#276C79] flex items-center justify-center shrink-0">
          <MapPin className="w-5 h-5" />
        </div>
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-bold tracking-wide text-[#276C79]">
            Entrega direta na Casa do Levi
          </p>
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#171923]">
            Quer mandar o presente direto para o meu endereço? 📦
          </h3>
          <div className="pt-1 text-sm text-[#171923]/85 space-y-0.5">
            <p className="font-semibold text-[#171923]">{DELIVERY_ADDRESS.street}</p>
            <p>
              {DELIVERY_ADDRESS.neighborhood} ·{' '}
              <span className="font-mono font-semibold text-[#171923]">
                CEP: {DELIVERY_ADDRESS.cep}
              </span>
            </p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleCopy}
        className={`w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          copied
            ? 'bg-[#276C79] text-[#FFFDF8]'
            : 'bg-[#171923] text-[#FFFDF8] hover:bg-[#F46B35]'
        }`}
      >
        {copied ? (
          <>
            <Check className="w-4 h-4" />
            ENDEREÇO COPIADO!
          </>
        ) : (
          <>
            <Copy className="w-4 h-4" />
            COPIAR ENDEREÇO
          </>
        )}
      </button>
    </div>
  );
};
