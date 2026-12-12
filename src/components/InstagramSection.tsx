import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar, ExternalLink, Film, Images, Instagram, Play } from 'lucide-react';
import {
  normalizeInstagramHandle,
  normalizeInstagramUrl,
} from '../lib/constants';
import type { ManualInstagramPost, SiteSettings } from '../lib/types';
import { isSafeExternalHttpsUrl } from '../lib/validation';

declare global {
  interface Window {
    instgrm?: {
      Embeds?: {
        process: () => void;
      };
    };
  }
}

interface InstagramSectionProps {
  settings: SiteSettings;
}

interface ApiInstagramResponse {
  configured: boolean;
  source: 'meta_api' | 'behold_feed' | 'public_profile' | 'fallback';
  username?: string;
  syncedAt?: string;
  posts: ManualInstagramPost[];
}

const AUTO_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const FOCUS_REFRESH_THROTTLE_MS = 60 * 1000;
const INSTAGRAM_EMBED_SCRIPT_SRC = 'https://www.instagram.com/embed.js';

function formatPostDate(isoDate?: string): string {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

interface NativeProfileEmbedProps {
  profileUrl: string;
  displayName: string;
}

const InstagramNativeProfileEmbed: React.FC<NativeProfileEmbedProps> = ({
  profileUrl,
  displayName,
}) => {
  useEffect(() => {
    const processEmbed = () => {
      try {
        window.instgrm?.Embeds?.process();
      } catch {
        // Ignore third-party script timing errors
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${INSTAGRAM_EMBED_SCRIPT_SRC}"]`
    );

    if (existingScript) {
      processEmbed();
      const retryTimer = window.setTimeout(processEmbed, 250);
      return () => window.clearTimeout(retryTimer);
    }

    const script = document.createElement('script');
    script.src = INSTAGRAM_EMBED_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = processEmbed;
    document.body.appendChild(script);

    const retryTimer = window.setTimeout(processEmbed, 600);
    return () => {
      window.clearTimeout(retryTimer);
    };
  }, [profileUrl]);

  const canonicalPermalink = profileUrl.endsWith('/') ? profileUrl : `${profileUrl}/`;

  return (
    <div className="w-full [&_iframe]:!w-full [&_iframe]:!max-w-none [&_iframe]:!min-w-0">
      <blockquote
        className="instagram-media w-full max-w-none min-w-0 m-0 bg-[#FFFDF8] rounded-2xl border border-[#171923]/12 overflow-hidden"
        data-instgrm-permalink={`${canonicalPermalink}?utm_source=ig_embed&utm_campaign=loading`}
        data-instgrm-version="14"
      >
        <div className="p-6 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F46B35]/12 text-[#F46B35] flex items-center justify-center">
            <Instagram className="w-6 h-6" />
          </div>
          <p className="font-display text-lg font-extrabold text-[#171923]">
            {displayName} no Instagram
          </p>
          <p className="text-xs text-[#171923]/70">
            Carregando as publicações mais recentes de {displayName}...
          </p>
          <a
            href={canonicalPermalink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#F46B35] transition-colors"
          >
            <Instagram className="w-4 h-4" />
            <span>VER PUBLICAÇÕES DE {displayName.toUpperCase()}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </blockquote>
    </div>
  );
};

export const InstagramSection: React.FC<InstagramSectionProps> = ({ settings }) => {
  const [apiPosts, setApiPosts] = useState<ManualInstagramPost[]>([]);
  const [loading, setLoading] = useState(true);
  const lastFetchedAtRef = useRef<number>(0);

  const cleanHandle = normalizeInstagramHandle(settings.instagramHandle);
  const safeProfileUrl = normalizeInstagramUrl(settings.instagramUrl);

  const fetchLatestPosts = useCallback(async (isBackgroundRefresh = false) => {
    try {
      const res = await fetch('/api/instagram', { cache: 'no-store' });
      if (!res.ok) throw new Error('Falha ao consultar /api/instagram');
      const data = (await res.json()) as ApiInstagramResponse;
      lastFetchedAtRef.current = Date.now();
      if (
        data.source !== 'fallback' &&
        Array.isArray(data.posts) &&
        data.posts.length > 0
      ) {
        setApiPosts(data.posts.slice(0, 3));
      } else if (!isBackgroundRefresh) {
        setApiPosts([]);
      }
    } catch {
      if (!isBackgroundRefresh) {
        setApiPosts([]);
      }
    } finally {
      if (!isBackgroundRefresh) {
        setLoading(false);
      }
    }
  }, []);

  // Initial load + automatic periodic sync + automatic refresh when returning to the tab
  useEffect(() => {
    let active = true;

    const run = async (background: boolean) => {
      if (!active) return;
      await fetchLatestPosts(background);
    };

    void run(false);

    const intervalId = window.setInterval(() => {
      void run(true);
    }, AUTO_REFRESH_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastFetchedAtRef.current >= FOCUS_REFRESH_THROTTLE_MS
      ) {
        void run(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchLatestPosts]);

  const postsToDisplay: ManualInstagramPost[] =
    apiPosts.length > 0
      ? apiPosts
      : (settings.manualInstagramPosts || [])
          .filter((p) => p.imageUrl && isSafeExternalHttpsUrl(p.permalink))
          .slice(0, 3);

  return (
    <section id="instagram" className="py-10 sm:py-14 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 mb-7 sm:mb-9">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-bold tracking-wide text-[#F46B35]">
              Bastidores da casa nova · {cleanHandle}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#171923] leading-tight">
              ACOMPANHE O VLOG CASA DO LEVI 📸
            </h2>
            <p className="text-sm sm:text-base text-[#171923]/75 max-w-2xl">
              Cada parede pintada, cada móvel montado e cada presente recebido vira memória no
              nosso diário em <strong className="font-bold text-[#171923]">{cleanHandle}</strong>.
            </p>
          </div>

          <a
            href={safeProfileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#171923] text-[#FFFDF8] text-xs font-bold hover:bg-[#F46B35] transition-colors whitespace-nowrap shrink-0"
          >
            <Instagram className="w-4 h-4 shrink-0" />
            <span>SEGUIR {cleanHandle.toUpperCase()}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="aspect-square sm:aspect-[4/5] rounded-2xl bg-[#FFFDF8] border border-[#171923]/10 animate-pulse"
              />
            ))}
          </div>
        ) : postsToDisplay.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {postsToDisplay.map((post, index) => {
              const formattedDate = formatPostDate(post.timestamp);
              const isThirdOnTablet = postsToDisplay.length === 3 && index === 2;
              return (
                <a
                  key={post.id}
                  href={post.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group bg-[#FFFDF8] rounded-2xl border border-[#171923]/12 overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 ${
                    isThirdOnTablet ? 'sm:col-span-2 lg:col-span-1' : ''
                  }`}
                >
                  <div className="relative aspect-square sm:aspect-[4/5] w-full bg-[#FAF3E6] overflow-hidden">
                    <img
                      src={post.imageUrl}
                      alt={post.caption || `Publicação de ${cleanHandle}`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171923]/80 via-[#171923]/30 to-transparent p-3.5 sm:p-4 flex items-center justify-between gap-2 text-[#FFFDF8]">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        {post.mediaType === 'VIDEO' ? (
                          <>
                            <Film className="w-3.5 h-3.5 text-[#FFBF27]" />
                            Reels
                          </>
                        ) : post.mediaType === 'CAROUSEL_ALBUM' ? (
                          <>
                            <Images className="w-3.5 h-3.5 text-[#FFBF27]" />
                            Carrossel
                          </>
                        ) : (
                          <>
                            <Instagram className="w-3.5 h-3.5 text-[#FFBF27]" />
                            Foto
                          </>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold">
                        Ver no Instagram
                        <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    {post.mediaType === 'VIDEO' && (
                      <div className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#171923]/75 text-[#FFFDF8] flex items-center justify-center shadow-sm">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </div>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                    {post.caption ? (
                      <p className="text-xs sm:text-sm text-[#171923]/85 line-clamp-2 leading-relaxed">
                        {post.caption}
                      </p>
                    ) : (
                      <p className="text-xs sm:text-sm text-[#171923]/65">
                        Nova publicação de {cleanHandle} no Instagram.
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#171923]/55 pt-1 border-t border-[#171923]/8">
                      <span className="truncate">{cleanHandle}</span>
                      {formattedDate && (
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <Calendar className="w-3 h-3" />
                          {formattedDate}
                        </span>
                      )}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        ) : (
          /* Official live Instagram Profile Embed spanning the full page width */
          <div className="w-full bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#171923]/10">
              <div className="flex items-center gap-2 min-w-0">
                <Instagram className="w-4 h-4 text-[#F46B35] shrink-0" />
                <p className="font-display text-sm sm:text-base font-extrabold text-[#171923] truncate">
                  Últimas publicações · {cleanHandle}
                </p>
              </div>
              <a
                href={safeProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#276C79] hover:text-[#F46B35] transition-colors shrink-0"
              >
                <span>Abrir perfil</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <InstagramNativeProfileEmbed
              profileUrl={safeProfileUrl}
              displayName={cleanHandle}
            />
          </div>
        )}
      </div>
    </section>
  );
};
