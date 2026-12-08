import { Hono } from 'hono';
import { productQuerySchema } from '@tiktok-intel/shared';
import { createDb } from '../db/client';
import { DomainError, type EnvBindings } from '../env';
import { handleSnapshotQueueMessages } from '../jobs/snapshot-consumer';
import { createDataProvider } from '../providers/provider-factory';
import { ProductService } from '../services/product-service';

export function createProductsRoute() {
  const app = new Hono<{ Bindings: EnvBindings }>();

  app.get('/categories', (c) => {
    const service = new ProductService(createDb(c.env.DB));
    return c.json({ ok: true, data: service.listCategories() });
  });

  app.post('/sync', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { categoryId?: string };
    const categories = body.categoryId
      ? [body.categoryId]
      : ['601450', '600001', '601152', '700437'];

    const db = createDb(c.env.DB);
    const provider = createDataProvider(c.env);
    const recordedDate = new Date().toISOString().slice(0, 10);

    const result = await handleSnapshotQueueMessages(db, provider, [
      { kind: 'PRODUCT_SNAPSHOT_BATCH', categories, recordedDate },
    ]);

    return c.json({
      ok: true,
      data: {
        provider: provider.name,
        recordedDate,
        ...result,
      },
    });
  });

  app.get('/', async (c) => {
    const parsed = productQuerySchema.safeParse({
      category: c.req.query('category'),
      sort: c.req.query('sort'),
      limit: c.req.query('limit'),
    });

    if (!parsed.success) {
      throw new DomainError('VALIDATION_ERROR', 'Tham số lọc sản phẩm không hợp lệ.', 400, {
        issues: parsed.error.issues,
      });
    }

    const service = new ProductService(createDb(c.env.DB));
    const result = await service.listTopProducts(parsed.data);
    return c.json({ ok: true, data: result });
  });

  app.get('/:id', async (c) => {
    const productId = c.req.param('id').trim();
    if (!productId) {
      throw new DomainError('VALIDATION_ERROR', 'Thiếu mã sản phẩm.', 400);
    }

    const service = new ProductService(createDb(c.env.DB));
    const detail = await service.getProductDetail(productId);
    return c.json({ ok: true, data: detail });
  });

  return app;
}
