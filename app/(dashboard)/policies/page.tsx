import { PolicyList } from '@/features/policies/components/PolicyList';
import { PolicyGreetingHeader } from '@/features/policies/components/PolicyGreetingHeader';

export const metadata = { title: 'Policies — NFX' };

export default function PoliciesPage() {
  return (
    <div className="px-4 py-6 sm:px-6 sm:py-8">
      <PolicyGreetingHeader />
      <PolicyList />
    </div>
  );
}
