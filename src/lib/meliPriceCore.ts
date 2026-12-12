/**
 * Hardened Mercado Livre live price fetcher with strict host allowlisting,
 * manual redirect validation, bounded concurrency, and in-memory TTL caching.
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

export interface MeliPreviewResult {
  ok: boolean;
  title?: string;
  price?: number | null;
  imageUrl?: string;
  error?: string;
}

export interface MeliBatchPricesResult {
  prices: Record<string, number>;
  updatedAt: string;
}

interface PriceCacheEntry {
  price: number | null;
  fetchedAt: number;
}

const PRICE_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const FAILED_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes backoff on temporary upstream failure
const MAX_CACHE_ENTRIES = 250;
const MAX_ITEMS_PER_BATCH = 80;
const FETCH_CONCURRENCY = 6;
const FETCH_TIMEOUT_MS = 7000;
const MAX_REDIRECT_HOPS = 4;

const priceCache = new Map<string, PriceCacheEntry>();
const inFlightRequests = new Map<string, Promise<number | null>>();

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
    const priceSuffixMatch = ogTitle.match(/-\s*R\$\s*([\d.]+(?:,\d{1,2})?)\s*$/);
    const title = priceSuffixMatch ? ogTitle.slice(0, priceSuffixMatch.index).trim() : ogTitle;

    const safeImg = isSafeHttpsUrl(ogImg) && !ogImg.includes('{sanitized_title}') ? ogImg : '';
    return { ok: true, title: title.slice(0, 140), price, imageUrl: safeImg };
  } catch {
    return { ok: false, error: 'Tempo esgotado ao consultar o anúncio do Mercado Livre.' };
  }
}

function setBoundedCache(urlKey: string, price: number | null): void {
  if (priceCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = priceCache.keys().next().value;
    if (oldestKey) priceCache.delete(oldestKey);
  }
  priceCache.set(urlKey, { price, fetchedAt: Date.now() });
}

async function fetchCachedSinglePrice(canonicalUrl: string, forceRefresh = false): Promise<number | null> {
  const now = Date.now();
  const cached = priceCache.get(canonicalUrl);
  if (cached && !forceRefresh) {
    const ttl = cached.price !== null ? PRICE_CACHE_TTL_MS : FAILED_CACHE_TTL_MS;
    if (now - cached.fetchedAt < ttl) {
      return cached.price;
    }
  }

  const existingPromise = inFlightRequests.get(canonicalUrl);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    const preview = await fetchSafeMeliPreview(canonicalUrl);
    const resolvedPrice =
      preview.ok && typeof preview.price === 'number' && Number.isFinite(preview.price) && preview.price > 0
        ? preview.price
        : null;
    setBoundedCache(canonicalUrl, resolvedPrice);
    return resolvedPrice;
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

  if (items.length === 0) {
    return { prices, updatedAt: new Date().toISOString() };
  }

  let cursor = 0;
  const workerCount = Math.min(FETCH_CONCURRENCY, items.length);

  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const item = items[idx];
      if (!item) break;
      const livePrice = await fetchCachedSinglePrice(item.url, forceRefresh);
      if (livePrice !== null) {
        prices[item.id] = livePrice;
      }
    }
  });

  await Promise.all(workers);

  return {
    prices,
    updatedAt: new Date().toISOString(),
  };
}
