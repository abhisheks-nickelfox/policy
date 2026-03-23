import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// Test the env schema validation logic separately (without loading actual env)
describe('env schema validation', () => {
  const envSchema = z.object({
    NEXTAUTH_URL: z.string().url().default('http://localhost:3000'),
    NEXTAUTH_SECRET: z.string().min(1),
    AZURE_AD_CLIENT_ID: z.string().min(1),
    AZURE_AD_CLIENT_SECRET: z.string().min(1),
    AZURE_AD_TENANT_ID: z.string().min(1),
    SHAREPOINT_SITE_ID: z.string().default(''),
    SHAREPOINT_DRIVE_ID: z.string().default(''),
    SHAREPOINT_FOLDER_ID: z.string().default(''),
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    ORG_DOMAIN: z.string().default('nickelfoxnet.onmicrosoft.com'),
    DEFAULT_ORG_ID: z
      .string()
      .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'Invalid UUID')
      .default('00000000-0000-0000-0000-000000000001'),
  });

  const validEnv = {
    NEXTAUTH_SECRET: 'test-secret',
    AZURE_AD_CLIENT_ID: 'client-id',
    AZURE_AD_CLIENT_SECRET: 'client-secret',
    AZURE_AD_TENANT_ID: 'tenant-id',
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  };

  it('accepts valid env with defaults', () => {
    const result = envSchema.safeParse(validEnv);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.NEXTAUTH_URL).toBe('http://localhost:3000');
      expect(result.data.ORG_DOMAIN).toBe('nickelfoxnet.onmicrosoft.com');
      expect(result.data.DEFAULT_ORG_ID).toBe('00000000-0000-0000-0000-000000000001');
      expect(result.data.SHAREPOINT_SITE_ID).toBe('');
    }
  });

  it('rejects missing required fields', () => {
    const result = envSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('rejects invalid Supabase URL', () => {
    const result = envSchema.safeParse({
      ...validEnv,
      NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
    });
    expect(result.success).toBe(false);
  });

  it('accepts custom DEFAULT_ORG_ID', () => {
    const result = envSchema.safeParse({
      ...validEnv,
      DEFAULT_ORG_ID: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid DEFAULT_ORG_ID', () => {
    const result = envSchema.safeParse({
      ...validEnv,
      DEFAULT_ORG_ID: 'not-a-uuid',
    });
    expect(result.success).toBe(false);
  });

  it('allows empty SharePoint IDs (demo mode)', () => {
    const result = envSchema.safeParse(validEnv);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.SHAREPOINT_SITE_ID).toBe('');
      expect(result.data.SHAREPOINT_DRIVE_ID).toBe('');
      expect(result.data.SHAREPOINT_FOLDER_ID).toBe('');
    }
  });

  // ── Edge cases: env validation ──

  it('rejects empty NEXTAUTH_SECRET', () => {
    const result = envSchema.safeParse({ ...validEnv, NEXTAUTH_SECRET: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid NEXTAUTH_URL', () => {
    const result = envSchema.safeParse({ ...validEnv, NEXTAUTH_URL: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('accepts NEXTAUTH_URL with port', () => {
    const result = envSchema.safeParse({ ...validEnv, NEXTAUTH_URL: 'http://localhost:3001' });
    expect(result.success).toBe(true);
  });

  it('accepts NEXTAUTH_URL with https', () => {
    const result = envSchema.safeParse({ ...validEnv, NEXTAUTH_URL: 'https://app.example.com' });
    expect(result.success).toBe(true);
  });

  it('rejects empty AZURE_AD_CLIENT_ID', () => {
    const result = envSchema.safeParse({ ...validEnv, AZURE_AD_CLIENT_ID: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty AZURE_AD_CLIENT_SECRET', () => {
    const result = envSchema.safeParse({ ...validEnv, AZURE_AD_CLIENT_SECRET: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty AZURE_AD_TENANT_ID', () => {
    const result = envSchema.safeParse({ ...validEnv, AZURE_AD_TENANT_ID: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty SUPABASE_SERVICE_ROLE_KEY', () => {
    const result = envSchema.safeParse({ ...validEnv, SUPABASE_SERVICE_ROLE_KEY: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty NEXT_PUBLIC_SUPABASE_ANON_KEY', () => {
    const result = envSchema.safeParse({ ...validEnv, NEXT_PUBLIC_SUPABASE_ANON_KEY: '' });
    expect(result.success).toBe(false);
  });

  it('accepts non-empty SharePoint IDs (production mode)', () => {
    const result = envSchema.safeParse({
      ...validEnv,
      SHAREPOINT_SITE_ID: 'site-123',
      SHAREPOINT_DRIVE_ID: 'drive-456',
      SHAREPOINT_FOLDER_ID: 'folder-789',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.SHAREPOINT_SITE_ID).toBe('site-123');
    }
  });

  it('accepts custom ORG_DOMAIN', () => {
    const result = envSchema.safeParse({ ...validEnv, ORG_DOMAIN: 'custom.onmicrosoft.com' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.ORG_DOMAIN).toBe('custom.onmicrosoft.com');
    }
  });

  it('rejects DEFAULT_ORG_ID with wrong format (too short)', () => {
    const result = envSchema.safeParse({ ...validEnv, DEFAULT_ORG_ID: '1234-5678' });
    expect(result.success).toBe(false);
  });

  it('accepts all-zero UUID for DEFAULT_ORG_ID', () => {
    const result = envSchema.safeParse({
      ...validEnv,
      DEFAULT_ORG_ID: '00000000-0000-0000-0000-000000000000',
    });
    expect(result.success).toBe(true);
  });

  it('all required fields cause failure when individually missing', () => {
    const requiredKeys = [
      'NEXTAUTH_SECRET',
      'AZURE_AD_CLIENT_ID',
      'AZURE_AD_CLIENT_SECRET',
      'AZURE_AD_TENANT_ID',
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
    ];
    for (const key of requiredKeys) {
      const partial = { ...validEnv };
      delete (partial as Record<string, unknown>)[key];
      const result = envSchema.safeParse(partial);
      expect(result.success).toBe(false);
    }
  });
});
