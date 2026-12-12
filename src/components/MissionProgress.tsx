import React from 'react';
import { getProgressMessage } from '../lib/constants';
import type { MissionStats, SiteSettings } from '../lib/types';

interface MissionProgressProps {
  stats: MissionStats;
  settings: SiteSettings;
  isShowingDemo: boolean;
}

export const MissionProgress: React.FC<MissionProgressProps> = ({
  stats,
  settings,
  isShowingDemo,
}) => {
  const funMessage = getProgressMessage(stats.percentage, settings);
  const clampedPct = Math.max(0, Math.min(100, stats.percentage));

  return (
    <section id="missao" className="py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-6 sm:p-8 lg:p-10 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#171923]/10">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-bold tracking-wide text-[#276C79]">
                Placar em tempo real {isShowingDemo ? '· Modo demonstração' : ''}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171923]">
                COMO ESTÁ A MISSÃO CASA DO LEVI?
              </h2>
              <p className="text-sm sm:text-base text-[#171923]/75">{funMessage}</p>
            </div>

            <div className="text-left lg:text-right shrink-0">
              <p className="text-xs font-semibold text-[#171923]/60">Missão concluída</p>
              <p className="font-mono tabular-nums text-4xl sm:text-5xl font-bold text-[#F46B35]">
                {clampedPct}%
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-6">
            <div
              className="h-5 w-full rounded-full bg-[#F5E9D5] overflow-hidden border border-[#171923]/10 p-0.5"
              role="progressbar"
              aria-valuenow={clampedPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progresso da missão: ${clampedPct}% concluído`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FFBF27] via-[#F46B35] to-[#276C79] transition-all duration-500"
                style={{ width: `${Math.max(clampedPct, clampedPct > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>

          {/* 4-column clean KPI strip with hairline dividers (no nested cards inside cards) */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-[#171923]/10">
            <div>
              <p className="text-xs font-semibold text-[#171923]/60">Presentes cadastrados</p>
              <p className="mt-1 font-mono tabular-nums text-3xl font-bold text-[#171923]">
                {stats.total}
              </p>
              <p className="text-xs text-[#171923]/55 mt-0.5">Itens ativos na lista</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#276C79]">Presentes recebidos</p>
              <p className="mt-1 font-mono tabular-nums text-3xl font-bold text-[#276C79]">
                {stats.received}
              </p>
              <p className="text-xs text-[#171923]/55 mt-0.5">Já chegaram na casa nova</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#F46B35]">Reservados agora</p>
              <p className="mt-1 font-mono tabular-nums text-3xl font-bold text-[#F46B35]">
                {stats.reserved}
              </p>
              <p className="text-xs text-[#171923]/55 mt-0.5">
                Reserva temporária ({settings.reservationHours}h)
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#171923]/75">Disponíveis</p>
              <p className="mt-1 font-mono tabular-nums text-3xl font-bold text-[#171923]">
                {stats.available}
              </p>
              <p className="text-xs text-[#171923]/55 mt-0.5">Prontos para escolher</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
