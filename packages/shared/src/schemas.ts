import { z } from 'zod';

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export const usernameSchema = z
  .string()
  .trim()
  .transform(normalizeUsername)
  .refine((val) => /^[a-z0-9._]{2,40}$/.test(val), {
    message: 'Tên tài khoản TikTok phải gồm 2-40 ký tự (a-z, 0-9, ., _).',
  });

export const productQuerySchema = z.object({
  category: z.string().trim().min(1).max(64).optional(),
  sort: z.enum(['revenue', 'sales']).default('revenue'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const bookingPackageSchema = z.object({
  name: z.string().trim().min(1).max(80),
  deliverables: z.string().trim().min(1).max(240),
  priceVnd: z.number().int().min(0).max(1_000_000_000),
});

export const updateMediaKitSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(500).optional(),
  packages: z.array(bookingPackageSchema).max(10),
});

export const claimMediaKitSchema = z.object({
  userId: z.string().trim().min(1).max(64),
});

export const verifyMediaKitSchema = z.object({
  userId: z.string().trim().min(1).max(64),
  bioText: z.string().trim().min(1).max(1000).optional(),
});

export const paymentWebhookSchema = z.object({
  providerRef: z.string().trim().min(1).max(128),
  userId: z.string().trim().min(1).max(64),
  amountVnd: z.number().int().positive(),
  credits: z.number().int().positive(),
  status: z.enum(['PAID', 'FAILED']),
});
