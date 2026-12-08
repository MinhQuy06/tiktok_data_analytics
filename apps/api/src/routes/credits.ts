import { Hono } from 'hono';
import { createDb } from '../db/client';
import type { EnvBindings } from '../env';
import { CreditService } from '../services/credit-service';
import { requireUserId } from './auth-helper';

export function createCreditsRoute() {
  const app = new Hono<{ Bindings: EnvBindings }>();

  app.get('/balance', async (c) => {
    const userId = requireUserId(c);
    const service = new CreditService(createDb(c.env.DB));
    const balance = await service.getBalance(userId);
    return c.json({ ok: true, data: balance });
  });

  app.get('/ledger', async (c) => {
    const userId = requireUserId(c);
    const service = new CreditService(createDb(c.env.DB));
    const entries = await service.listLedger(userId);
    return c.json({ ok: true, data: entries });
  });

  return app;
}
