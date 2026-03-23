import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { PrintButton } from './PrintButton';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CertificatePage({ params }: Props) {
  const { id } = await params;
  const session = await auth();
  if (!session?.accessToken) redirect('/login');

  const supabase = createSupabaseServerAdmin();

  const { data: user } = await supabase
    .from('users')
    .select('id, display_name, email')
    .eq('azure_object_id', session.user.azureOid)
    .single();

  if (!user) redirect('/login');

  const { data: ack } = await supabase
    .from('acknowledgements')
    .select('acknowledged_at, document_version')
    .eq('user_id', user.id)
    .eq('document_id', id)
    .order('acknowledged_at', { ascending: false })
    .limit(1)
    .single();

  const { data: doc } = await supabase
    .from('policy_documents')
    .select('name, file_type, version')
    .eq('id', id)
    .single();

  if (!ack || !doc) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-text-secondary text-sm">
          Certificate not available — policy not yet acknowledged.
        </p>
      </div>
    );
  }

  const acknowledgedDate = new Date(ack.acknowledged_at).toLocaleDateString('en', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const issuedDate = new Date().toLocaleDateString('en', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <>
      <style>{`@media print { .no-print { display: none !important; } body { background: white; } }`}</style>

      {/* Print / Back controls */}
      <div className="no-print border-border bg-surface flex items-center justify-between border-b px-6 py-3">
        <a
          href="/policies"
          className="text-text-secondary hover:text-text-primary flex items-center gap-2 text-sm"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back to Policies
        </a>
        <PrintButton />
      </div>

      {/* Certificate */}
      <div className="bg-surface-alt flex min-h-[calc(100vh-57px)] items-center justify-center p-8 print:min-h-screen print:bg-white print:p-0">
        <div className="border-border w-full max-w-2xl rounded-[var(--radius-xl)] border-2 bg-white p-12 shadow-lg print:rounded-none print:border-0 print:shadow-none">
          {/* Header */}
          <div className="mb-8 text-center">
            <div className="bg-accent mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[var(--radius-lg)] text-white">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <p className="text-text-disabled text-xs font-semibold tracking-[0.2em] uppercase">
              Nickelfox · NFX Policies
            </p>
            <h1 className="text-text-primary mt-2 text-3xl font-bold">
              Certificate of Acknowledgement
            </h1>
          </div>

          {/* Divider */}
          <div className="my-6 flex items-center gap-4">
            <div className="bg-border h-px flex-1" />
            <div className="bg-status-read/10 text-status-read flex h-8 w-8 items-center justify-center rounded-full">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="bg-border h-px flex-1" />
          </div>

          {/* Body */}
          <div className="space-y-5 text-center">
            <p className="text-text-secondary text-sm">This certifies that</p>

            <div>
              <p className="text-text-primary text-2xl font-bold">
                {user.display_name ?? user.email}
              </p>
              <p className="text-text-disabled mt-0.5 text-sm">{user.email}</p>
            </div>

            <p className="text-text-secondary text-sm">
              has read and acknowledged the following policy document:
            </p>

            <div className="border-border bg-surface-alt rounded-[var(--radius-lg)] border px-6 py-4">
              <p className="text-text-primary text-lg font-bold">{doc.name}</p>
              <p className="text-text-disabled mt-1 text-xs">
                Version: {doc.version} · Type: {doc.file_type.toUpperCase()}
              </p>
            </div>

            <p className="text-text-secondary text-sm">
              Acknowledged on{' '}
              <span className="text-text-primary font-semibold">{acknowledgedDate}</span>
            </p>
          </div>

          {/* Divider */}
          <div className="bg-border my-8 h-px" />

          {/* Footer */}
          <div className="flex items-end justify-between">
            <div>
              <div className="bg-text-primary/30 mb-1 h-px w-48" />
              <p className="text-text-secondary text-xs">Authorized Signature</p>
              <p className="text-text-primary text-xs font-medium">Nickelfox HR & Compliance</p>
            </div>
            <div className="text-right">
              <p className="text-text-disabled text-xs">Certificate ID</p>
              <p className="text-text-secondary font-mono text-xs">
                {id.slice(0, 8).toUpperCase()}
              </p>
              <p className="text-text-disabled mt-1 text-xs">Issued {issuedDate}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
