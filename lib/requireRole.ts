import { requireAuth } from '@/lib/apiAuth';

type AllowedRole = 'admin' | 'manager';

export async function requireRole(...roles: AllowedRole[]) {
  const authResult = await requireAuth();
  if (authResult.error) return { ...authResult, userRow: null as null };

  const { supabase, session } = authResult;

  const { data: userRow } = await supabase!
    .from('users')
    .select('id, role')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow || !roles.includes(userRow.role as AllowedRole)) {
    return {
      ...authResult,
      userRow: null as null,
      error: new Response('Forbidden', { status: 403 }),
    };
  }

  return { ...authResult, userRow, error: null };
}
