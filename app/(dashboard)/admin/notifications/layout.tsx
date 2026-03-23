import { auth } from '@/lib/auth';
import { createSupabaseServerAdmin } from '@/services/supabase/server';
import { redirect } from 'next/navigation';

export default async function NotificationsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.accessToken) redirect('/login');

  const supabase = createSupabaseServerAdmin();
  const { data: user } = await supabase
    .from('users')
    .select('role')
    .eq('azure_object_id', session.user.azureOid)
    .single();

  if (!user || !['admin', 'manager'].includes(user.role)) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-text-secondary text-sm">You do not have permission to view this page.</p>
      </div>
    );
  }

  return <>{children}</>;
}
