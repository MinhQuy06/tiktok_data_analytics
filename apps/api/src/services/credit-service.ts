import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { CreditBalanceSummary, CreditLedgerEntry } from '@tiktok-intel/shared';
import type { AppDb } from '../db/client';
import { creditLedger } from '../db/schema';
import { DomainError } from '../env';

export interface TopupInput {
  userId: string;
  amount: number;
  idempotencyKey: string;
  refId?: string | null;
}

export interface HoldInput {
  userId: string;
  amount: number;
  idempotencyKey: string;
  refId?: string | null;
}

export class CreditService {
  constructor(private readonly db: AppDb) {}

  async getBalance(userId: string): Promise<CreditBalanceSummary> {
    const [sumRow] = await this.db
      .select({
        total: sql<number>`COALESCE(SUM(${creditLedger.delta}), 0)`,
      })
      .from(creditLedger)
      .where(eq(creditLedger.userId, userId));

    const holds = await this.db
      .select()
      .from(creditLedger)
      .where(and(eq(creditLedger.userId, userId), eq(creditLedger.type, 'HOLD')));

    let heldCredits = 0;
    if (holds.length > 0) {
      const holdIds = holds.map((h) => h.id);
      const settlements = await this.db
        .select()
        .from(creditLedger)
        .where(
          and(
            eq(creditLedger.userId, userId),
            inArray(creditLedger.type, ['COMMIT', 'REFUND']),
            inArray(creditLedger.refId, holdIds),
          ),
        );
      const settledIds = new Set(settlements.map((s) => s.refId).filter(Boolean));
      for (const h of holds) {
        if (!settledIds.has(h.id)) {
          heldCredits += Math.abs(h.delta);
        }
      }
    }

    return {
      userId,
      availableCredits: Number(sumRow?.total ?? 0),
      heldCredits,
    };
  }

  async listLedger(userId: string, limit = 50): Promise<CreditLedgerEntry[]> {
    const rows = await this.db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.userId, userId))
      .orderBy(desc(creditLedger.createdAt))
      .limit(limit);

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      delta: row.delta,
      type: row.type,
      idempotencyKey: row.idempotencyKey,
      refId: row.refId,
      createdAt: row.createdAt,
    }));
  }

  async topupIdempotent(input: TopupInput): Promise<CreditLedgerEntry> {
    if (input.amount <= 0) {
      throw new DomainError('VALIDATION_ERROR', 'Số credit nạp phải lớn hơn 0.', 400);
    }

    const existing = await this.findByIdempotencyKey(input.idempotencyKey);
    if (existing) {
      return existing;
    }

    const entry: CreditLedgerEntry = {
      id: crypto.randomUUID(),
      userId: input.userId,
      delta: input.amount,
      type: 'TOPUP',
      idempotencyKey: input.idempotencyKey,
      refId: input.refId ?? null,
      createdAt: new Date().toISOString(),
    };

    try {
      await this.db.insert(creditLedger).values(entry);
      return entry;
    } catch (error) {
      const raced = await this.findByIdempotencyKey(input.idempotencyKey);
      if (raced) return raced;
      throw error;
    }
  }

  async holdCredit(input: HoldInput): Promise<CreditLedgerEntry> {
    if (input.amount <= 0) {
      throw new DomainError('VALIDATION_ERROR', 'Số credit giữ phải lớn hơn 0.', 400);
    }

    const existing = await this.findByIdempotencyKey(input.idempotencyKey);
    if (existing) {
      return existing;
    }

    const balance = await this.getBalance(input.userId);
    if (balance.availableCredits < input.amount) {
      throw new DomainError(
        'INSUFFICIENT_CREDITS',
        `Không đủ credit (hiện có ${balance.availableCredits}, cần ${input.amount}).`,
        402,
      );
    }

    const entry: CreditLedgerEntry = {
      id: crypto.randomUUID(),
      userId: input.userId,
      delta: -Math.abs(input.amount),
      type: 'HOLD',
      idempotencyKey: input.idempotencyKey,
      refId: input.refId ?? null,
      createdAt: new Date().toISOString(),
    };

    try {
      await this.db.insert(creditLedger).values(entry);
      return entry;
    } catch (error) {
      const raced = await this.findByIdempotencyKey(input.idempotencyKey);
      if (raced) return raced;
      throw error;
    }
  }

  async commitHold(holdId: string): Promise<CreditLedgerEntry> {
    const hold = await this.requireHold(holdId);
    const commitKey = `commit:${holdId}`;
    const existingCommit = await this.findByIdempotencyKey(commitKey);
    if (existingCommit) {
      return existingCommit;
    }

    const existingRefund = await this.findByIdempotencyKey(`refund:${holdId}`);
    if (existingRefund) {
      throw new DomainError(
        'IDEMPOTENCY_CONFLICT',
        `Hold ${holdId} đã được hoàn trước đó, không thể commit.`,
        409,
      );
    }

    const entry: CreditLedgerEntry = {
      id: crypto.randomUUID(),
      userId: hold.userId,
      delta: 0,
      type: 'COMMIT',
      idempotencyKey: commitKey,
      refId: holdId,
      createdAt: new Date().toISOString(),
    };

    try {
      await this.db.insert(creditLedger).values(entry);
      return entry;
    } catch (error) {
      const raced = await this.findByIdempotencyKey(commitKey);
      if (raced) return raced;
      throw error;
    }
  }

  async refundHold(holdId: string): Promise<CreditLedgerEntry> {
    const hold = await this.requireHold(holdId);
    const refundKey = `refund:${holdId}`;
    const existingRefund = await this.findByIdempotencyKey(refundKey);
    if (existingRefund) {
      return existingRefund;
    }

    const existingCommit = await this.findByIdempotencyKey(`commit:${holdId}`);
    if (existingCommit) {
      throw new DomainError(
        'IDEMPOTENCY_CONFLICT',
        `Hold ${holdId} đã được xác nhận trừ, không thể hoàn.`,
        409,
      );
    }

    const entry: CreditLedgerEntry = {
      id: crypto.randomUUID(),
      userId: hold.userId,
      delta: Math.abs(hold.delta),
      type: 'REFUND',
      idempotencyKey: refundKey,
      refId: holdId,
      createdAt: new Date().toISOString(),
    };

    try {
      await this.db.insert(creditLedger).values(entry);
      return entry;
    } catch (error) {
      const raced = await this.findByIdempotencyKey(refundKey);
      if (raced) return raced;
      throw error;
    }
  }

  private async requireHold(holdId: string): Promise<CreditLedgerEntry> {
    const [hold] = await this.db
      .select()
      .from(creditLedger)
      .where(and(eq(creditLedger.id, holdId), eq(creditLedger.type, 'HOLD')))
      .limit(1);

    if (!hold) {
      throw new DomainError('NOT_FOUND', `Không tìm thấy giao dịch giữ credit ${holdId}.`, 404);
    }

    return {
      id: hold.id,
      userId: hold.userId,
      delta: hold.delta,
      type: hold.type,
      idempotencyKey: hold.idempotencyKey,
      refId: hold.refId,
      createdAt: hold.createdAt,
    };
  }

  private async findByIdempotencyKey(key: string): Promise<CreditLedgerEntry | null> {
    const [row] = await this.db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.idempotencyKey, key))
      .limit(1);

    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      delta: row.delta,
      type: row.type,
      idempotencyKey: row.idempotencyKey,
      refId: row.refId,
      createdAt: row.createdAt,
    };
  }
}
