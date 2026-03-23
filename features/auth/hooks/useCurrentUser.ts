import { useQuery } from '@tanstack/react-query';

export interface CurrentUser {
  id: string;
  email: string;
  display_name: string | null;
  role: 'employee' | 'manager' | 'admin';
}

async function fetchCurrentUser(): Promise<CurrentUser> {
  const res = await fetch('/api/me');
  if (!res.ok) throw new Error('Failed to fetch current user');
  return res.json();
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: fetchCurrentUser,
    staleTime: 5 * 60 * 1000, // 5 min — role doesn't change often
  });
}
