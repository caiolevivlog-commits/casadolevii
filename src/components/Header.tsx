import React, { useState } from 'react';
import { Menu, X, Gift } from 'lucide-react';
import { buildPixWhatsAppUrl } from '../lib/constants';
import type { SiteSettings } from '../lib/types';
import { LeviLogo } from './LeviLogo';

interface HeaderProps {
  settings: SiteSettings;
  onNavigateHome?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ settings, onNavigateHome }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pixUrl = buildPixWhatsAppUrl(settings.whatsappNumber, settings.pixWhatsappMessage);

  const navItems = [
    { label: 'Início', href: '#inicio' },
    { label: 'Lista de presentes', href: '#presentes' },
    { label: 'Como funciona', href: '#como-funciona' },
    { label: 'Nossa missão', href: '#missao' },
    { label: 'Instagram', href: '#instagram' },
  ];

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
    if (onNavigateHome) onNavigateHome();
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF3E6]/95 backdrop-blur-md border-b border-[#171923]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#inicio"
          onClick={handleLinkClick}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#276C79] rounded-lg"
          aria-label="Casa do Levi — Início"
        >
          <LeviLogo customLogoUrl={settings.customLogoUrl} size="sm" />
        </a>

        {/* Zone 2: 5 clean single-line text nav links */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#171923]/80"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={handleLinkClick}
              className="whitespace-nowrap shrink-0 hover:text-[#F46B35] transition-colors py-1 border-b-2 border-transparent hover:border-[#F46B35]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary CTA action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={pixUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#276C79] text-[#FFFDF8] text-sm font-semibold hover:bg-[#1e5560] transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <Gift className="w-4 h-4 shrink-0" />
            Presentear com Pix
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[#171923]/15 bg-[#FFFDF8] text-[#171923] hover:bg-[#FFBF27]/30 transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#FFFDF8] border-b border-[#171923]/12 px-4 py-4 shadow-md">
          <nav className="flex flex-col gap-1" aria-label="Menu mobile">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={handleLinkClick}
                className="px-3 py-3 rounded-xl text-base font-semibold text-[#171923] hover:bg-[#F5E9D5] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-3 mt-2 border-t border-[#171923]/10">
              <a
                href={pixUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#276C79] text-[#FFFDF8] text-sm font-semibold hover:bg-[#1e5560] transition-colors"
              >
                <Gift className="w-4 h-4" />
                Presentear com Pix
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
