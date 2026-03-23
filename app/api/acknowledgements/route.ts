import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/apiAuth';
import { env } from '@/lib/env';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const schema = z.object({
  documentId: z.string().regex(uuidPattern, 'Invalid document ID'),
  readEventId: z.string().regex(uuidPattern, 'Invalid read event ID'),
  documentVersion: z.string().min(1),
});

export async function POST(req: Request) {
  const { session, supabase, error } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: userRow } = await supabase!
    .from('users')
    .select('id')
    .eq('azure_object_id', session!.user.azureOid)
    .single();

  if (!userRow) return new Response('User not found', { status: 404 });

  // Server-side completion validation
  const { data: readEvent } = await supabase!
    .from('read_events')
    .select(
      'id, user_id, document_id, duration_seconds, scroll_depth, pages_viewed, total_pages, progress_percentage'
    )
    .eq('id', parsed.data.readEventId)
    .single();

  if (
    !readEvent ||
    readEvent.user_id !== userRow.id ||
    readEvent.document_id !== parsed.data.documentId
  ) {
    return NextResponse.json({ error: 'Invalid read event' }, { status: 400 });
  }

  const { data: rules } = await supabase!
    .from('completion_rules')
    .select('min_time_seconds, min_scroll_depth, min_pages_ratio')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .single();

  const effectiveRules = rules ?? {
    min_time_seconds: 30,
    min_scroll_depth: 70,
    min_pages_ratio: 80,
  };

  const failures: string[] = [];

  if ((readEvent.duration_seconds ?? 0) < effectiveRules.min_time_seconds) {
    failures.push(
      `Minimum reading time not met (${readEvent.duration_seconds ?? 0}s / ${effectiveRules.min_time_seconds}s required)`
    );
  }

  if ((readEvent.scroll_depth ?? 0) < effectiveRules.min_scroll_depth) {
    failures.push(
      `Minimum scroll depth not met (${readEvent.scroll_depth ?? 0}% / ${effectiveRules.min_scroll_depth}% required)`
    );
  }

  if (readEvent.total_pages && readEvent.total_pages > 0) {
    const requiredPages = Math.ceil((readEvent.total_pages * effectiveRules.min_pages_ratio) / 100);
    if ((readEvent.pages_viewed ?? 0) < requiredPages) {
      failures.push(
        `Not enough pages viewed (${readEvent.pages_viewed ?? 0} / ${requiredPages} required)`
      );
    }
  }

  if (failures.length > 0) {
    return NextResponse.json(
      {
        error: 'Completion requirements not met',
        failures,
        progress_percentage: readEvent.progress_percentage ?? 0,
      },
      { status: 422 }
    );
  }

  const { error: dbError } = await supabase!.from('acknowledgements').insert({
    organization_id: env.DEFAULT_ORG_ID,
    user_id: userRow.id,
    document_id: parsed.data.documentId,
    read_event_id: parsed.data.readEventId,
    document_version: parsed.data.documentVersion,
    acknowledged_at: new Date().toISOString(),
  });

  if (dbError) {
    if (dbError.code === '23505') {
      return NextResponse.json({ acknowledged: true }, { status: 200 });
    }
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({ acknowledged: true }, { status: 201 });
}
