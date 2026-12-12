import React from 'react';
import { ArrowLeft, HardHat } from 'lucide-react';
import { LeviLogo } from './LeviLogo';

interface NotFoundPageProps {
  onGoHome: () => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ onGoHome }) => {
  return (
    <div className="min-h-screen bg-levi-vintage flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-[#FFFDF8] border border-[#171923]/15 rounded-2xl p-8 space-y-5 shadow-xs">
        <div className="flex justify-center">
          <LeviLogo size="md" />
        </div>
        <div className="w-14 h-14 rounded-2xl bg-[#FFBF27]/25 text-[#171923] flex items-center justify-center mx-auto">
          <HardHat className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs font-bold text-[#F46B35]">ERRO 404</p>
          <h1 className="font-display text-2xl font-extrabold text-[#171923]">
            Ops! Esse cômodo não existe na planta!
          </h1>
          <p className="text-sm text-[#171923]/75 leading-relaxed">
            O endereço que você tentou acessar não foi encontrado na Casa do Levi. Que tal voltar
            para a lista de presentes?
          </p>
        </div>
        <button
          type="button"
          onClick={onGoHome}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#171923] text-[#FFFDF8] text-sm font-bold hover:bg-[#276C79] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para a Casa do Levi
        </button>
      </div>
    </div>
  );
};
