import { Hono } from 'hono';
import { paymentWebhookSchema } from '@tiktok-intel/shared';
import { createDb } from '../db/client';
import { DomainError, type EnvBindings } from '../env';
import { CreditService } from '../services/credit-service';
import { PaymentService } from '../services/payment-service';

export function createWebhooksRoute() {
  const app = new Hono<{ Bindings: EnvBindings }>();

  app.post('/payment', async (c) => {
    const rawBody = await c.req.text();
    const db = createDb(c.env.DB);
    const paymentService = new PaymentService(db, new CreditService(db));

    const secret = c.env.PAYMENT_WEBHOOK_SECRET ?? '';
    if (!secret) {
      throw new DomainError(
        'INTERNAL_ERROR',
        'PAYMENT_WEBHOOK_SECRET chưa được cấu hình.',
        500,
      );
    }

    const signature = c.req.header('x-webhook-signature');
    const valid = await paymentService.verifySignature(rawBody, signature, secret);
    if (!valid) {
      throw new DomainError('UNAUTHORIZED', 'Chữ ký webhook thanh toán không hợp lệ.', 401);
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      throw new DomainError('VALIDATION_ERROR', 'Payload webhook không phải JSON hợp lệ.', 400);
    }

    const parsed = paymentWebhookSchema.safeParse(json);
    if (!parsed.success) {
      throw new DomainError('VALIDATION_ERROR', 'Dữ liệu webhook không đúng định dạng.', 400, {
        issues: parsed.error.issues,
      });
    }

    const result = await paymentService.processPaymentWebhook(parsed.data);
    return c.json({ ok: true, data: result });
  });

  return app;
}
