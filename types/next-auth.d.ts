import 'next-auth';

declare module 'next-auth' {
  interface Session {
    accessToken: string;
    user: {
      azureOid: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    azureOid?: string;
    error?: string;
  }
}
