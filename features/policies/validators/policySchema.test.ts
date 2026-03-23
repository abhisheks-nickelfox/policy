import { describe, it, expect } from 'vitest';
import { policyFileSchema } from './policySchema';

describe('policyFileSchema', () => {
  const validPolicy = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    sharepointItemId: 'mock-pdf-001',
    name: 'Test Policy.pdf',
    fileType: 'pdf' as const,
    version: '"v1"',
    acknowledged: false,
    acknowledgedAt: null,
  };

  it('accepts a valid policy file', () => {
    const result = policyFileSchema.safeParse(validPolicy);
    expect(result.success).toBe(true);
  });

  it('accepts acknowledged policy with date', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      acknowledged: true,
      acknowledgedAt: '2026-03-20T12:00:00Z',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid UUID for id', () => {
    const result = policyFileSchema.safeParse({ ...validPolicy, id: 'not-a-uuid' });
    expect(result.success).toBe(false);
  });

  it('rejects empty name', () => {
    const result = policyFileSchema.safeParse({ ...validPolicy, name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid file type', () => {
    const result = policyFileSchema.safeParse({ ...validPolicy, fileType: 'xlsx' });
    expect(result.success).toBe(false);
  });

  it('allows all valid file types', () => {
    for (const fileType of ['pdf', 'docx', 'pptx', 'other']) {
      const result = policyFileSchema.safeParse({ ...validPolicy, fileType });
      expect(result.success).toBe(true);
    }
  });

  it('rejects missing required fields', () => {
    const result = policyFileSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  // ── UUID edge cases (critical — we had real bugs with UUID validation) ──

  it('accepts uppercase UUID', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      id: 'A1B2C3D4-E5F6-7890-ABCD-EF1234567890',
    });
    expect(result.success).toBe(true);
  });

  it('accepts mixed-case UUID', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      id: 'a1B2c3D4-e5F6-7890-AbCd-eF1234567890',
    });
    expect(result.success).toBe(true);
  });

  it('rejects UUID with extra characters', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      id: '123e4567-e89b-12d3-a456-426614174000-extra',
    });
    expect(result.success).toBe(false);
  });

  it('rejects UUID with spaces', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      id: ' 123e4567-e89b-12d3-a456-426614174000',
    });
    expect(result.success).toBe(false);
  });

  it('rejects UUID without dashes', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      id: '123e4567e89b12d3a456426614174000',
    });
    expect(result.success).toBe(false);
  });

  // ── Other field edge cases ──

  it('accepts version string with quotes', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      version: '"v2-updated"',
    });
    expect(result.success).toBe(true);
  });

  it('accepts empty version string', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      version: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejects non-string sharepointItemId', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      sharepointItemId: 12345,
    });
    expect(result.success).toBe(false);
  });

  it('accepts very long document names', () => {
    const longName = 'A'.repeat(500) + '.pdf';
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      name: longName,
    });
    expect(result.success).toBe(true);
  });

  it('rejects null for required boolean acknowledged', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      acknowledged: null,
    });
    expect(result.success).toBe(false);
  });

  it('accepts acknowledgedAt as null when not acknowledged', () => {
    const result = policyFileSchema.safeParse({
      ...validPolicy,
      acknowledged: false,
      acknowledgedAt: null,
    });
    expect(result.success).toBe(true);
  });
});
