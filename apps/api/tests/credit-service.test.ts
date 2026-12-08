import { beforeEach, describe, expect, it } from 'vitest';
import { createDb } from '../src/db/client';
import { users } from '../src/db/schema';
import { DomainError } from '../src/env';
import { CreditService } from '../src/services/credit-service';
import { createInMemoryD1 } from './helpers/in-memory-d1';

describe('CreditService', () => {
  let creditService: CreditService;
  const userId = 'user-test-1';

  beforeEach(async () => {
    const d1 = createInMemoryD1();
    const db = createDb(d1);
    await db.insert(users).values({
      id: userId,
      email: 'test@example.com',
      googleId: 'g-1',
      plan: 'pro',
      createdAt: new Date().toISOString(),
    });
    creditService = new CreditService(db);
  });

  it('tops up credits idempotently', async () => {
    await creditService.topupIdempotent({
      userId,
      amount: 20,
      idempotencyKey: 'pay-001',
    });
    await creditService.topupIdempotent({
      userId,
      amount: 20,
      idempotencyKey: 'pay-001',
    });

    const balance = await creditService.getBalance(userId);
    expect(balance.availableCredits).toBe(20);
    expect(balance.heldCredits).toBe(0);
  });

  it('holds, commits, and prevents double-spend or post-commit refund', async () => {
    await creditService.topupIdempotent({
      userId,
      amount: 10,
      idempotencyKey: 'pay-002',
    });

    const hold = await creditService.holdCredit({
      userId,
      amount: 6,
      idempotencyKey: 'job-hold-1',
    });

    let balance = await creditService.getBalance(userId);
    expect(balance.availableCredits).toBe(4);
    expect(balance.heldCredits).toBe(6);

    await expect(
      creditService.holdCredit({
        userId,
        amount: 5,
        idempotencyKey: 'job-hold-2',
      }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_CREDITS' });

    await creditService.commitHold(hold.id);
    balance = await creditService.getBalance(userId);
    expect(balance.availableCredits).toBe(4);
    expect(balance.heldCredits).toBe(0);

    await expect(creditService.refundHold(hold.id)).rejects.toBeInstanceOf(DomainError);
  });

  it('refunds held credits once when an operation fails', async () => {
    await creditService.topupIdempotent({
      userId,
      amount: 10,
      idempotencyKey: 'pay-003',
    });

    const hold = await creditService.holdCredit({
      userId,
      amount: 7,
      idempotencyKey: 'job-hold-3',
    });

    await creditService.refundHold(hold.id);
    await creditService.refundHold(hold.id); // idempotent retry

    const balance = await creditService.getBalance(userId);
    expect(balance.availableCredits).toBe(10);
    expect(balance.heldCredits).toBe(0);
  });
});
