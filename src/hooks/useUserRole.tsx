import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { supabase } from '@/integrations/supabase/client';

export type UserRole = 'admin' | 'moderator' | 'user';

const ROLE_RANK: Record<UserRole, number> = { admin: 3, moderator: 2, user: 1 };

const isUserRole = (value: unknown): value is UserRole =>
  value === 'admin' || value === 'moderator' || value === 'user';

/**
 * The role is resolved server-side from auth.uid(); the UI only uses it to
 * show or hide admin entry points. Authorization itself is enforced by RLS.
 */
export const useUserRole = () => {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;

  const roleQuery = useQuery({
    queryKey: ['user-role', userId],
    queryFn: async (): Promise<UserRole> => {
      const { data, error } = await supabase.rpc('get_my_role');
      if (error) throw error;
      return isUserRole(data) ? data : 'user';
    },
    enabled: Boolean(userId),
    staleTime: 5 * 60 * 1000
  });

  // While auth resolves, or a signed-in user's role is still in flight, the
  // role is unknown: never report "no access" in that window.
  const loading = authLoading || (Boolean(userId) && roleQuery.isPending && !roleQuery.isError);
  const role: UserRole | null = userId ? (roleQuery.data ?? (roleQuery.isError ? 'user' : null)) : null;

  const hasRole = (requiredRole: UserRole): boolean => (role ? ROLE_RANK[role] >= ROLE_RANK[requiredRole] : false);

  return {
    role,
    loading,
    hasRole,
    isAdmin: () => hasRole('admin'),
    isModerator: () => hasRole('moderator')
  };
};
