import NextAuth from 'next-auth';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';
import Credentials from 'next-auth/providers/credentials';
import { createSupabaseServerAdmin } from '@/services/supabase/server';

/** Demo users — only available when DEMO_MODE=true */
const DEMO_USERS: Record<string, { azureOid: string; email: string; name: string; role: string }> =
  {
    admin: {
      azureOid: 'test-admin-oid',
      email: 'admin@nickelfoxnet.onmicrosoft.com',
      name: 'Admin User',
      role: 'admin',
    },
    manager: {
      azureOid: 'test-manager-oid',
      email: 'manager@nickelfoxnet.onmicrosoft.com',
      name: 'Manager User',
      role: 'manager',
    },
    employee: {
      azureOid: 'test-employee-oid',
      email: 'employee@nickelfoxnet.onmicrosoft.com',
      name: 'Employee User',
      role: 'employee',
    },
  };

const isDemoMode = process.env.DEMO_MODE === 'true';

const providers = [
  MicrosoftEntraID({
    clientId: process.env.AZURE_AD_CLIENT_ID!,
    clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
    issuer: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID!}/v2.0`,
    authorization: {
      params: {
        scope: 'openid profile email offline_access User.Read',
      },
    },
  }),
];

// Add credentials provider in demo mode
if (isDemoMode) {
  providers.push(
    Credentials({
      id: 'demo-login',
      name: 'Demo Login',
      credentials: {
        role: { label: 'Role', type: 'text' },
      },
      async authorize(credentials) {
        const role = (credentials?.role as string) ?? '';
        const user = DEMO_USERS[role];
        if (!user) return null;

        return {
          id: user.azureOid,
          email: user.email,
          name: user.name,
        };
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as any
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,

  session: { strategy: 'jwt' },

  callbacks: {
    async signIn({ account, profile, user }) {
      // Demo login — skip domain check, upsert from known users
      if (account?.provider === 'demo-login') {
        const demoUser = Object.values(DEMO_USERS).find((u) => u.azureOid === user.id);
        if (!demoUser) return false;

        const supabase = createSupabaseServerAdmin();
        await supabase.from('users').upsert(
          {
            azure_object_id: demoUser.azureOid,
            email: demoUser.email,
            display_name: demoUser.name,
            role: demoUser.role,
            organization_id: process.env.DEFAULT_ORG_ID ?? '00000000-0000-0000-0000-000000000001',
            onboarded_at: new Date().toISOString(),
          },
          { onConflict: 'azure_object_id' }
        );
        return true;
      }

      // Microsoft Entra ID login
      // Some Azure tenants return preferred_username instead of email
      const rawEmail =
        profile?.email ?? (profile as Record<string, unknown>)?.preferred_username ?? '';
      const email = (rawEmail as string).toLowerCase();
      const orgDomain = process.env.ORG_DOMAIN ?? 'nickelfoxnet.onmicrosoft.com';

      console.log(
        '[auth] signIn profile email:',
        profile?.email,
        'preferred_username:',
        (profile as Record<string, unknown>)?.preferred_username,
        'orgDomain:',
        orgDomain
      );

      if (!email || !email.endsWith(`@${orgDomain}`)) {
        console.log('[auth] signIn rejected — email:', email);
        return false;
      }

      const supabase = createSupabaseServerAdmin();
      const orgId = process.env.DEFAULT_ORG_ID ?? '00000000-0000-0000-0000-000000000001';

      // Check if user already exists so we don't overwrite an admin's role
      const { data: existing } = await supabase
        .from('users')
        .select('id')
        .eq('azure_object_id', profile?.sub)
        .single();

      if (existing) {
        // Update profile fields only — preserve existing role
        await supabase
          .from('users')
          .update({ email, display_name: profile?.name ?? null })
          .eq('azure_object_id', profile?.sub);
      } else {
        // First login — insert with default employee role
        await supabase.from('users').insert({
          azure_object_id: profile?.sub,
          email,
          display_name: profile?.name ?? null,
          role: 'employee',
          organization_id: orgId,
          onboarded_at: new Date().toISOString(),
        });
      }

      return true;
    },

    async jwt({ token, account, profile, user }) {
      if (account) {
        if (account.provider === 'demo-login') {
          // For demo login, set a fake access token and the azure OID
          token.accessToken = 'demo-access-token';
          token.azureOid = user?.id;
          token.expiresAt = Math.floor(Date.now() / 1000) + 86400; // 24h
        } else {
          token.accessToken = account.access_token;
          token.refreshToken = account.refresh_token;
          token.expiresAt = account.expires_at;
          token.azureOid = (profile as { sub?: string })?.sub;
        }
      }

      // Refresh access token if expired (skip for demo)
      if (
        token.accessToken !== 'demo-access-token' &&
        token.expiresAt &&
        Date.now() / 1000 > (token.expiresAt as number) - 60
      ) {
        token = await refreshAccessToken(token);
      }

      return token;
    },

    async session({ session, token }) {
      session.accessToken = token.accessToken as string;
      session.user.azureOid = token.azureOid as string;
      return session;
    },
  },

  pages: {
    signIn: '/login',
    error: '/login',
  },
});

async function refreshAccessToken(token: Record<string, unknown>) {
  try {
    const tenantId = process.env.AZURE_AD_TENANT_ID!;
    const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.AZURE_AD_CLIENT_ID!,
        client_secret: process.env.AZURE_AD_CLIENT_SECRET!,
        grant_type: 'refresh_token',
        refresh_token: token.refreshToken as string,
      }),
    });
    const refreshed = await response.json();
    if (!response.ok) throw refreshed;
    return {
      ...token,
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token ?? token.refreshToken,
      expiresAt: Math.floor(Date.now() / 1000) + refreshed.expires_in,
    };
  } catch {
    return { ...token, error: 'RefreshAccessTokenError' };
  }
}
