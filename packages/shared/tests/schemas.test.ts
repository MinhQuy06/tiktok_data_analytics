import { describe, expect, it } from 'vitest';
import { normalizeUsername, productQuerySchema, usernameSchema } from '../src/schemas';

describe('shared schemas', () => {
  it('normalizes @username by trimming, stripping @, and lowercasing', () => {
    expect(normalizeUsername('  @LinhBeauty.VN  ')).toBe('linhbeauty.vn');
    expect(usernameSchema.parse('@Minh_GiaDung.01')).toBe('minh_giadung.01');
  });

  it('rejects invalid usernames with special characters', () => {
    const result = usernameSchema.safeParse('bad user!');
    expect(result.success).toBe(false);
  });

  it('applies defaults on productQuerySchema', () => {
    const parsed = productQuerySchema.parse({});
    expect(parsed.sort).toBe('revenue');
    expect(parsed.limit).toBe(20);
  });
});
