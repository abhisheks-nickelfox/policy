import { describe, it, expect } from 'vitest';

// Extract the computeProgress logic for testing (same as in route handler)
function computeProgress(
  durationSeconds: number,
  scrollDepth: number,
  pagesViewed: number,
  totalPages: number | null,
  rules: { min_time_seconds: number; min_scroll_depth: number; min_pages_ratio: number }
): number {
  const timeScore = Math.min(durationSeconds / rules.min_time_seconds, 1) * 40;
  const scrollScore = Math.min(scrollDepth / rules.min_scroll_depth, 1) * 30;

  let pageScore = 30;
  if (totalPages && totalPages > 0) {
    const requiredPages = Math.ceil((totalPages * rules.min_pages_ratio) / 100);
    pageScore = Math.min(pagesViewed / requiredPages, 1) * 30;
  }

  return Math.min(Math.round(timeScore + scrollScore + pageScore), 100);
}

const defaultRules = {
  min_time_seconds: 30,
  min_scroll_depth: 70,
  min_pages_ratio: 80,
};

describe('computeProgress', () => {
  it('returns 0 when nothing has been done', () => {
    const result = computeProgress(0, 0, 0, 5, defaultRules);
    expect(result).toBe(0);
  });

  it('returns 100 when all thresholds are met', () => {
    const result = computeProgress(30, 70, 4, 5, defaultRules);
    expect(result).toBe(100);
  });

  it('returns 100 when thresholds are exceeded', () => {
    const result = computeProgress(120, 100, 5, 5, defaultRules);
    expect(result).toBe(100);
  });

  it('never exceeds 100', () => {
    const result = computeProgress(999, 100, 100, 5, defaultRules);
    expect(result).toBe(100);
  });

  it('calculates partial time score (40% weight)', () => {
    // 15s out of 30s = 50% of time threshold = 20 points
    const result = computeProgress(15, 0, 0, 5, defaultRules);
    expect(result).toBe(20);
  });

  it('calculates partial scroll score (30% weight)', () => {
    // 35% scroll out of 70% threshold = 50% of scroll = 15 points
    const result = computeProgress(0, 35, 0, 5, defaultRules);
    expect(result).toBe(15);
  });

  it('calculates partial page score (30% weight)', () => {
    // 2 pages out of 4 required (80% of 5) = 50% of pages = 15 points
    const result = computeProgress(0, 0, 2, 5, defaultRules);
    expect(result).toBe(15);
  });

  it('gives full page score when totalPages is null', () => {
    // No page info = full 30 points for pages
    const result = computeProgress(0, 0, 0, null, defaultRules);
    expect(result).toBe(30);
  });

  it('returns correct intermediate values', () => {
    // 50% time (20) + 50% scroll (15) + 50% pages (15) = 50
    const result = computeProgress(15, 35, 2, 5, defaultRules);
    expect(result).toBe(50);
  });

  it('works with custom rules', () => {
    const customRules = {
      min_time_seconds: 60,
      min_scroll_depth: 100,
      min_pages_ratio: 100,
    };
    // 60s/60s (40) + 100/100 (30) + 5/5 (30) = 100
    const result = computeProgress(60, 100, 5, 5, customRules);
    expect(result).toBe(100);
  });

  it('handles edge case of 0 totalPages', () => {
    const result = computeProgress(30, 70, 0, 0, defaultRules);
    // totalPages=0 treated as falsy, so full page score
    expect(result).toBe(100);
  });

  // ── Single-page PDF tests ──

  it('handles single-page PDF with all metrics met', () => {
    // 1 page, requiredPages = ceil(1 * 80/100) = 1
    // After 30s, scroll 100% (1/1 pages), 1 page viewed
    const result = computeProgress(30, 100, 1, 1, defaultRules);
    expect(result).toBe(100);
  });

  it('handles single-page PDF partial time', () => {
    // 15s/30s = 20 time + 100/70 capped at 30 scroll + 1/1 = 30 pages = 80
    const result = computeProgress(15, 100, 1, 1, defaultRules);
    expect(result).toBe(80);
  });

  it('handles single-page PDF with scroll at 100% from page ratio', () => {
    // scroll = round(1/1 * 100) = 100, which exceeds min_scroll_depth of 70 → full score
    const result = computeProgress(60, 100, 1, 1, defaultRules);
    expect(result).toBe(100);
  });

  // ── High-water mark simulation tests ──

  it('progress only increases with high-water marks', () => {
    // Simulate: first report has some scroll, second report has less
    // Server should use Math.max (tested here as logic)
    const progress1 = computeProgress(10, 50, 3, 5, defaultRules);
    // Second report has lower scroll/pages — without high-water marks it would regress
    const progressWithoutHighWater = computeProgress(20, 30, 2, 5, defaultRules);
    expect(progressWithoutHighWater).toBeLessThan(progress1 + 20); // sanity check
    // With high-water marks, server would use max(50,30)=50 and max(3,2)=3
    const progressWithHighWater = computeProgress(
      20,
      Math.max(50, 30),
      Math.max(3, 2),
      5,
      defaultRules
    );
    expect(progressWithHighWater).toBeGreaterThanOrEqual(progress1);
  });

  // ── Overdue / completion status tests ──

  it('100% means canAcknowledge', () => {
    const result = computeProgress(30, 70, 4, 5, defaultRules);
    expect(result).toBe(100);
    expect(result >= 100).toBe(true);
  });

  it('99% is not enough to acknowledge', () => {
    // 29s/30s = 38.67 time + 70/70 = 30 scroll + 4/4 = 30 pages = 98.67 → 99
    const result = computeProgress(29, 70, 4, 5, defaultRules);
    expect(result).toBeLessThan(100);
  });

  // ── Edge cases: boundary values ──

  it('handles exactly 1 second of reading', () => {
    const result = computeProgress(1, 0, 0, 5, defaultRules);
    // 1/30 * 40 = 1.33 → rounds to 1
    expect(result).toBe(1);
  });

  it('handles very large document (100+ pages)', () => {
    // 100 pages, need ceil(100 * 80/100) = 80 pages
    const result = computeProgress(30, 70, 80, 100, defaultRules);
    expect(result).toBe(100);
  });

  it('handles very large document with partial pages', () => {
    // 40 out of 80 required = 50% → 15 points
    const result = computeProgress(0, 0, 40, 100, defaultRules);
    expect(result).toBe(15);
  });

  it('returns integer values (no decimals)', () => {
    // 7s / 30s * 40 = 9.33... → should round to 9
    const result = computeProgress(7, 0, 0, 5, defaultRules);
    expect(result).toBe(Math.round(result));
    expect(Number.isInteger(result)).toBe(true);
  });

  it('handles 2-page PDF needing 80% ratio', () => {
    // requiredPages = ceil(2 * 80/100) = ceil(1.6) = 2
    // 1/2 pages = 50% → 15 points
    const result = computeProgress(0, 0, 1, 2, defaultRules);
    expect(result).toBe(15);
    // 2/2 pages = 100% → 30 points
    const result2 = computeProgress(0, 0, 2, 2, defaultRules);
    expect(result2).toBe(30);
  });

  it('handles 3-page PDF needing 80% ratio', () => {
    // requiredPages = ceil(3 * 80/100) = ceil(2.4) = 3
    const result = computeProgress(30, 70, 3, 3, defaultRules);
    expect(result).toBe(100);
  });

  it('all three scores contribute independently', () => {
    const timeOnly = computeProgress(30, 0, 0, 5, defaultRules); // 40
    const scrollOnly = computeProgress(0, 70, 0, 5, defaultRules); // 30
    const pagesOnly = computeProgress(0, 0, 4, 5, defaultRules); // 30
    expect(timeOnly).toBe(40);
    expect(scrollOnly).toBe(30);
    expect(pagesOnly).toBe(30);
    expect(timeOnly + scrollOnly + pagesOnly).toBe(100);
  });

  it('scroll depth of 1% gives minimal score', () => {
    // 1/70 * 30 = 0.43 → rounds to 0
    const result = computeProgress(0, 1, 0, 5, defaultRules);
    expect(result).toBe(0);
  });

  it('handles rules with very strict thresholds', () => {
    const strictRules = { min_time_seconds: 300, min_scroll_depth: 100, min_pages_ratio: 100 };
    const result = computeProgress(150, 50, 5, 10, strictRules);
    // 150/300*40=20, 50/100*30=15, 5/10*30=15 = 50
    expect(result).toBe(50);
  });

  it('handles rules with very lenient thresholds', () => {
    const lenientRules = { min_time_seconds: 1, min_scroll_depth: 1, min_pages_ratio: 1 };
    // Even 1s reading + 1% scroll + 1 page viewed should be 100
    const result = computeProgress(1, 1, 1, 100, lenientRules);
    expect(result).toBe(100);
  });

  // ── Regression: the bugs we fixed ──

  it('REGRESSION: single-page never stuck at 70%', () => {
    // This was a real bug — single-page PDFs stuck at 70% because
    // scroll=100 + pages=1/1 but time hadn't hit threshold.
    // After sufficient time, must reach 100%.
    const result = computeProgress(30, 100, 1, 1, defaultRules);
    expect(result).toBe(100);
  });

  it('REGRESSION: progress monotonically increases with more time', () => {
    const results: number[] = [];
    for (let t = 0; t <= 60; t += 5) {
      results.push(computeProgress(t, 50, 3, 5, defaultRules));
    }
    // Each value should be >= the previous
    for (let i = 1; i < results.length; i++) {
      expect(results[i]).toBeGreaterThanOrEqual(results[i - 1]);
    }
  });

  it('REGRESSION: progress monotonically increases with more scroll', () => {
    const results: number[] = [];
    for (let s = 0; s <= 100; s += 10) {
      results.push(computeProgress(15, s, 2, 5, defaultRules));
    }
    for (let i = 1; i < results.length; i++) {
      expect(results[i]).toBeGreaterThanOrEqual(results[i - 1]);
    }
  });
});
