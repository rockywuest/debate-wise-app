import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PerformanceMonitor } from '@/components/PerformanceMonitor';
import { DebateHeader } from '@/components/DebateHeader';
import { ArgumentFormSection } from '@/components/ArgumentFormSection';
import { ArgumentsSection } from '@/components/ArgumentsSection';
import { DebateEmptyState } from '@/components/DebateEmptyState';
import { LoadingState } from '@/components/LoadingState';
import { NotFoundState } from '@/components/NotFoundState';
import { Button } from '@/components/ui/button';
import { DebateContext } from '@/hooks/useDebateContext';
import { nestArguments, useDebateDetail } from '@/hooks/useDebateDetail';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useLocalizedText, useTranslation } from '@/utils/i18n';

const DebateDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [showArgumentForm, setShowArgumentForm] = useState(false);
  const { trackPageView, trackInteraction } = useAnalytics();
  const { t, language } = useTranslation();
  const text = useLocalizedText();
  const { debateQuery, argumentsQuery, refreshArguments } = useDebateDetail(id);

  useEffect(() => {
    if (id) {
      trackPageView('debate_detail');
    }
  }, [id, trackPageView]);

  const argumentsList = useMemo(() => argumentsQuery.data ?? [], [argumentsQuery.data]);
  const organizedArguments = useMemo(() => nestArguments(argumentsList), [argumentsList]);
  const debate = debateQuery.data;
  const debateContext = useMemo(
    () => (debate ? { debateId: debate.id, title: debate.titel, description: debate.beschreibung } : null),
    [debate]
  );

  const handleArgumentSuccess = () => {
    void refreshArguments();
    trackInteraction('argument_created', { debate_id: id });
    setShowArgumentForm(false);
  };

  if (debateQuery.isPending && debateQuery.fetchStatus !== 'idle') {
    return <LoadingState message={t('debate.loadingDebate')} />;
  }

  if (debateQuery.isError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
        <h1 className="text-2xl font-bold">{text('Could not load this debate', 'Debatte konnte nicht geladen werden')}</h1>
        <p className="text-muted-foreground">
          {text('Check your connection and try again.', 'Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.')}
        </p>
        <Button onClick={() => void debateQuery.refetch()}>{text('Try again', 'Erneut versuchen')}</Button>
      </div>
    );
  }

  if (!debate || !debateContext) {
    return (
      <NotFoundState 
        title={t('debate.notFound')} 
        description={t('debate.notFoundDescription')} 
      />
    );
  }

  const proArguments = organizedArguments.filter(arg => arg.argument_typ === 'pro');
  const contraArguments = organizedArguments.filter(arg => arg.argument_typ === 'contra');
  const neutralArguments = organizedArguments.filter(arg => arg.argument_typ === 'neutral');
  const argumentsLoading = argumentsQuery.isPending && argumentsQuery.fetchStatus !== 'idle';

  return (
    <DebateContext.Provider value={debateContext}>
      <div className="min-h-screen bg-background">
        <PerformanceMonitor />

        <div className="max-w-5xl mx-auto px-6 py-8">
          <DebateHeader
            debate={debate}
            argumentsCount={argumentsList.length}
            participantsCount={new Set(argumentsList.map(a => a.benutzer_id)).size}
            language={language}
            onShowForm={() => setShowArgumentForm(!showArgumentForm)}
          />

          {showArgumentForm && (
            <ArgumentFormSection
              debateId={debate.id}
              onSuccess={handleArgumentSuccess}
            />
          )}

          {argumentsLoading && (
            <div className="text-center py-16" role="status">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4" aria-hidden="true"></div>
              <p className="text-lg text-muted-foreground font-medium">{t('debate.loadingArguments')}</p>
            </div>
          )}

          {argumentsQuery.isError && (
            <div className="text-center py-8 space-y-3" role="alert">
              <p className="text-muted-foreground">
                {text('Arguments could not be loaded.', 'Argumente konnten nicht geladen werden.')}
              </p>
              <Button variant="outline" onClick={() => void argumentsQuery.refetch()}>
                {text('Try again', 'Erneut versuchen')}
              </Button>
            </div>
          )}

          <div className="space-y-12">
            <ArgumentsSection type="pro" arguments={proArguments} debateId={debate.id} />
            <ArgumentsSection type="contra" arguments={contraArguments} debateId={debate.id} />
            <ArgumentsSection type="neutral" arguments={neutralArguments} debateId={debate.id} />

            {argumentsQuery.isSuccess && argumentsList.length === 0 && (
              <DebateEmptyState
                onAddArgument={() => setShowArgumentForm(true)}
                language={language}
              />
            )}
          </div>
        </div>
      </div>
    </DebateContext.Provider>
  );
};

export default DebateDetail;
