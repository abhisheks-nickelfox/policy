import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/apiAuth';
import { env } from '@/lib/env';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const schema = z.object({
  documentId: z.string().regex(uuidPattern, 'Invalid document ID'),
  totalPages: z.number().int().positive().optional(),
});

export async function POST(req: Request) {
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    console.error(
      '[read-events POST] Validation failed:',
      JSON.stringify(body),
      parsed.error.flatten()
    );
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: userRow } = await supabase!
    .from('users')
    .select('id')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow) return new Response('User not found', { status: 404 });

  const { data: rules } = await supabase!
    .from('completion_rules')
    .select('min_time_seconds, min_scroll_depth, min_pages_ratio')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .single();

  const { data, error: dbError } = await supabase!
    .from('read_events')
    .insert({
      organization_id: env.DEFAULT_ORG_ID,
      user_id: userRow.id,
      document_id: parsed.data.documentId,
      total_pages: parsed.data.totalPages ?? null,
      started_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      readEventId: data.id,
      completionRules: rules ?? {
        min_time_seconds: 30,
        min_scroll_depth: 70,
        min_pages_ratio: 80,
      },
    },
    { status: 201 }
  );
}
