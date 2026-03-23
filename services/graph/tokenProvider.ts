let cachedToken: { value: string; expiresAt: number } | null = null;

/**
 * Returns an app-only access token using client credentials flow.
 * Used for server-side Graph API calls (SharePoint file access).
 * Token is cached and refreshed automatically before expiry.
 */
export async function getGraphAccessToken(): Promise<string> {
  if (cachedToken && Date.now() / 1000 < cachedToken.expiresAt - 60) {
    return cachedToken.value;
  }

  const tenantId = process.env.AZURE_AD_TENANT_ID!;
  const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.AZURE_AD_CLIENT_ID!,
      client_secret: process.env.AZURE_AD_CLIENT_SECRET!,
      grant_type: 'client_credentials',
      scope: 'https://graph.microsoft.com/.default',
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(`Failed to get app token: ${data.error_description ?? data.error}`);
  }

  cachedToken = {
    value: data.access_token,
    expiresAt: Math.floor(Date.now() / 1000) + data.expires_in,
  };

  return cachedToken.value;
}
