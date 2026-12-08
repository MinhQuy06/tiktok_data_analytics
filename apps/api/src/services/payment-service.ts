import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { payments } from '../db/schema';
import { DomainError } from '../env';
import type { CreditService } from './credit-service';

export interface ProcessWebhookInput {
  providerRef: string;
  userId: string;
  amountVnd: number;
  credits: number;
  status: 'PAID' | 'FAILED';
}

export class PaymentService {
  constructor(
    private readonly db: AppDb,
    private readonly creditService: CreditService,
  ) {}

  async verifySignature(rawBody: string, signatureHeader: string | undefined, secret: string): Promise<boolean> {
    if (!secret || !signatureHeader) return false;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
    const expectedHex = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    return timingSafeEqual(expectedHex, signatureHeader.trim().toLowerCase());
  }

  async processPaymentWebhook(input: ProcessWebhookInput) {
    const [existing] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.providerRef, input.providerRef))
      .limit(1);

    if (existing && existing.status === 'PAID') {
      return { payment: existing, credited: false };
    }

    const now = new Date().toISOString();
    const paymentId = existing?.id ?? crypto.randomUUID();

    if (!existing) {
      await this.db.insert(payments).values({
        id: paymentId,
        userId: input.userId,
        providerRef: input.providerRef,
        amountVnd: input.amountVnd,
        status: input.status,
        createdAt: now,
      });
    } else if (existing.status !== input.status) {
      await this.db
        .update(payments)
        .set({ status: input.status })
        .where(eq(payments.id, existing.id));
    }

    if (input.status === 'PAID') {
      await this.creditService.topupIdempotent({
        userId: input.userId,
        amount: input.credits,
        idempotencyKey: `payment:${input.providerRef}`,
        refId: paymentId,
      });
    }

    const [updated] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.providerRef, input.providerRef))
      .limit(1);

    if (!updated) {
      throw new DomainError('INTERNAL_ERROR', 'Không lưu được giao dịch thanh toán.', 500);
    }

    return { payment: updated, credited: input.status === 'PAID' };
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
