import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { DomainError, type EnvBindings } from './env';
import { createCreditsRoute } from './routes/credits';
import { createCreatorsRoute } from './routes/creators';
import { createHealthRoute } from './routes/health';
import { createMediaKitsRoute } from './routes/media-kits';
import { createProductsRoute } from './routes/products';
import { createWebhooksRoute } from './routes/webhooks';

export function createApp() {
  const app = new Hono<{ Bindings: EnvBindings }>();

  app.use('/api/*', cors());

  app.route('/api', createHealthRoute());
  app.route('/api/products', createProductsRoute());
  app.route('/api/creators', createCreatorsRoute());
  app.route('/api/media-kits', createMediaKitsRoute());
  app.route('/api/credits', createCreditsRoute());
  app.route('/api/webhooks', createWebhooksRoute());

  app.notFound((c) =>
    c.json(
      {
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: `Không tìm thấy endpoint ${c.req.method} ${c.req.path}`,
        },
      },
      404,
    ),
  );

  app.onError((err, c) => {
    if (err instanceof DomainError) {
      return c.json(
        {
          ok: false,
          error: {
            code: err.code,
            message: err.message,
            details: err.details,
          },
        },
        err.status as 400 | 401 | 402 | 403 | 404 | 409 | 500 | 502 | 503,
      );
    }

    console.error('Unhandled API error:', err);
    return c.json(
      {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Lỗi hệ thống nội bộ.',
        },
      },
      500,
    );
  });

  return app;
}
