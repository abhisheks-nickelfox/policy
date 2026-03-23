export const runtime = 'nodejs';

import mammoth from 'mammoth';
import DOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiAuth';
import { getFileDownloadUrl } from '@/services/graph/filesService';
import { createSupabaseServerAdmin } from '@/services/supabase/server';

const MOCK_DOCX_HTML = `
<h1>Remote Work Policy</h1>
<h2>1. Purpose</h2>
<p>This policy establishes guidelines for employees working remotely. It outlines expectations,
responsibilities, and procedures to ensure productivity and security while working from home
or other remote locations.</p>
<h2>2. Eligibility</h2>
<p>All full-time employees who have completed their probationary period are eligible for remote
work arrangements, subject to manager approval and role requirements.</p>
<h2>3. Work Hours</h2>
<p>Remote employees are expected to maintain their standard working hours and be available
during core business hours (10:00 AM - 4:00 PM local time). Flexibility may be granted
with manager approval.</p>
<h2>4. Equipment and Security</h2>
<p>Employees must use company-provided equipment and ensure their home workspace meets
security requirements. VPN must be used when accessing company resources. All company
data protection policies apply regardless of work location.</p>
<h2>5. Communication</h2>
<p>Remote employees must be reachable via company communication tools (Teams, email)
during work hours. Regular check-ins with managers and team meetings are mandatory.</p>
<h2>6. Performance</h2>
<p>Remote work privileges may be revoked if performance standards are not met. Managers
will conduct regular performance reviews to assess remote work effectiveness.</p>
<h2>7. Expenses</h2>
<p>The company will reimburse approved expenses related to remote work setup, including
internet costs up to a specified monthly limit. All expenses must be pre-approved.</p>
`;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error } = await requireAuth();
  if (error) return error;

  const supabase = createSupabaseServerAdmin();
  const { data: doc } = await supabase
    .from('policy_documents')
    .select('sharepoint_item_id, file_type')
    .eq('id', id)
    .single();

  if (!doc) return new Response('Not found', { status: 404 });
  if (doc.file_type !== 'docx') {
    return NextResponse.json({ error: 'Not a DOCX file' }, { status: 400 });
  }

  // Demo mode: return mock HTML for DOCX files
  if (doc.sharepoint_item_id.startsWith('mock-')) {
    return NextResponse.json({ html: MOCK_DOCX_HTML });
  }

  const downloadUrl = await getFileDownloadUrl(doc.sharepoint_item_id);
  const fileRes = await fetch(downloadUrl);
  const buffer = Buffer.from(await fileRes.arrayBuffer());

  const { value: rawHtml } = await mammoth.convertToHtml({ buffer });

  const { window } = new JSDOM('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const purify = DOMPurify(window as any);
  const html = purify.sanitize(rawHtml);

  return NextResponse.json({ html });
}
