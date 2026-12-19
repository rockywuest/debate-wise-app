import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocalizedText } from '@/utils/i18n';

const ErrorFallback = ({ onRetry }: { onRetry: () => void }) => {
  const text = useLocalizedText();

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4" role="alert">
      <div className="max-w-md text-center space-y-4">
        <AlertTriangle className="h-10 w-10 text-destructive mx-auto" aria-hidden="true" />
        <h1 className="text-2xl font-bold">{text('Something went wrong', 'Etwas ist schiefgelaufen')}</h1>
        <p className="text-muted-foreground">
          {text(
            'This part of the page could not be displayed. You can try again or go back to the debates.',
            'Dieser Teil der Seite konnte nicht angezeigt werden. Sie können es erneut versuchen oder zu den Debatten zurückkehren.'
          )}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={onRetry}>{text('Try again', 'Erneut versuchen')}</Button>
          <Button variant="outline" asChild>
            <a href="/debates">{text('Go to debates', 'Zu den Debatten')}</a>
          </Button>
        </div>
      </div>
    </div>
  );
};

type BoundaryProps = { children: ReactNode; resetKey: string };
type BoundaryState = { error: Error | null };

class ErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidUpdate(previous: BoundaryProps) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('Route render failed:', error, info.componentStack);
    }
  }

  render() {
    if (this.state.error) {
      return <ErrorFallback onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}

/** Contains render errors to the current route and resets on navigation. */
export const RouteErrorBoundary = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
};
