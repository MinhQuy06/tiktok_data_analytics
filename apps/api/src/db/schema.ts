import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  googleId: text('google_id').unique(),
  plan: text('plan', { enum: ['free', 'pro', 'agency'] }).notNull().default('free'),
  createdAt: text('created_at').notNull(),
});

export const creditLedger = sqliteTable('credit_ledger', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  delta: integer('delta').notNull(),
  type: text('type', { enum: ['TOPUP', 'HOLD', 'COMMIT', 'REFUND'] }).notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  refId: text('ref_id'),
  createdAt: text('created_at').notNull(),
});

export const payments = sqliteTable('payments', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  providerRef: text('provider_ref').notNull().unique(),
  amountVnd: integer('amount_vnd').notNull(),
  status: text('status', { enum: ['PENDING', 'PAID', 'FAILED'] }).notNull(),
  createdAt: text('created_at').notNull(),
});

export const tiktokCache = sqliteTable('tiktok_cache', {
  key: text('key').primaryKey(),
  provider: text('provider', { enum: ['MOCK', 'TIKTODAY', 'YTDLP', 'APIFY'] }).notNull(),
  payload: text('payload').notNull(),
  fetchedAt: text('fetched_at').notNull(),
  expiresAt: text('expires_at').notNull(),
  requestId: text('request_id'),
});

export const analysisJobs = sqliteTable('analysis_jobs', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  type: text('type').notNull(),
  status: text('status', { enum: ['PENDING', 'RUNNING', 'DONE', 'FAILED'] }).notNull(),
  input: text('input').notNull(),
  resultRef: text('result_ref'),
  creditHoldId: text('credit_hold_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const kocMediaKits = sqliteTable('koc_media_kits', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  ownerUserId: text('owner_user_id'),
  verified: integer('verified').notNull().default(0),
  verificationCode: text('verification_code'),
  displayName: text('display_name').notNull().default(''),
  bio: text('bio').notNull().default(''),
  pricingJson: text('pricing_json').notNull().default('[]'),
  updatedAt: text('updated_at').notNull(),
});

export const productSnapshots = sqliteTable(
  'product_snapshots',
  {
    productId: text('product_id').notNull(),
    categoryId: text('category_id').notNull(),
    productName: text('product_name').notNull().default(''),
    shopName: text('shop_name').notNull().default(''),
    priceVnd: integer('price_vnd').notNull().default(0),
    commissionRate: real('commission_rate').notNull().default(0),
    revenueEstimate: integer('revenue_estimate').notNull(),
    salesCount: integer('sales_count').notNull(),
    recordedDate: text('recorded_date').notNull(),
  },
  (table) => [primaryKey({ columns: [table.productId, table.recordedDate] })],
);

export const creatorSnapshots = sqliteTable(
  'creator_snapshots',
  {
    username: text('username').notNull(),
    followers: integer('followers').notNull(),
    avgViews: integer('avg_views').notNull().default(0),
    engagementRate: real('engagement_rate').notNull().default(0),
    revenueEstimate: integer('revenue_estimate').notNull(),
    recordedDate: text('recorded_date').notNull(),
  },
  (table) => [primaryKey({ columns: [table.username, table.recordedDate] })],
);
