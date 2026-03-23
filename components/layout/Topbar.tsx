'use client';

import { signOut } from 'next-auth/react';
import { useState } from 'react';
import { useSession } from '@/features/auth/hooks/useSession';
import { Button } from '@/components/ui/Button';

interface TopbarProps {
  onMenuClick: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { session, accessToken } = useSession();
  const [photoError, setPhotoError] = useState(false);
  const name = session?.user?.name ?? session?.user?.email ?? '';
  const initials = name
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');
  const isDemo = accessToken === 'demo-access-token';
  const showPhoto = !isDemo && !photoError;

  return (
    <header className="border-border bg-background sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 md:h-[var(--topbar-height)] md:px-6">
      <div className="flex items-center gap-3">
        {/* Hamburger — mobile only */}
        <button
          onClick={onMenuClick}
          className="text-text-secondary hover:bg-surface-alt hover:text-text-primary flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] md:hidden"
          aria-label="Open menu"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <span className="text-text-primary text-sm font-semibold sm:text-base">
          Company Policies
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="bg-accent-light text-accent relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold">
            {showPhoto ? (
              <img
                src="/api/me/photo"
                alt={name}
                className="h-full w-full object-cover"
                onError={() => setPhotoError(true)}
              />
            ) : (
              initials
            )}
          </div>
          <div className="hidden sm:block">
            {session?.user?.name && (
              <p className="text-text-primary text-sm leading-tight font-medium">
                {session.user.name}
              </p>
            )}
            <p className="text-text-secondary text-xs leading-tight">{session?.user?.email}</p>
          </div>
        </div>
        <div className="bg-border hidden h-5 w-px sm:block" />
        <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: '/login' })}>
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
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </header>
  );
}
