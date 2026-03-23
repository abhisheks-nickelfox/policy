import { requireAuth } from '@/lib/apiAuth';

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;

  // Demo users don't have real Microsoft access tokens
  if (session!.accessToken === 'demo-access-token') {
    return new Response(null, { status: 404 });
  }

  const response = await fetch('https://graph.microsoft.com/v1.0/me/photo/$value', {
    headers: { Authorization: `Bearer ${session!.accessToken}` },
  });

  if (!response.ok) {
    return new Response(null, { status: 404 });
  }

  const photo = await response.arrayBuffer();
  return new Response(photo, {
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'image/jpeg',
      'Cache-Control': 'private, max-age=3600',
    },
  });
}
