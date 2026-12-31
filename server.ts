import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fetchBatchMeliPrices,
  fetchSafeMeliPreview,
  getBrasiliaDateKey,
} from './src/lib/meliPriceCore.ts';
import { OFFICIAL_CATALOG_SEED } from './src/lib/officialCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface InstagramMediaItem {
  id: string;
  caption: string;
  mediaType: 'IMAGE' | 'CAROUSEL_ALBUM' | 'VIDEO';
  imageUrl: string;
  permalink: string;
  timestamp: string;
}

type InstagramFeedSource = 'meta_api' | 'behold_feed' | 'public_profile' | 'fallback';

interface InstagramCache {
  fetchedAt: number;
  source: InstagramFeedSource;
  configured: boolean;
  posts: InstagramMediaItem[];
}

const DEFAULT_INSTAGRAM_USERNAME = 'casadolevii';
const INSTAGRAM_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes for near-real-time auto-updates
const PUBLIC_BACKOFF_TTL_MS = 15 * 60 * 1000; // 15 minutes backoff if Instagram rate-limits cloud IP

let instagramCache: InstagramCache | null = null;
let lastPublicFailureAt = 0;

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2000) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeInstagramUsername(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_INSTAGRAM_USERNAME;
  const cleaned = raw.trim().replace(/^@+/, '');
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(cleaned)) return DEFAULT_INSTAGRAM_USERNAME;
  return cleaned;
}

function isAllowedBeholdFeedUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname.toLowerCase() !== 'feeds.behold.so') return null;
    if (!/^\/[A-Za-z0-9_-]{6,80}$/.test(parsed.pathname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sortAndLimitThreePosts(items: InstagramMediaItem[]): InstagramMediaItem[] {
  return [...items]
    .sort((a, b) => {
      const ta = Date.parse(a.timestamp) || 0;
      const tb = Date.parse(b.timestamp) || 0;
      return tb - ta;
    })
    .slice(0, 3);
}

async function fetchFromMetaGraphApi(token: string): Promise<InstagramMediaItem[]> {
  const userId = process.env.INSTAGRAM_USER_ID?.trim();
  const endpoint =
    userId && /^\d{5,30}$/.test(userId)
      ? new URL(`https://graph.facebook.com/v21.0/${userId}/media`)
      : new URL('https://graph.instagram.com/me/media');

  endpoint.searchParams.set(
    'fields',
    'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp'
  );
  endpoint.searchParams.set('limit', '6');
  endpoint.searchParams.set('access_token', token);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);
  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    redirect: 'error',
    headers: { Accept: 'application/json' },
    signal: controller.signal,
  });
  clearTimeout(timeoutId);

  if (!response.ok) {
    throw new Error(`Instagram API HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: Array<{
      id?: string;
      caption?: string;
      media_type?: string;
      media_url?: string;
      thumbnail_url?: string;
      permalink?: string;
      timestamp?: string;
    }>;
  };

  const rawItems = Array.isArray(payload.data) ? payload.data : [];
  const posts: InstagramMediaItem[] = rawItems
    .map((item) => {
      const mediaType: 'IMAGE' | 'CAROUSEL_ALBUM' | 'VIDEO' =
        item.media_type === 'VIDEO'
          ? 'VIDEO'
          : item.media_type === 'CAROUSEL_ALBUM'
            ? 'CAROUSEL_ALBUM'
            : 'IMAGE';
      const chosenImage =
        mediaType === 'VIDEO'
          ? item.thumbnail_url || item.media_url || ''
          : item.media_url || item.thumbnail_url || '';

      if (!item.id || !isSafeHttpsUrl(chosenImage) || !isSafeHttpsUrl(item.permalink)) {
        return null;
      }

      return {
        id: String(item.id).slice(0, 64),
        caption: typeof item.caption === 'string' ? item.caption.slice(0, 220) : '',
        mediaType,
        imageUrl: chosenImage,
        permalink: item.permalink,
        timestamp: typeof item.timestamp === 'string' ? item.timestamp : new Date().toISOString(),
      };
    })
    .filter((entry): entry is InstagramMediaItem => entry !== null);

  return sortAndLimitThreePosts(posts);
}

async function fetchFromBeholdFeed(feedUrl: URL): Promise<InstagramMediaItem[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);
  const response = await fetch(feedUrl.toString(), {
    method: 'GET',
    redirect: 'error',
    headers: { Accept: 'application/json' },
    signal: controller.signal,
  });
  clearTimeout(timeoutId);

  if (!response.ok) {
    throw new Error(`Behold feed HTTP ${response.status}`);
  }

  const payload = (await response.json()) as
    | Array<Record<string, unknown>>
    | { posts?: Array<Record<string, unknown>> };
  const rawItems = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.posts)
      ? payload.posts
      : [];

  const posts: InstagramMediaItem[] = rawItems
    .map((item) => {
      const mediaTypeRaw = String(item.mediaType ?? item.media_type ?? 'IMAGE').toUpperCase();
      const mediaType: 'IMAGE' | 'CAROUSEL_ALBUM' | 'VIDEO' =
        mediaTypeRaw === 'VIDEO'
          ? 'VIDEO'
          : mediaTypeRaw === 'CAROUSEL_ALBUM'
            ? 'CAROUSEL_ALBUM'
            : 'IMAGE';

      const sizes = item.sizes as
        | { medium?: { mediaUrl?: string }; large?: { mediaUrl?: string } }
        | undefined;
      const thumb = String(item.thumbnailUrl ?? item.thumbnail_url ?? '');
      const media = String(
        sizes?.medium?.mediaUrl ?? sizes?.large?.mediaUrl ?? item.mediaUrl ?? item.media_url ?? ''
      );
      const chosenImage = mediaType === 'VIDEO' ? thumb || media : media || thumb;
      const permalink = String(item.permalink ?? '');
      const id = String(item.id ?? '');

      if (!id || !isSafeHttpsUrl(chosenImage) || !isSafeHttpsUrl(permalink)) {
        return null;
      }

      const rawCaption =
        typeof item.prunedCaption === 'string'
          ? item.prunedCaption
          : typeof item.caption === 'string'
            ? item.caption
            : '';

      return {
        id: id.slice(0, 64),
        caption: rawCaption.slice(0, 220),
        mediaType,
        imageUrl: chosenImage,
        permalink,
        timestamp: typeof item.timestamp === 'string' ? item.timestamp : new Date().toISOString(),
      };
    })
    .filter((entry): entry is InstagramMediaItem => entry !== null);

  return sortAndLimitThreePosts(posts);
}

async function fetchFromPublicInstagramProfile(username: string): Promise<InstagramMediaItem[]> {
  const safeUser = sanitizeInstagramUsername(username);
  const endpoint = new URL('https://www.instagram.com/api/v1/users/web_profile_info/');
  endpoint.searchParams.set('username', safeUser);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    redirect: 'manual',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'x-ig-app-id': '936619743392459',
      Accept: 'application/json',
      'Accept-Language': 'pt-BR,pt;q=0.9',
    },
    signal: controller.signal,
  });
  clearTimeout(timeoutId);

  if (!response.ok) {
    throw new Error(`Public profile HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: {
      user?: {
        edge_owner_to_timeline_media?: {
          edges?: Array<{
            node?: {
              id?: string;
              shortcode?: string;
              __typename?: string;
              is_video?: boolean;
              display_url?: string;
              thumbnail_src?: string;
              taken_at_timestamp?: number;
              edge_media_to_caption?: {
                edges?: Array<{ node?: { text?: string } }>;
              };
            };
          }>;
        };
      };
    };
  };

  const edges = payload?.data?.user?.edge_owner_to_timeline_media?.edges ?? [];
  const posts: InstagramMediaItem[] = edges
    .map((edge) => {
      const node = edge?.node;
      if (!node?.id || !node?.shortcode || !/^[A-Za-z0-9_-]{5,30}$/.test(node.shortcode)) {
        return null;
      }
      const chosenImage = node.thumbnail_src || node.display_url || '';
      const permalink = node.is_video
        ? `https://www.instagram.com/reel/${node.shortcode}/`
        : `https://www.instagram.com/p/${node.shortcode}/`;
      if (!isSafeHttpsUrl(chosenImage)) return null;

      const mediaType: 'IMAGE' | 'CAROUSEL_ALBUM' | 'VIDEO' = node.is_video
        ? 'VIDEO'
        : node.__typename === 'GraphSidecar'
          ? 'CAROUSEL_ALBUM'
          : 'IMAGE';

      const caption = node.edge_media_to_caption?.edges?.[0]?.node?.text ?? '';
      const timestamp =
        typeof node.taken_at_timestamp === 'number'
          ? new Date(node.taken_at_timestamp * 1000).toISOString()
          : new Date().toISOString();

      return {
        id: String(node.id).slice(0, 64),
        caption: caption.slice(0, 220),
        mediaType,
        imageUrl: chosenImage,
        permalink,
        timestamp,
      };
    })
    .filter((entry): entry is InstagramMediaItem => entry !== null);

  return sortAndLimitThreePosts(posts);
}

async function fetchAutomaticInstagramPosts(requestedUsername?: string): Promise<{
  configured: boolean;
  source: InstagramFeedSource;
  username: string;
  syncedAt: string;
  posts: InstagramMediaItem[];
}> {
  const username = sanitizeInstagramUsername(requestedUsername || process.env.INSTAGRAM_USERNAME);
  const now = Date.now();

  if (instagramCache && now - instagramCache.fetchedAt < INSTAGRAM_CACHE_TTL_MS) {
    return {
      configured: instagramCache.configured,
      source: instagramCache.source,
      username,
      syncedAt: new Date(instagramCache.fetchedAt).toISOString(),
      posts: instagramCache.posts,
    };
  }

  const metaToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  const beholdFeedRaw = process.env.INSTAGRAM_FEED_URL?.trim();
  const beholdUrl = beholdFeedRaw ? isAllowedBeholdFeedUrl(beholdFeedRaw) : null;

  // 1. Official Meta / Instagram Graph API
  if (metaToken) {
    try {
      const posts = await fetchFromMetaGraphApi(metaToken);
      if (posts.length > 0) {
        instagramCache = { fetchedAt: now, source: 'meta_api', configured: true, posts };
        return {
          configured: true,
          source: 'meta_api',
          username,
          syncedAt: new Date(now).toISOString(),
          posts,
        };
      }
    } catch {
      // Fall through to cached posts or secondary automatic source
    }
  }

  // 2. Allowlisted Behold.so automatic Instagram JSON feed
  if (beholdUrl) {
    try {
      const posts = await fetchFromBeholdFeed(beholdUrl);
      if (posts.length > 0) {
        instagramCache = { fetchedAt: now, source: 'behold_feed', configured: true, posts };
        return {
          configured: true,
          source: 'behold_feed',
          username,
          syncedAt: new Date(now).toISOString(),
          posts,
        };
      }
    } catch {
      // Fall through to cached posts or public attempt
    }
  }

  // 3. Best-effort public profile fetch (with backoff so rate-limits never slow down responses)
  if (now - lastPublicFailureAt >= PUBLIC_BACKOFF_TTL_MS) {
    try {
      const posts = await fetchFromPublicInstagramProfile(username);
      if (posts.length > 0) {
        instagramCache = { fetchedAt: now, source: 'public_profile', configured: true, posts };
        return {
          configured: true,
          source: 'public_profile',
          username,
          syncedAt: new Date(now).toISOString(),
          posts,
        };
      }
      lastPublicFailureAt = now;
    } catch {
      lastPublicFailureAt = now;
    }
  }

  // Serve stale cache if we previously succeeded and an upstream call temporarily blipped
  if (instagramCache && instagramCache.posts.length > 0) {
    return {
      configured: instagramCache.configured,
      source: instagramCache.source,
      username,
      syncedAt: new Date(instagramCache.fetchedAt).toISOString(),
      posts: instagramCache.posts,
    };
  }

  return {
    configured: Boolean(metaToken || beholdUrl),
    source: 'fallback',
    username,
    syncedAt: new Date(now).toISOString(),
    posts: [],
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'casa-do-levi', timestamp: new Date().toISOString() });
  });

  app.get('/api/instagram', async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=180');
    const result = await fetchAutomaticInstagramPosts();
    res.json(result);
  });

  app.get('/api/meli-preview', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const result = await fetchSafeMeliPreview(rawUrl);
    res.status(result.ok ? 200 : 400).json(result);
  });

  const officialMeliTargets = OFFICIAL_CATALOG_SEED.filter(
    (item) => typeof item.mercadoLivreUrl === 'string' && item.mercadoLivreUrl.startsWith('https://')
  ).map((item) => ({ id: item.id, url: item.mercadoLivreUrl }));

  let lastDailyRunKey = '';
  const runDailyMeliAutomation = async () => {
    const todayKey = getBrasiliaDateKey();
    if (lastDailyRunKey === todayKey) return;
    lastDailyRunKey = todayKey;
    try {
      const result = await fetchBatchMeliPrices(officialMeliTargets, false);
      const count = Object.keys(result.prices).length;
      const promoCount = Object.values(result.offers).filter(
        (o) => o.hasCoupon || o.isLightningDeal
      ).length;
      console.log(
        `[Daily ML Sync ${todayKey}] Updated ${count} prices (${promoCount} with coupon/lightning deal)`
      );
    } catch (err) {
      lastDailyRunKey = '';
      console.warn('[Daily ML Sync] Skipped due to temporary error:', err);
    }
  };

  app.get('/api/meli-prices', async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const result = await fetchBatchMeliPrices(officialMeliTargets, false);
    lastDailyRunKey = result.syncDate;
    res.json(result);
  });

  app.post('/api/meli-prices', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const body = req.body as { items?: unknown } | undefined;
    const result = await fetchBatchMeliPrices(body?.items, false);
    res.json(result);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1h', index: false }));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Casa do Levi server running on http://0.0.0.0:${PORT}`);
    // Run automatic 1x/day Mercado Livre sync shortly after boot and once each new Brasília day
    setTimeout(() => {
      void runDailyMeliAutomation();
    }, 6_000);
    setInterval(() => {
      void runDailyMeliAutomation();
    }, 60 * 60 * 1000);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
