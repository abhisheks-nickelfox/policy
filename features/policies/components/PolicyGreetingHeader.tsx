'use client';

import { useSession } from '@/features/auth/hooks/useSession';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate(): string {
  return new Date().toLocaleDateString('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function PolicyGreetingHeader() {
  const { session } = useSession();
  const firstName = session?.user?.name?.split(' ')[0] ?? null;
  const greeting = getGreeting();

  return (
    <div className="mb-6 sm:mb-8">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-text-primary text-xl font-bold sm:text-2xl">
            {firstName ? `${greeting}, ${firstName}` : 'Company Policies'}
          </h1>
          <p className="text-text-secondary mt-0.5 text-sm">
            Read and acknowledge all required policy documents.
          </p>
        </div>
        <p className="text-text-disabled text-xs sm:text-sm">{formatDate()}</p>
      </div>
    </div>
  );
}
