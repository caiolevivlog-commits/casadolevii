import React from 'react';
import { ArrowDown, Hammer, Home, Sparkles } from 'lucide-react';
import { BRAND_ASSETS, normalizeInstagramHandle, normalizeInstagramUrl } from '../lib/constants';
import type { SiteSettings } from '../lib/types';

interface HeroSectionProps {
  settings: SiteSettings;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ settings }) => {
  const instagramUrl = normalizeInstagramUrl(settings.instagramUrl);
  const instagramHandle = normalizeInstagramHandle(settings.instagramHandle);
  return (
    <section id="inicio" className="relative overflow-hidden">
      {/* Subtle construction caution accent bar at the very top of the hero */}
      <div className="h-2.5 w-full levi-caution-strip opacity-90" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left column: Story & Primary CTA */}
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-bold tracking-wide text-[#276C79]">
              {settings.heroSlogan}
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold leading-[1.08] tracking-tight text-[#171923] levi-display-shadow">
              {settings.heroTitle}
            </h1>

            <p className="text-base sm:text-lg text-[#171923]/80 leading-relaxed max-w-2xl">
              {settings.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#presentes"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#F46B35] text-[#FFFDF8] font-display font-bold text-base hover:bg-[#dc5723] transition-transform duration-150 hover:-translate-y-0.5 shadow-sm whitespace-nowrap shrink-0"
              >
                {settings.heroCtaLabel}
              </a>

              <a
                href="#como-funciona"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#FFFDF8] text-[#171923] border border-[#171923]/15 font-semibold text-sm hover:border-[#276C79] hover:text-[#276C79] transition-colors whitespace-nowrap shrink-0"
              >
                Entenda como funciona
              </a>
            </div>

            {/* Quiet narrative transition line: Diário de uma Obra -> Montando Minha Casa */}
            <div className="pt-4 border-t border-[#171923]/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#171923]/70">
              <span className="inline-flex items-center gap-2">
                <Hammer className="w-4 h-4 text-[#F46B35]" />
                <span>Fase 1 concluída: Diário de uma Obra</span>
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-[#171923]/30">
                ·
              </span>
              <span className="inline-flex items-center gap-2 font-semibold text-[#276C79]">
                <Home className="w-4 h-4" />
                <span>Fase 2 em andamento: Montando Minha Casa</span>
              </span>
            </div>
          </div>

          {/* Right column: Official Casa do Levi Brand Visuals (Transition Board) */}
          <div className="lg:col-span-5">
            <div className="relative grid grid-cols-2 gap-3 sm:gap-4 items-stretch">
              {/* Card 1: Construindo um Sonho */}
              <div className="bg-[#FFFDF8] p-2 sm:p-2.5 rounded-2xl border border-[#171923]/15 shadow-sm -rotate-1 hover:rotate-0 transition-transform duration-200">
                <div className="aspect-square sm:aspect-[9/14] rounded-xl overflow-hidden bg-[#F5E9D5]">
                  <img
                    src={BRAND_ASSETS.houseFacade}
                    alt="Fachada da Casa do Levi — Construindo um Sonho"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <p className="mt-2 sm:mt-2.5 text-center text-xs font-semibold text-[#171923]/75">
                  Construindo um Sonho
                </p>
              </div>

              {/* Official Poster 2: Diário de uma Obra (links to Instagram profile) */}
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir perfil ${instagramHandle} no Instagram — Diário de uma Obra`}
                className="group block bg-[#FFFDF8] p-2 sm:p-2.5 rounded-2xl border border-[#171923]/15 shadow-sm rotate-1 translate-y-2 sm:translate-y-4 hover:rotate-0 hover:border-[#F46B35]/50 hover:shadow-md transition-all duration-200 cursor-pointer"
              >
                <div className="aspect-square sm:aspect-[9/14] rounded-xl overflow-hidden bg-[#F5E9D5]">
                  <img
                    src={BRAND_ASSETS.posterObra}
                    alt="Identidade oficial Vlog Casa do Levi — Diário de uma Obra"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <p className="mt-2 sm:mt-2.5 text-center text-xs font-semibold text-[#171923]/75 group-hover:text-[#F46B35] transition-colors">
                  Diário de uma Obra
                </p>
              </a>
            </div>
          </div>
        </div>

        {/* Main Campaign Banner: OPERAÇÃO CASA DO LEVI! */}
        <div className="mt-14 rounded-2xl bg-[#171923] text-[#FFFDF8] overflow-hidden border border-[#171923]">
          <div className="h-2 w-full levi-caution-strip" aria-hidden="true" />
          <div className="px-6 py-7 sm:px-9 sm:py-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFBF27] tracking-wide">
                <Sparkles className="w-4 h-4" />
                <span>Nova temporada do Vlog Casa do Levi</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#FFFDF8]">
                {settings.bannerTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#F5E9D5]/85">
                {settings.bannerSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="#presentes"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FFBF27] text-[#171923] font-bold text-sm hover:bg-[#f2b118] transition-colors whitespace-nowrap shrink-0"
              >
                Ver lista de presentes
                <ArrowDown className="w-4 h-4" />
              </a>
              <a
                href="#como-funciona"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#FFFDF8]/25 text-[#FFFDF8] font-semibold text-sm hover:bg-[#FFFDF8]/10 transition-colors whitespace-nowrap shrink-0"
              >
                Entenda como funciona
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
