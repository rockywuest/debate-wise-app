import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnalyticsDashboard } from '@/components/AnalyticsDashboard';
import { PerformanceMonitor } from '@/components/PerformanceMonitor';
import { Button } from '@/components/ui/button';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useAuth } from '@/hooks/useAuth';
import { useLocalizedText } from '@/utils/i18n';

const Analytics = () => {
  const { trackPageView } = useAnalytics();
  const { user } = useAuth();
  const text = useLocalizedText();

  useEffect(() => {
    trackPageView('analytics');
  }, [trackPageView]);

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">{text('Analytics dashboard', 'Analytics-Dashboard')}</h1>
          <p className="text-muted-foreground mb-6">
            {text('Please sign in to view analytics.', 'Bitte melden Sie sich an, um die Analytics zu sehen.')}
          </p>
          <Button asChild>
            <Link to="/auth">{text('Sign In', 'Anmelden')}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <PerformanceMonitor />

      <div className="container mx-auto px-4 py-8">
        <header className="max-w-4xl mb-8">
          <h1 className="text-4xl font-bold mb-3">{text('Analytics dashboard', 'Analytics-Dashboard')}</h1>
          <p className="text-lg text-muted-foreground">
            {text(
              'Activity recorded in this browser. Nothing here leaves your device.',
              'In diesem Browser erfasste Aktivität. Nichts davon verlässt Ihr Gerät.'
            )}
          </p>
        </header>

        <AnalyticsDashboard />
      </div>
    </div>
  );
};

export default Analytics;
