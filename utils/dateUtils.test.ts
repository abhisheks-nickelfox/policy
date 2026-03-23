import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatDate, daysUntil } from './dateUtils';

describe('formatDate', () => {
  it('formats a date string correctly', () => {
    const result = formatDate('2025-12-25T10:00:00Z');
    expect(result).toContain('Dec');
    expect(result).toContain('25');
    expect(result).toContain('2025');
  });

  it('formats ISO date strings', () => {
    const result = formatDate('2026-01-15');
    expect(result).toContain('Jan');
    expect(result).toContain('15');
    expect(result).toContain('2026');
  });
});

describe('daysUntil', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns positive days for future dates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-20T12:00:00Z'));

    const result = daysUntil('2026-03-25T12:00:00Z');
    expect(result).toBe(5);
  });

  it('returns negative days for past dates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-25T12:00:00Z'));

    const result = daysUntil('2026-03-20T12:00:00Z');
    expect(result).toBe(-5);
  });

  it('returns 0 for today', () => {
    vi.useFakeTimers();
    const now = new Date('2026-03-20T12:00:00Z');
    vi.setSystemTime(now);

    const result = daysUntil('2026-03-20T12:00:00Z');
    expect(result).toBe(0);
  });

  it('rounds up partial days (deadline in 1.5 days returns 2)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-20T00:00:00Z'));
    // 1.5 days ahead
    const result = daysUntil('2026-03-21T12:00:00Z');
    expect(result).toBe(2);
  });

  it('rounds up partial past days (0.5 day overdue returns -0 or 0)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-20T12:00:00Z'));
    // 12 hours ago = -0.5 days → ceil → -0
    const result = daysUntil('2026-03-20T00:00:00Z');
    expect(result).toBeGreaterThanOrEqual(-0);
    expect(result).toBeLessThanOrEqual(0);
  });

  it('handles 1 full day overdue', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-21T12:00:00Z'));
    const result = daysUntil('2026-03-20T12:00:00Z');
    expect(result).toBe(-1);
  });

  it('handles far future dates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const result = daysUntil('2026-12-31T00:00:00Z');
    expect(result).toBe(364);
  });
});

describe('formatDate edge cases', () => {
  it('handles midnight timestamp', () => {
    const result = formatDate('2026-01-01T00:00:00Z');
    expect(result).toContain('2026');
    expect(result).toContain('Jan');
  });

  it('handles end-of-year date', () => {
    // Use midday to avoid timezone shifting to next day
    const result = formatDate('2026-12-31T12:00:00Z');
    expect(result).toContain('Dec');
    expect(result).toContain('31');
  });
});
