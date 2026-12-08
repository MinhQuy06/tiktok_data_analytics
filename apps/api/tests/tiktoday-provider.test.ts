import { describe, expect, it, vi } from 'vitest';
import { TikTodayDataProvider } from '../src/providers/tiktoday-provider';

describe('TikTodayDataProvider', () => {
  it('calls /product/v1/products/insights with limit<=10 and normalizes commission_rate', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      expect(url).toContain('https://openapi.tiktoday.vn/product/v1/products/insights');
      expect(url).toContain('category_id=601450');
      expect(url).toContain('limit=10');

      return new Response(
        JSON.stringify({
          code: 'OK',
          message: 'success',
          request_id: 'req-prod-1',
          data: {
            total: 1,
            items: [
              {
                product_id: '1729385000000000001',
                title: 'Son kem lì',
                price: 26520,
                sold_count: 4961199,
                revenue: 132761685240,
                commission_rate: 10,
                shop: { seller_id: '7494000000000000001', name: 'Shop A' },
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const provider = new TikTodayDataProvider({
      baseUrl: 'https://openapi.tiktoday.vn',
      apiKey: 'ttk_live_test_key',
      fetcher: fetcher as unknown as typeof fetch,
    });

    const result = await provider.getTopProducts('601450', 25);
    expect(result.requestId).toBe('req-prod-1');
    expect(result.data[0]?.commissionRate).toBe(0.1);
    expect(result.data[0]?.shopName).toBe('Shop A');
    expect(result.data[0]?.estimate.source).toBe('TIKTODAY');
  });

  it('falls back to /creator/v1/creators/{username}/profile when /insights returns 404', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      calls.push(url);
      if (url.endsWith('/insights')) {
        return new Response(
          JSON.stringify({ code: 'NOT_FOUND', message: 'not indexed', data: null, request_id: 'r1' }),
          { status: 404, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          code: 'OK',
          message: 'success',
          request_id: 'r2',
          data: {
            handle: 'global.creator',
            nickname: 'Global Creator',
            bio: 'Hello world',
            follower_count: 15000,
            following_count: 20,
            heart_count: 500000,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const provider = new TikTodayDataProvider({
      baseUrl: 'https://openapi.tiktoday.vn',
      apiKey: 'ttk_live_test_key',
      fetcher: fetcher as unknown as typeof fetch,
    });

    const result = await provider.getCreatorProfile('@Global.Creator');
    expect(calls).toHaveLength(2);
    expect(calls[0]).toContain('/creator/v1/creators/global.creator/insights');
    expect(calls[1]).toContain('/creator/v1/creators/global.creator/profile');
    expect(result.data.followers).toBe(15000);
    expect(result.requestId).toBe('r2');
  });
});
