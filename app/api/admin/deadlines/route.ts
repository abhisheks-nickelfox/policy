import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/requireRole';
import { env } from '@/lib/env';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const schema = z.object({
  documentId: z.string().regex(uuidPattern, 'Invalid document ID'),
  deadlineAt: z.string().datetime(),
});

export async function POST(req: Request) {
  const { supabase, userRow, error } = await requireRole('admin', 'manager');
  if (error) return error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { error: dbError } = await supabase!.from('policy_deadlines').upsert(
    {
      organization_id: env.DEFAULT_ORG_ID,
      document_id: parsed.data.documentId,
      deadline_at: parsed.data.deadlineAt,
      created_by: userRow!.id,
    },
    { onConflict: 'organization_id,document_id' }
  );

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
