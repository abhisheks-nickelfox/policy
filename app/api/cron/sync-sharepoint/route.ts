import { NextResponse } from 'next/server';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { listPoliciesFromSharePoint } from '@/services/graph/filesService';
import { fileTypeFromMime, fileTypeFromName } from '@/utils/fileUtils';
import { env } from '@/lib/env';

export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createSupabaseServerAdmin();

  // Get existing document IDs before sync
  const { data: existingDocs } = await supabase
    .from('policy_documents')
    .select('sharepoint_item_id')
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .eq('is_active', true);

  const existingIds = new Set((existingDocs ?? []).map((d) => d.sharepoint_item_id));

  const graphItems = await listPoliciesFromSharePoint();

  if (graphItems.length === 0) {
    return NextResponse.json({ synced: 0, new_policies: 0 });
  }

  const upsertRows = graphItems.map((item) => ({
    organization_id: env.DEFAULT_ORG_ID,
    sharepoint_item_id: item.id,
    name: item.name,
    file_type: item.file?.mimeType
      ? fileTypeFromMime(item.file.mimeType)
      : fileTypeFromName(item.name),
    version: item.eTag,
    is_active: true,
  }));

  const { error: dbError } = await supabase
    .from('policy_documents')
    .upsert(upsertRows, { onConflict: 'organization_id,sharepoint_item_id' });

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  // Mark documents not in SharePoint as inactive
  const activeIds = graphItems.map((item) => item.id);
  await supabase
    .from('policy_documents')
    .update({ is_active: false })
    .eq('organization_id', env.DEFAULT_ORG_ID)
    .not('sharepoint_item_id', 'in', `(${activeIds.join(',')})`);

  // Detect new policies and notify all employees
  const newPolicies = graphItems.filter((item) => !existingIds.has(item.id));

  if (newPolicies.length > 0) {
    // Get all employees in the org
    const { data: employees } = await supabase
      .from('users')
      .select('id')
      .eq('organization_id', env.DEFAULT_ORG_ID);

    // Get the newly upserted document records
    const newItemIds = newPolicies.map((p) => p.id);
    const { data: newDocs } = await supabase
      .from('policy_documents')
      .select('id, name, sharepoint_item_id')
      .eq('organization_id', env.DEFAULT_ORG_ID)
      .in('sharepoint_item_id', newItemIds);

    for (const doc of newDocs ?? []) {
      for (const emp of employees ?? []) {
        await supabase.from('notifications').insert({
          organization_id: env.DEFAULT_ORG_ID,
          user_id: emp.id,
          document_id: doc.id,
          type: 'new_policy',
          subject: `New policy added: ${doc.name}`,
        });
      }
    }
  }

  return NextResponse.json({ synced: upsertRows.length, new_policies: newPolicies.length });
}
