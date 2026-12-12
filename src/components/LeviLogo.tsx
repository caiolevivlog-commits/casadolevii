import React from 'react';

interface LeviLogoProps {
  customLogoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

/**
 * Faithful geometric recreation of the official Casa do Levi vertical
 * "C + LEVI" line-art monogram shown in the brand reference artwork.
 */
export const LeviMonogramSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-10' }) => (
  <svg
    viewBox="0 0 80 104"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer stylized tall C wrapping LEVI */}
    <path
      d="M51 24C49 11 40 6 31 6C18 6 12 16 12 31V73C12 88 19 98 32 98C42 98 49 91 51 81"
      stroke="currentColor"
      strokeWidth="6.5"
      strokeLinecap="round"
    />
    {/* Tall L inside the C */}
    <path
      d="M23 23V75H43"
      stroke="currentColor"
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* E nestled inside the L */}
    <path
      d="M42 35H30V63H42M30 49H40"
      stroke="currentColor"
      strokeWidth="3.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* V + i on the right side matching the brand monogram */}
    <path
      d="M46 35L55 68L65 35"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M66 35V68"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
    />
    <circle cx="66" cy="24" r="3" fill="currentColor" />
  </svg>
);

export const LeviLogo: React.FC<LeviLogoProps> = ({
  customLogoUrl,
  size = 'md',
  showWordmark = true,
}) => {
  const iconSize = size === 'sm' ? 'w-6 h-8' : size === 'lg' ? 'w-11 h-14' : 'w-7 h-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      {customLogoUrl ? (
        <img
          src={customLogoUrl}
          alt="Casa do Levi"
          referrerPolicy="no-referrer"
          className={`${size === 'lg' ? 'h-12' : 'h-9'} w-auto object-contain rounded`}
        />
      ) : (
        <span className="inline-flex items-center justify-center rounded-lg bg-[#FFBF27] text-[#171923] px-1.5 py-0.5 border border-[#171923]/15">
          <LeviMonogramSvg className={iconSize} />
        </span>
      )}
      {showWordmark && (
        <span className={`font-display font-extrabold tracking-tight text-[#171923] ${textSize}`}>
          Casa do Levi
        </span>
      )}
    </span>
  );
};

/**
 * Hand-crafted Casa do Levi category illustration used as a resilient fallback
 * when a product has no photo uploaded yet or is a demonstration item.
 */
export const CategoryIllustration: React.FC<{
  categoryId: string;
  productName: string;
  isDemo?: boolean;
}> = ({ categoryId, productName, isDemo }) => {
  const renderMotif = () => {
    switch (categoryId) {
      case 'cozinha-e-eletrodomesticos':
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <rect x="26" y="16" width="68" height="60" rx="12" fill="#FFFDF8" stroke="#171923" strokeWidth="3" />
            <rect x="35" y="25" width="50" height="24" rx="6" fill="#276C79" stroke="#171923" strokeWidth="2.5" />
            <circle cx="46" cy="61" r="5" fill="#FFBF27" stroke="#171923" strokeWidth="2.5" />
            <circle cx="62" cy="61" r="5" fill="#F46B35" stroke="#171923" strokeWidth="2.5" />
            <path d="M74 61H83" stroke="#171923" strokeWidth="3" strokeLinecap="round" />
            <path d="M52 10L60 4L68 10" stroke="#F46B35" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'sala':
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <rect x="20" y="34" width="80" height="32" rx="10" fill="#276C79" stroke="#171923" strokeWidth="3" />
            <rect x="14" y="44" width="14" height="24" rx="6" fill="#FFBF27" stroke="#171923" strokeWidth="3" />
            <rect x="92" y="44" width="14" height="24" rx="6" fill="#FFBF27" stroke="#171923" strokeWidth="3" />
            <path d="M26 68V76M94 68V76" stroke="#171923" strokeWidth="3.5" strokeLinecap="round" />
            <rect x="38" y="20" width="44" height="14" rx="4" fill="#FFFDF8" stroke="#171923" strokeWidth="2.5" />
          </svg>
        );
      case 'quarto':
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <rect x="18" y="40" width="84" height="26" rx="6" fill="#FFFDF8" stroke="#171923" strokeWidth="3" />
            <rect x="24" y="26" width="30" height="14" rx="5" fill="#FFBF27" stroke="#171923" strokeWidth="2.5" />
            <rect x="66" y="26" width="30" height="14" rx="5" fill="#FFBF27" stroke="#171923" strokeWidth="2.5" />
            <path d="M18 52H102" stroke="#F46B35" strokeWidth="4" />
            <path d="M22 66V76M98 66V76" stroke="#171923" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        );
      case 'banheiro':
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <path d="M28 46H92C92 64 78 72 60 72C42 72 28 64 28 46Z" fill="#FFFDF8" stroke="#171923" strokeWidth="3" />
            <path d="M36 46V26C36 20 42 16 48 16H56" stroke="#276C79" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="62" cy="24" r="3" fill="#FFBF27" />
            <circle cx="68" cy="32" r="2.5" fill="#276C79" />
            <circle cx="56" cy="34" r="2.5" fill="#F46B35" />
          </svg>
        );
      case 'lavanderia':
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <rect x="30" y="14" width="60" height="64" rx="8" fill="#FFFDF8" stroke="#171923" strokeWidth="3" />
            <path d="M30 28H90" stroke="#171923" strokeWidth="2.5" />
            <circle cx="60" cy="52" r="16" fill="#276C79" stroke="#171923" strokeWidth="3" />
            <circle cx="60" cy="52" r="8" fill="#F5E9D5" stroke="#171923" strokeWidth="2" />
            <circle cx="42" cy="21" r="2.5" fill="#F46B35" />
            <circle cx="51" cy="21" r="2.5" fill="#FFBF27" />
          </svg>
        );
      case 'organizacao-e-limpeza':
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <rect x="26" y="34" width="68" height="40" rx="8" fill="#FFBF27" stroke="#171923" strokeWidth="3" />
            <rect x="22" y="24" width="76" height="12" rx="4" fill="#F46B35" stroke="#171923" strokeWidth="3" />
            <rect x="48" y="46" width="24" height="8" rx="4" fill="#FFFDF8" stroke="#171923" strokeWidth="2.5" />
            <path d="M88 12L91 18L97 21L91 24L88 30L85 24L79 21L85 18L88 12Z" fill="#276C79" />
          </svg>
        );
      case 'utensilios-domesticos':
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <rect x="28" y="34" width="56" height="36" rx="8" fill="#F46B35" stroke="#171923" strokeWidth="3" />
            <path d="M84 44H100" stroke="#171923" strokeWidth="4" strokeLinecap="round" />
            <path d="M24 34H88" stroke="#171923" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M48 24H64" stroke="#171923" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M44 16C44 12 48 12 48 16M58 14C58 10 62 10 62 14" stroke="#276C79" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 120 90" className="w-28 h-20" fill="none" aria-hidden="true">
            <path d="M26 46L60 18L94 46" stroke="#F46B35" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="34" y="42" width="52" height="34" rx="4" fill="#FFFDF8" stroke="#171923" strokeWidth="3" />
            <rect x="52" y="54" width="16" height="22" rx="2" fill="#FFBF27" stroke="#171923" strokeWidth="2.5" />
            <rect x="40" y="50" width="8" height="8" rx="1.5" fill="#276C79" />
            <rect x="72" y="50" width="8" height="8" rx="1.5" fill="#276C79" />
          </svg>
        );
    }
  };

  return (
    <div
      className="w-full h-full bg-[#FAF3E6] flex flex-col items-center justify-center p-6 text-center relative overflow-hidden"
      aria-label={productName}
    >
      <div className="mb-2">{renderMotif()}</div>
      <span className="text-xs font-medium text-[#171923]/60 line-clamp-1 max-w-[85%]">
        {isDemo ? 'Ilustração demonstrativa' : 'Foto cadastrável no /admin'}
      </span>
    </div>
  );
};
