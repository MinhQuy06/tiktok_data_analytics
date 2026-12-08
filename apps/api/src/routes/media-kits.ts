import { Hono } from 'hono';
import {
  updateMediaKitSchema,
  usernameSchema,
  verifyMediaKitSchema,
} from '@tiktok-intel/shared';
import { createDb } from '../db/client';
import { DomainError, type EnvBindings } from '../env';
import { createDataProvider } from '../providers/provider-factory';
import { CreditService } from '../services/credit-service';
import { LookupService } from '../services/lookup-service';
import { MediaKitService } from '../services/media-kit-service';
import { requireUserId } from './auth-helper';

export function createMediaKitsRoute() {
  const app = new Hono<{ Bindings: EnvBindings }>();

  function buildService(env: EnvBindings) {
    const db = createDb(env.DB);
    const provider = createDataProvider(env);
    const creditService = new CreditService(db);
    const lookupService = new LookupService(db, provider, creditService);
    return new MediaKitService(db, lookupService);
  }

  app.get('/:username', async (c) => {
    const parsed = usernameSchema.safeParse(c.req.param('username'));
    if (!parsed.success) {
      throw new DomainError('VALIDATION_ERROR', 'Username không hợp lệ.', 400);
    }

    const service = buildService(c.env);
    const kit = await service.getPublicMediaKit(parsed.data);
    return c.json({ ok: true, data: kit });
  });

  app.post('/:username/claim', async (c) => {
    const userId = requireUserId(c);
    const parsed = usernameSchema.safeParse(c.req.param('username'));
    if (!parsed.success) {
      throw new DomainError('VALIDATION_ERROR', 'Username không hợp lệ.', 400);
    }

    const service = buildService(c.env);
    const claim = await service.claimOwnership(parsed.data, userId);
    return c.json({ ok: true, data: claim });
  });

  app.post('/:username/verify', async (c) => {
    const userId = requireUserId(c);
    const parsedUser = usernameSchema.safeParse(c.req.param('username'));
    if (!parsedUser.success) {
      throw new DomainError('VALIDATION_ERROR', 'Username không hợp lệ.', 400);
    }

    const rawBody = await c.req.json().catch(() => ({}));
    const parsedBody = verifyMediaKitSchema.safeParse({ ...rawBody, userId });
    if (!parsedBody.success) {
      throw new DomainError('VALIDATION_ERROR', 'Dữ liệu xác minh không hợp lệ.', 400);
    }

    const service = buildService(c.env);
    const kit = await service.verifyOwnership(
      parsedUser.data,
      userId,
      parsedBody.data.bioText,
    );
    return c.json({ ok: true, data: kit });
  });

  app.put('/:username', async (c) => {
    const userId = requireUserId(c);
    const parsedUser = usernameSchema.safeParse(c.req.param('username'));
    if (!parsedUser.success) {
      throw new DomainError('VALIDATION_ERROR', 'Username không hợp lệ.', 400);
    }

    const rawBody = await c.req.json().catch(() => null);
    const parsedBody = updateMediaKitSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw new DomainError('VALIDATION_ERROR', 'Dữ liệu cập nhật Media Kit không hợp lệ.', 400, {
        issues: parsedBody.error.issues,
      });
    }

    const service = buildService(c.env);
    const kit = await service.updateMediaKit(parsedUser.data, userId, parsedBody.data);
    return c.json({ ok: true, data: kit });
  });

  return app;
}
