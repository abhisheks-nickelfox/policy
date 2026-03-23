import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/apiAuth';
import { env } from '@/lib/env';

const schema = z.object({
  durationSeconds: z.number().int().min(0),
  scrollDepth: z.number().int().min(0).max(100),
  pagesViewed: z.number().int().min(0),
  totalPages: z.number().int().positive().optional(),
  lastPage: z.number().int().min(0).optional(),
});

function computeProgress(
  durationSeconds: number,
  scrollDepth: number,
  pagesViewed: number,
  totalPages: number | null,
  rules: { min_time_seconds: number; min_scroll_depth: number; min_pages_ratio: number }
): number {
  const timeScore = Math.min(durationSeconds / rules.min_time_seconds, 1) * 40;
  const scrollScore = Math.min(scrollDepth / rules.min_scroll_depth, 1) * 30;

  let pageScore = 30;
  if (totalPages && totalPages > 0) {
    const requiredPages = Math.ceil((totalPages * rules.min_pages_ratio) / 100);
    pageScore = Math.min(pagesViewed / requiredPages, 1) * 30;
  }

  return Math.min(Math.round(timeScore + scrollScore + pageScore), 100);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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

  const { data: existing } = await supabase!
    .from('read_events')
    .select(
      'id, user_id, total_pages, completed_at, scroll_depth, pages_viewed, progress_percentage'
    )
    .eq('id', id)
    .single();

  if (!existing || existing.user_id !== userRow.id) {
    return new Response('Not found', { status: 404 });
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

  const totalPages = parsed.data.totalPages ?? existing.total_pages;

  // Use high-water marks — never decrease scroll/pages/progress
  const scrollDepth = Math.max(parsed.data.scrollDepth, existing.scroll_depth ?? 0);
  const pagesViewed = Math.max(parsed.data.pagesViewed, existing.pages_viewed ?? 0);

  const progress = computeProgress(
    parsed.data.durationSeconds,
    scrollDepth,
    pagesViewed,
    totalPages,
    effectiveRules
  );

  const finalProgress = Math.max(progress, existing.progress_percentage ?? 0);

  const updateData: Record<string, unknown> = {
    duration_seconds: parsed.data.durationSeconds,
    scroll_depth: scrollDepth,
    pages_viewed: pagesViewed,
    last_page: parsed.data.lastPage ?? 0,
    progress_percentage: finalProgress,
  };

  if (totalPages) updateData.total_pages = totalPages;
  if (finalProgress >= 100 && !existing.completed_at) {
    updateData.completed_at = new Date().toISOString();
  }

  const { error: dbError } = await supabase!.from('read_events').update(updateData).eq('id', id);

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({
    progress_percentage: finalProgress,
    canAcknowledge: finalProgress >= 100,
  });
}
