import type { ApiResponse } from '@tiktok-intel/shared';

export function useApi() {
  const config = useRuntimeConfig();
  const baseUrl = config.public.apiBase.replace(/\/+$/, '');

  async function request<T>(
    path: string,
    options: RequestInit & { userId?: string } = {},
  ): Promise<T> {
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (options.userId) {
      headers.set('x-user-id', options.userId);
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: options.signal ?? AbortSignal.timeout(5000),
    });

    const json = (await res.json()) as ApiResponse<T>;
    if (!res.ok || !json.ok) {
      const msg = !json.ok ? json.error.message : `Lỗi HTTP ${res.status}`;
      throw new Error(msg);
    }
    return json.data;
  }

  return { baseUrl, request };
}
