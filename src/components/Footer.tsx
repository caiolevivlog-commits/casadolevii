import React from 'react';
import { ExternalLink, Instagram, Lock, MapPin, MessageCircle } from 'lucide-react';
import {
  buildPixWhatsAppUrl,
  DELIVERY_ADDRESS,
  normalizeInstagramHandle,
  normalizeInstagramUrl,
} from '../lib/constants';
import type { SiteSettings } from '../lib/types';
import { LeviLogo } from './LeviLogo';

interface FooterProps {
  settings: SiteSettings;
  onNavigateAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, onNavigateAdmin }) => {
  const pixUrl = buildPixWhatsAppUrl(settings.whatsappNumber, settings.pixWhatsappMessage);
  const instagramHandle = normalizeInstagramHandle(settings.instagramHandle);
  const instagramUrl = normalizeInstagramUrl(settings.instagramUrl);

  return (
    <footer className="mt-10 bg-[#171923] text-[#FFFDF8]">
      <div className="h-2 w-full levi-caution-strip" aria-hidden="true" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start pb-10 border-b border-[#FFFDF8]/12">
          <div className="md:col-span-6 space-y-3">
            <div className="inline-flex items-center gap-3">
              <LeviLogo customLogoUrl={settings.customLogoUrl} size="sm" showWordmark={false} />
              <span className="font-display text-2xl font-extrabold text-[#FFBF27]">
                CASA DO LEVI 🏠
              </span>
            </div>
            <p className="text-base font-semibold text-[#FFFDF8]">
              Uma casa nova, muitos sonhos e uma missão: sobreviver à vida adulta!
            </p>
            <p className="text-sm text-[#F5E9D5]/75">
              Construindo um sonho, agora com a ajuda de pessoas especiais. 💙
            </p>
            <div className="pt-2 inline-flex items-start gap-2 text-xs text-[#F5E9D5]/80">
              <MapPin className="w-4 h-4 text-[#FFBF27] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#FFFDF8]">Endereço para entrega:</strong>{' '}
                {DELIVERY_ADDRESS.street} — {DELIVERY_ADDRESS.neighborhood} · CEP:{' '}
                {DELIVERY_ADDRESS.cep}
              </span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <p className="font-display font-bold text-[#FFBF27]">Navegação</p>
            <ul className="space-y-2 text-[#F5E9D5]/80">
              <li>
                <a href="#inicio" className="hover:text-[#FFBF27] transition-colors">
                  Início
                </a>
              </li>
              <li>
                <a href="#presentes" className="hover:text-[#FFBF27] transition-colors">
                  Lista de presentes
                </a>
              </li>
              <li>
                <a href="#como-funciona" className="hover:text-[#FFBF27] transition-colors">
                  Como funciona
                </a>
              </li>
              <li>
                <a href="#missao" className="hover:text-[#FFBF27] transition-colors">
                  Nossa missão
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <p className="font-display font-bold text-[#FFBF27]">Conecte-se</p>
            <div className="flex flex-col gap-2.5">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[#F5E9D5]/85 hover:text-[#FFBF27] transition-colors"
              >
                <Instagram className="w-4 h-4 shrink-0" />
                <span>{instagramHandle}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>
              <a
                href={pixUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[#F5E9D5]/85 hover:text-[#FFBF27] transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Presentear com Pix (WhatsApp)</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F5E9D5]/60">
          <p>© {new Date().getFullYear()} Casa do Levi — Caio Levi. Feito com carinho.</p>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="inline-flex items-center gap-1.5 text-[#F5E9D5]/70 hover:text-[#FFBF27] transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            Painel administrativo (/admin)
          </button>
        </div>
      </div>
    </footer>
  );
};
