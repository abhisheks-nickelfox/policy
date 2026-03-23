'use client';

import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';

const DEMO_ROLES = [
  {
    role: 'admin',
    label: 'Admin',
    description: 'Full access — manage policies & compliance',
    icon: (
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
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
  {
    role: 'manager',
    label: 'Manager',
    description: 'View compliance dashboard',
    icon: (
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
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    role: 'employee',
    label: 'Employee',
    description: 'Read & acknowledge policies',
    icon: (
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
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
] as const;

export function LoginButton() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') ?? '/';
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

  return (
    <div className="space-y-5">
      <button
        onClick={() => signIn('microsoft-entra-id', { callbackUrl })}
        className="bg-accent hover:bg-accent-hover focus-visible:ring-accent inline-flex w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] px-4 py-2.5 text-sm font-medium text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <MicrosoftIcon />
        Sign in with Microsoft
      </button>

      {isDemoMode && (
        <>
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="border-border w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-background text-text-secondary px-3">or use demo login</span>
            </div>
          </div>

          <div className="space-y-2">
            {DEMO_ROLES.map(({ role, label, description, icon }) => (
              <button
                key={role}
                onClick={() => signIn('demo-login', { callbackUrl, role })}
                className="group border-border bg-background hover:border-accent/40 hover:bg-accent-light focus-visible:ring-accent flex w-full items-center gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-left transition-all focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <span className="bg-surface-alt text-text-secondary group-hover:bg-accent/10 group-hover:text-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] transition-colors">
                  {icon}
                </span>
                <div>
                  <span className="text-text-primary block text-sm font-medium">{label}</span>
                  <span className="text-text-secondary block text-xs">{description}</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function MicrosoftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}
