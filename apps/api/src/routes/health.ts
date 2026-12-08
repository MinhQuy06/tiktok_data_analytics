import { Hono } from 'hono';
import type { EnvBindings } from '../env';
import { createDataProvider } from '../providers/provider-factory';

export function createHealthRoute() {
  const app = new Hono<{ Bindings: EnvBindings }>();

  app.get('/health', async (c) => {
    const provider = createDataProvider(c.env);
    const providerHealth = await provider.healthCheck();

    return c.json({
      ok: true,
      data: {
        service: 'tiktok-intel-api',
        provider: providerHealth,
        timestamp: new Date().toISOString(),
      },
    });
  });

  return app;
}
