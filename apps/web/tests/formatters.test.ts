import { describe, expect, it } from 'vitest';
import { formatCompactNumber, formatDateTimeVi, formatVnd } from '../utils/formatters';

describe('web formatters', () => {
  it('formats compact follower and view counts', () => {
    expect(formatCompactNumber(850)).toBe('850');
    expect(formatCompactNumber(42500)).toBe('42.5K');
    expect(formatCompactNumber(1_250_000)).toBe('1.3M');
  });

  it('formats VND currency without decimals', () => {
    const formatted = formatVnd(199000);
    expect(formatted).toContain('199.000');
  });

  it('falls back gracefully on invalid date strings', () => {
    expect(formatDateTimeVi('not-a-date')).toBe('not-a-date');
  });
});
