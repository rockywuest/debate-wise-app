
import { useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { AdminDashboard } from '@/components/AdminDashboard';
import { useLocalizedText } from '@/utils/i18n';
import { useUserRole } from '@/hooks/useUserRole';
import { useToast } from '@/components/ui/use-toast';

const Admin = () => {
  const { user, loading: authLoading } = useAuth();
  const { loading: roleLoading, isAdmin } = useUserRole();
  const navigate = useNavigate();
  const { toast } = useToast();
  const text = useLocalizedText();

  const admin = isAdmin();
  const authorized = !authLoading && !roleLoading && !!user && admin;
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (authLoading || roleLoading || redirectedRef.current) return;

    if (!user) {
      redirectedRef.current = true;
      navigate('/auth', { replace: true, state: { from: '/admin' } });
      return;
    }

    if (!admin) {
      redirectedRef.current = true;
      toast({
        title: text('Access denied', 'Zugriff verweigert'),
        description: text('You do not have permission to access this area.', 'Sie haben keine Berechtigung für diesen Bereich.'),
        variant: 'destructive'
      });
      navigate('/debates', { replace: true });
    }
  }, [user, admin, authLoading, roleLoading, navigate, toast, text]);

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center" role="status">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" aria-hidden="true"></div>
          <p className="mt-2 text-muted-foreground">
            {text('Checking permissions...', 'Überprüfe Berechtigungen...')}
          </p>
        </div>
      </div>
    );
  }

  return <AdminDashboard />;
};

export default Admin;
