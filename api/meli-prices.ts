import { fetchBatchMeliPrices } from '../src/lib/meliPriceCore';
import { OFFICIAL_CATALOG_SEED } from '../src/lib/officialCatalog';

const OFFICIAL_TARGETS = OFFICIAL_CATALOG_SEED.filter(
  (item) => typeof item.mercadoLivreUrl === 'string' && item.mercadoLivreUrl.startsWith('https://')
).map((item) => ({ id: item.id, url: item.mercadoLivreUrl }));

/**
 * Vercel-compatible Web Fetch API route for automatic 1x/day Mercado Livre
 * price, coupon & lightning-deal updates.
 * - GET: invoked by Vercel Cron once daily (and usable as a 24h edge-cached snapshot).
 * - POST: fetches/serves the daily snapshot for the requested allowlisted catalog items.
 */
export async function GET(): Promise<Response> {
  try {
    const result = await fetchBatchMeliPrices(OFFICIAL_TARGETS, false);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ prices: {}, offers: {}, updatedAt: new Date().toISOString() }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { items?: unknown };
    const result = await fetchBatchMeliPrices(body?.items, false);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ prices: {}, offers: {}, updatedAt: new Date().toISOString() }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }
}
