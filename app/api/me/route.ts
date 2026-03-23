import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiAuth';

export async function GET() {
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  const { data: userRow } = await supabase!
    .from('users')
    .select('id, email, display_name, role')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow) return new Response('Not found', { status: 404 });

  return NextResponse.json(userRow);
}
