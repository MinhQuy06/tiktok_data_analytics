import { Hono } from 'hono';
import { usernameSchema } from '@tiktok-intel/shared';
import { createDb } from '../db/client';
import { DomainError, type EnvBindings } from '../env';
import { createDataProvider } from '../providers/provider-factory';
import { CreditService } from '../services/credit-service';
import { LookupService } from '../services/lookup-service';
import { getOptionalUserId } from './auth-helper';

export function createCreatorsRoute() {
  const app = new Hono<{ Bindings: EnvBindings }>();

  app.get('/:username', async (c) => {
    const parsed = usernameSchema.safeParse(c.req.param('username'));
    if (!parsed.success) {
      throw new DomainError(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Username không hợp lệ.',
        400,
      );
    }

    const db = createDb(c.env.DB);
    const provider = createDataProvider(c.env);
    const creditService = new CreditService(db);
    const lookupService = new LookupService(db, provider, creditService);

    const userId = getOptionalUserId(c);
    const waitUntil =
      typeof c.executionCtx?.waitUntil === 'function'
        ? (p: Promise<unknown>) => c.executionCtx.waitUntil(p)
        : undefined;

    const result = await lookupService.lookupCreator(parsed.data, {
      userId,
      creditCost: userId ? 1 : 0,
      requestId: c.req.header('x-request-id') ?? undefined,
      waitUntil,
    });

    return c.json({ ok: true, data: result });
  });

  return app;
}
