import { fetchBatchMeliPrices } from '../src/lib/meliPriceCore';

/**
 * Vercel-compatible Web Fetch API route for automatic live Mercado Livre price updates.
 * Mirrors POST /api/meli-prices from server.ts so automatic price sync works on both
 * AI Studio Cloud Run and Vercel deployments.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as { items?: unknown };
    const result = await fetchBatchMeliPrices(body?.items);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch {
    return new Response(JSON.stringify({ prices: {}, updatedAt: new Date().toISOString() }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
}
