import { z } from 'zod';

const envSchema = z.object({
  // NextAuth
  NEXTAUTH_URL: z.string().url().default('http://localhost:3000'),
  NEXTAUTH_SECRET: z.string().min(1),

  // Azure AD
  AZURE_AD_CLIENT_ID: z.string().min(1),
  AZURE_AD_CLIENT_SECRET: z.string().min(1),
  AZURE_AD_TENANT_ID: z.string().min(1),

  // SharePoint
  SHAREPOINT_SITE_ID: z.string().default(''),
  SHAREPOINT_DRIVE_ID: z.string().default(''),
  SHAREPOINT_FOLDER_ID: z.string().default(''),

  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  // Organization
  ORG_DOMAIN: z.string().default('nickelfoxnet.onmicrosoft.com'),
  DEFAULT_ORG_ID: z
    .string()
    .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'Invalid UUID')
    .default('00000000-0000-0000-0000-000000000001'),
});

export const env = envSchema.parse(process.env);
