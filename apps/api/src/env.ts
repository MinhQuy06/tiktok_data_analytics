import type { ApiErrorCode } from '@tiktok-intel/shared';

export interface SnapshotQueueMessage {
  kind: 'PRODUCT_SNAPSHOT_BATCH' | 'MEDIA_KIT_REFRESH_BATCH';
  categories?: string[];
  usernames?: string[];
  recordedDate: string;
}

export interface EnvBindings {
  DB: D1Database;
  EXPORTS_BUCKET?: R2Bucket;
  SNAPSHOT_QUEUE?: Queue<SnapshotQueueMessage>;
  DATA_PROVIDER_MODE?: string;
  TIKTODAY_BASE_URL?: string;
  TIKTODAY_API_KEY?: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  SESSION_SECRET?: string;
}

export class DomainError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status = 400, details?: unknown) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
