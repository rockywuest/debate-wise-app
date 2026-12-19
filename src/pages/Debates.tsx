import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { useDebates } from '@/hooks/useDebates';
import { CreateDebateForm } from '@/components/CreateDebateForm';
import { formatLocalizedDate, useLocalizedText, useTranslation } from '@/utils/i18n';
import { MessageSquare, Users, Clock, TrendingUp, ArrowRight } from 'lucide-react';

const Debates = () => {
  const { debates, loading, error, fetchDebates } = useDebates();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  const text = useLocalizedText();

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="text-center py-16" role="status">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4" aria-hidden="true"></div>
            <p className="text-lg text-muted-foreground font-medium">{t('common.loading')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              {t('debates.intelligentTitle')}
            </h1>
            <p className="text-muted-foreground">
              {t('debates.intelligentSubtitle')}
            </p>
          </div>

          {user && <CreateDebateForm onCreated={(debate) => navigate(`/debates/${debate.id}`)} />}
        </div>

        {!user && (
          <Card className="mb-8 bg-blue-50 border-blue-200">
            <CardContent className="p-6 text-center">
              <MessageSquare className="h-12 w-12 text-blue-600 mx-auto mb-4" aria-hidden="true" />
              <h2 className="text-lg font-semibold mb-2">
                {t('debates.welcomeTitle')}
              </h2>
              <p className="text-muted-foreground mb-4">
                {t('debates.welcomeDescription')}
              </p>
              <Button asChild className="gap-2">
                <Link to="/auth">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  {t('auth.signIn')}
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {error ? (
          <Card role="alert">
            <CardContent className="p-12 text-center space-y-4">
              <p className="text-muted-foreground">
                {text('Debates could not be loaded.', 'Debatten konnten nicht geladen werden.')}
              </p>
              <Button variant="outline" onClick={() => void fetchDebates()}>
                {text('Try again', 'Erneut versuchen')}
              </Button>
            </CardContent>
          </Card>
        ) : debates.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <MessageSquare className="h-16 w-16 text-muted-foreground mx-auto mb-4" aria-hidden="true" />
              <h2 className="text-lg font-semibold mb-2">
                {t('debates.noDebatesTitle')}
              </h2>
              <p className="text-muted-foreground">{t('debates.noDebatesDescription')}</p>
            </CardContent>
          </Card>
        ) : (
          <ul className="grid gap-6">
            {debates.map((debate) => (
              <li key={debate.id}>
                <Link
                  to={`/debates/${debate.id}`}
                  className="group block rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Card className="transition-shadow group-hover:shadow-md">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-xl mb-2 transition-colors group-hover:text-primary">
                            {debate.titel}
                          </CardTitle>
                          {debate.beschreibung && (
                            <p className="text-muted-foreground text-sm line-clamp-2">
                              {debate.beschreibung}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className="shrink-0 gap-1">
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                          {t('debates.active')}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-4">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" aria-hidden="true" />
                            <time dateTime={debate.erstellt_am}>{formatLocalizedDate(debate.erstellt_am, language)}</time>
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageSquare className="h-4 w-4" aria-hidden="true" />
                            {t('debates.discussion')}
                          </span>
                        </div>
                        <span className="flex items-center gap-2 font-medium text-foreground">
                          {t('debates.joinDiscussion')}
                          <ArrowRight
                            className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default Debates;
