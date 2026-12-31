/**
 * Hardened Mercado Livre daily price, coupon & lightning-deal fetcher with strict
 * host allowlisting, manual redirect validation, bounded concurrency, and 1x/day
 * Brasília-day TTL caching.
 * Uses only standard Web APIs (fetch, URL, AbortController) so it works identically
 * in Express (server.ts) and Vercel serverless functions (api/meli-prices.ts).
 */

export const ALLOWED_MELI_HOSTS = new Set([
  'meli.la',
  'mercadolivre.com.br',
  'www.mercadolivre.com.br',
  'produto.mercadolivre.com.br',
  'lista.mercadolivre.com.br',
]);

export interface MeliPriceRequestItem {
  id: string;
  url: string;
}

export interface MeliOfferData {
  price: number;
  previousPrice: number | null;
  discountLabel: string | null;
  hasCoupon: boolean;
  couponLabel: string | null;
  isLightningDeal: boolean;
  dealLabel: string | null;
}

export interface MeliPreviewResult {
  ok: boolean;
  title?: string;
  price?: number | null;
  offer?: MeliOfferData | null;
  imageUrl?: string;
  error?: string;
}

export interface MeliBatchPricesResult {
  prices: Record<string, number>;
  offers: Record<string, MeliOfferData>;
  syncDate: string;
  updatedAt: string;
}

interface OfferCacheEntry {
  offer: MeliOfferData | null;
  fetchedAt: number;
  syncDate: string;
}

const DAILY_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 1x per day (24 hours)
const FAILED_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes backoff on temporary failure
const MAX_CACHE_ENTRIES = 250;
const MAX_ITEMS_PER_BATCH = 80;
const FETCH_CONCURRENCY = 6;
const FETCH_TIMEOUT_MS = 7000;
const MAX_REDIRECT_HOPS = 4;

const offerCache = new Map<string, OfferCacheEntry>();
const inFlightRequests = new Map<string, Promise<MeliOfferData | null>>();

export function getBrasiliaDateKey(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2000) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isAllowedMeliUrl(raw: string): URL | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443') return null;
    if (!ALLOWED_MELI_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function stripTags(str: string): string {
  return decodeHtmlEntities(str.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function parseBrazilianPrice(rawNumber: string): number | null {
  const normalized = rawNumber.replace(/\./g, '').replace(',', '.').trim();
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1_000_000) return null;
  return Math.round(parsed * 100) / 100;
}

function extractPriceFromHtml(html: string, ogTitle: string): number | null {
  // 1. Standard Mercado Livre social/share og:title suffix: "... - R$ 1.234,56"
  const ogTitlePriceMatch = ogTitle.match(/-\s*R\$\s*([\d.]+(?:,\d{1,2})?)\s*$/);
  if (ogTitlePriceMatch) {
    const p = parseBrazilianPrice(ogTitlePriceMatch[1]);
    if (p !== null) return p;
  }

  // 2. og:description fallback: "R$ 1.234,56 no Mercado Livre"
  const ogDescRaw =
    html.match(/<meta[^>]+property="og:description"[^>]+content="([^"]+)"/i)?.[1] ||
    html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:description"/i)?.[1] ||
    '';
  if (ogDescRaw) {
    const ogDesc = decodeHtmlEntities(ogDescRaw);
    const descMatch = ogDesc.match(/R\$\s*([\d.]+(?:,\d{1,2})?)/);
    if (descMatch) {
      const p = parseBrazilianPrice(descMatch[1]);
      if (p !== null) return p;
    }
  }

  // 3. Schema.org JSON-LD Product offers.price (standard ML product pages)
  const ldRegex = /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null = ldRegex.exec(html);
  while (match !== null) {
    try {
      const parsed = JSON.parse(match[1]) as unknown;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const entry of items) {
        if (entry && typeof entry === 'object') {
          const obj = entry as { offers?: { price?: unknown } };
          const rawPrice = obj.offers?.price;
          const numeric =
            typeof rawPrice === 'number'
              ? rawPrice
              : typeof rawPrice === 'string'
                ? Number(rawPrice)
                : NaN;
          if (Number.isFinite(numeric) && numeric > 0 && numeric <= 1_000_000) {
            return Math.round(numeric * 100) / 100;
          }
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
    match = ldRegex.exec(html);
  }

  // 4. itemprop="price" meta tag fallback
  const metaPrice =
    html.match(/<meta[^>]+itemprop="price"[^>]+content="([^"]+)"/i)?.[1] ||
    html.match(/<meta[^>]+content="([^"]+)"[^>]+itemprop="price"/i)?.[1] ||
    '';
  if (metaPrice) {
    const numeric = Number(metaPrice);
    if (Number.isFinite(numeric) && numeric > 0 && numeric <= 1_000_000) {
      return Math.round(numeric * 100) / 100;
    }
  }

  return null;
}

/**
 * Slices strictly the featured listing block (poly-card--xlarge on meli.la social links,
 * or the primary PDP price/header area on direct product pages) so recommendation carousels
 * and page footers never cause false coupon or lightning-deal positives.
 */
function extractFeaturedCardSnippet(html: string): string {
  const featuredIdx = html.indexOf('poly-card--xlarge');
  if (featuredIdx >= 0) {
    const afterStart = featuredIdx + 40;
    const nextCard = html.indexOf('poly-card ', afterStart);
    const sectionEnd = html.indexOf('</section>', afterStart);
    const candidates = [nextCard, sectionEnd].filter((i) => i > featuredIdx);
    const endIdx = candidates.length > 0 ? Math.min(...candidates) : featuredIdx + 5500;
    return html.slice(featuredIdx, Math.min(endIdx, featuredIdx + 6500));
  }

  // Direct PDP page fallback (ui-pdp-container__col / ui-pdp-price)
  const pdpIdx = html.indexOf('ui-pdp-header');
  if (pdpIdx >= 0) {
    return html.slice(pdpIdx, pdpIdx + 12000);
  }

  return '';
}

function extractOfferMetadata(html: string, currentPrice: number): MeliOfferData {
  const card = extractFeaturedCardSnippet(html);
  if (!card) {
    return {
      price: currentPrice,
      previousPrice: null,
      discountLabel: null,
      hasCoupon: false,
      couponLabel: null,
      isLightningDeal: false,
      dealLabel: null,
    };
  }

  // Previous price (strikethrough)
  let previousPrice: number | null = null;
  const prevBlock =
    card.match(/poly-price__previous[\s\S]{0,650}?<\/s>/i)?.[0] ||
    card.match(/andes-money-amount--previous[\s\S]{0,650}?<\/s>/i)?.[0] ||
    '';
  if (prevBlock) {
    const frac = prevBlock.match(/andes-money-amount__fraction[^>]*>([\d.]+)</i)?.[1];
    const cents = prevBlock.match(/andes-money-amount__cents[^>]*>(\d{1,2})</i)?.[1];
    if (frac) {
      const parsedPrev = parseBrazilianPrice(cents ? `${frac},${cents}` : frac);
      if (parsedPrev !== null && parsedPrev > currentPrice) {
        previousPrice = parsedPrev;
      }
    }
  }

  // Discount label (e.g. "48% OFF com Cupom", "38% OFF", "34% OFF no Pix")
  const rawDiscount = card.match(/andes-money-amount__discount[^>]*>([^<]+)</i)?.[1];
  const discountLabel = rawDiscount ? decodeHtmlEntities(rawDiscount).trim().slice(0, 60) : null;

  // Highlight badge (e.g. "OFERTA RELÂMPAGO", "OFERTA DO DIA", "MAIS VENDIDO")
  const rawHighlight =
    card.match(/poly-component__highlight[^>]*>([^<]+)</i)?.[1] ||
    card.match(/ui-pdp-promotions-pill-label[^>]*>([^<]+)</i)?.[1] ||
    '';
  const highlightText = rawHighlight ? decodeHtmlEntities(rawHighlight).trim().slice(0, 60) : '';

  // Lightning deal detection (strictly on the featured product card)
  const isLightningDeal =
    /oferta\s+rel[aâ]mpago|rel[aâ]mpago/i.test(highlightText) ||
    /oferta\s+rel[aâ]mpago/i.test(card);

  const dealLabel = isLightningDeal
    ? 'OFERTA RELÂMPAGO'
    : /oferta\s+do\s+dia/i.test(highlightText)
      ? 'OFERTA DO DIA'
      : null;

  // Coupon detection (strictly on the featured product card)
  let couponLabel: string | null = null;
  if (discountLabel && /cupom/i.test(discountLabel)) {
    couponLabel = discountLabel;
  }

  if (!couponLabel) {
    const couponBlock =
      card.match(/poly-component__coupon[\s\S]{0,450}?<\/(?:div|span)>/i)?.[0] ||
      card.match(/ui-vpp-coupons[\s\S]{0,450}?<\/(?:div|span)>/i)?.[0] ||
      '';
    if (couponBlock) {
      const cleaned = stripTags(couponBlock).slice(0, 64);
      if (cleaned && /cupom|off|r\$/i.test(cleaned)) {
        couponLabel = cleaned;
      }
    }
  }

  if (!couponLabel) {
    const inlineCoupon = card.match(
      /(?:aplicar\s+cupom[^<]{0,40}|cupom\s+(?:de\s+)?(?:R\$\s*[\d.,]+|\d+%)[^<]{0,25}|\d+%\s*OFF\s*com\s*cupom)/i
    )?.[0];
    if (inlineCoupon) {
      couponLabel = decodeHtmlEntities(inlineCoupon).trim().slice(0, 64);
    }
  }

  const hasCoupon = Boolean(couponLabel);

  return {
    price: currentPrice,
    previousPrice,
    discountLabel,
    hasCoupon,
    couponLabel,
    isLightningDeal,
    dealLabel,
  };
}

export async function fetchSafeMeliPreview(rawUrl: string): Promise<MeliPreviewResult> {
  let current = isAllowedMeliUrl(rawUrl);
  if (!current) {
    return { ok: false, error: 'Informe um link https:// válido do Mercado Livre ou meli.la.' };
  }

  try {
    let response: Response | null = null;
    for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop += 1) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      response = await fetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'pt-BR,pt;q=0.9',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.status >= 300 && response.status < 400) {
        const nextLoc = response.headers.get('location');
        if (!nextLoc) break;
        const resolved = new URL(nextLoc, current);
        const validated = isAllowedMeliUrl(resolved.toString());
        if (!validated) {
          return {
            ok: false,
            error: 'Redirecionamento fora dos domínios oficiais do Mercado Livre.',
          };
        }
        current = validated;
        continue;
      }
      break;
    }

    if (!response || !response.ok) {
      return { ok: false, error: 'Não foi possível carregar o anúncio no Mercado Livre.' };
    }

    const html = await response.text();
    const ogTitleRaw =
      html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i)?.[1] ||
      html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:title"/i)?.[1] ||
      '';
    const ogImg =
      html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)?.[1] ||
      html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i)?.[1] ||
      '';
    const ogTitle = decodeHtmlEntities(ogTitleRaw).trim();

    if (!ogTitle || ogTitle.toLowerCase().includes('minhas listas de recomenda')) {
      return {
        ok: false,
        error: 'Anúncio pausado ou indisponível no Mercado Livre no momento.',
      };
    }

    const price = extractPriceFromHtml(html, ogTitle);
    const offer = price !== null ? extractOfferMetadata(html, price) : null;
    const priceSuffixMatch = ogTitle.match(/-\s*R\$\s*([\d.]+(?:,\d{1,2})?)\s*$/);
    const title = priceSuffixMatch ? ogTitle.slice(0, priceSuffixMatch.index).trim() : ogTitle;

    const safeImg = isSafeHttpsUrl(ogImg) && !ogImg.includes('{sanitized_title}') ? ogImg : '';
    return { ok: true, title: title.slice(0, 140), price, offer, imageUrl: safeImg };
  } catch {
    return { ok: false, error: 'Tempo esgotado ao consultar o anúncio do Mercado Livre.' };
  }
}

function setBoundedCache(urlKey: string, offer: MeliOfferData | null, syncDate: string): void {
  if (offerCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = offerCache.keys().next().value;
    if (oldestKey) offerCache.delete(oldestKey);
  }
  offerCache.set(urlKey, { offer, fetchedAt: Date.now(), syncDate });
}

async function fetchCachedSingleOffer(
  canonicalUrl: string,
  forceRefresh = false
): Promise<MeliOfferData | null> {
  const now = Date.now();
  const todayKey = getBrasiliaDateKey();
  const cached = offerCache.get(canonicalUrl);

  if (cached && !forceRefresh) {
    if (cached.offer !== null) {
      // Reuse cached daily offer for the entire Brasília calendar day (1x/day sync)
      if (cached.syncDate === todayKey && now - cached.fetchedAt < DAILY_CACHE_TTL_MS) {
        return cached.offer;
      }
    } else if (now - cached.fetchedAt < FAILED_CACHE_TTL_MS) {
      return null;
    }
  }

  const existingPromise = inFlightRequests.get(canonicalUrl);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    const preview = await fetchSafeMeliPreview(canonicalUrl);
    const resolvedOffer =
      preview.ok && preview.offer && Number.isFinite(preview.offer.price) && preview.offer.price > 0
        ? preview.offer
        : null;
    setBoundedCache(canonicalUrl, resolvedOffer, todayKey);
    return resolvedOffer;
  })().finally(() => {
    inFlightRequests.delete(canonicalUrl);
  });

  inFlightRequests.set(canonicalUrl, promise);
  return promise;
}

export function sanitizeBatchItems(rawItems: unknown): MeliPriceRequestItem[] {
  if (!Array.isArray(rawItems)) return [];
  const seenIds = new Set<string>();
  const valid: MeliPriceRequestItem[] = [];

  for (const entry of rawItems) {
    if (valid.length >= MAX_ITEMS_PER_BATCH) break;
    if (!entry || typeof entry !== 'object') continue;
    const { id, url } = entry as { id?: unknown; url?: unknown };
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) continue;
    if (seenIds.has(id)) continue;
    const parsedUrl = isAllowedMeliUrl(typeof url === 'string' ? url : '');
    if (!parsedUrl) continue;

    seenIds.add(id);
    valid.push({ id, url: parsedUrl.toString() });
  }

  return valid;
}

export async function fetchBatchMeliPrices(
  rawItems: unknown,
  forceRefresh = false
): Promise<MeliBatchPricesResult> {
  const items = sanitizeBatchItems(rawItems);
  const prices: Record<string, number> = {};
  const offers: Record<string, MeliOfferData> = {};
  const syncDate = getBrasiliaDateKey();

  if (items.length === 0) {
    return { prices, offers, syncDate, updatedAt: new Date().toISOString() };
  }

  let cursor = 0;
  const workerCount = Math.min(FETCH_CONCURRENCY, items.length);

  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const item = items[idx];
      if (!item) break;
      const liveOffer = await fetchCachedSingleOffer(item.url, forceRefresh);
      if (liveOffer !== null) {
        prices[item.id] = liveOffer.price;
        offers[item.id] = liveOffer;
      }
    }
  });

  await Promise.all(workers);

  return {
    prices,
    offers,
    syncDate,
    updatedAt: new Date().toISOString(),
  };
}
