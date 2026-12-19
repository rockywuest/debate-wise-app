import { useMemo, useState } from 'react';
import { Award, MessageSquare, TrendingUp, Users, type LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AnalyticsBarList, type BarDatum } from '@/components/AnalyticsBarList';
import { useAnalytics, type StoredAnalyticsEvent } from '@/hooks/useAnalytics';
import { getDateLocale, useLocalizedText, useTranslation } from '@/utils/i18n';

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_ACTIVITY_LIMIT = 10;
const QUALITY_ORDER: readonly string[] = ['excellent', 'good', 'needs_improvement'];
const UUID_SUFFIX =/_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const readString = (data: Record<string, unknown>, key: string): string | undefined => {
  const value = data[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

const readNumber = (data: Record<string, unknown>, key: string): number | undefined => {
  const value = data[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

// Older builds tracked one page key per debate id; fold them into one bucket.
const normalizePageKey = (page: string): string => page.replace(UUID_SUFFIX, '').replace(/^\//, '') || 'home';

const countBy = (events: StoredAnalyticsEvent[], keyOf: (event: StoredAnalyticsEvent) => string) => {
  const counts = new Map<string, number>();
  for (const event of events) {
    const key = keyOf(event);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

type StatTileProps = {
  title: string;
  value: string;
  hint: string;
  icon: LucideIcon;
};

const StatTile = ({ title, value, hint, icon: Icon }: StatTileProps) => (
  <Card>
    <CardHeader className="pb-2">
      <div className="flex items-center justify-between gap-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </div>
    </CardHeader>
    <CardContent>
      <p className="text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </CardContent>
  </Card>
);

export const AnalyticsDashboard = () => {
  const { getAnalyticsData } = useAnalytics();
  const { language } = useTranslation();
  const text = useLocalizedText();

  // Snapshot once per mount: the store is localStorage and render must stay pure.
  const [events] = useState(getAnalyticsData);
  const [recentWindowCutoff] = useState(() => Date.now() - DAY_MS);

  const pageLabel = (key: string): string => {
    switch (key) {
      case 'analytics':
        return text('Analytics', 'Analytics');
      case 'debate_detail':
        return text('Debate detail', 'Debattendetail');
      case 'home':
        return text('Home', 'Startseite');
      default:
        return key.replace(/_/g, ' ');
    }
  };

  const qualityLabel = (key: string): string => {
    switch (key) {
      case 'excellent':
        return text('Excellent (≥ 80)', 'Exzellent (≥ 80)');
      case 'good':
        return text('Good (60–79)', 'Gut (60–79)');
      case 'needs_improvement':
        return text('Needs improvement (< 60)', 'Verbesserungswürdig (< 60)');
      default:
        return text('Unknown', 'Unbekannt');
    }
  };

  const eventTypeLabel = (eventType: string): string => {
    switch (eventType) {
      case 'page_view':
        return text('Page view', 'Seitenaufruf');
      case 'user_interaction':
        return text('Interaction', 'Interaktion');
      case 'argument_quality_analysis':
        return text('Quality analysis', 'Qualitätsanalyse');
      default:
        return eventType;
    }
  };

  const describeEvent = (event: StoredAnalyticsEvent): string => {
    const interaction = readString(event.event_data, 'interaction');
    if (interaction) return interaction.replace(/_/g, ' ');
    const page = readString(event.event_data, 'page');
    if (page) return pageLabel(normalizePageKey(page));
    const score = readNumber(event.event_data, 'quality_score');
    if (score !== undefined) return text(`Score ${score}`, `Wert ${score}`);
    return '–';
  };

  const stats = useMemo(() => {
    const pageViews = events.filter((event) => event.event_type === 'page_view');
    const interactions = events.filter((event) => event.event_type === 'user_interaction');
    const qualityAnalyses = events.filter((event) => event.event_type === 'argument_quality_analysis');
    const recent = events.filter((event) => Date.parse(event.timestamp) > recentWindowCutoff);
    const recentCount = (eventType: string) => recent.filter((event) => event.event_type === eventType).length;

    const scores = qualityAnalyses
      .map((event) => readNumber(event.event_data, 'quality_score'))
      .filter((score): score is number => score !== undefined);
    const averageScore = scores.length > 0 ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;

    return {
      pageViews,
      interactions,
      qualityAnalyses,
      recent,
      averageScore,
      recentPageViews: recentCount('page_view'),
      recentInteractions: recentCount('user_interaction'),
      recentQualityAnalyses: recentCount('argument_quality_analysis')
    };
  }, [events, recentWindowCutoff]);

  const pageViewData: BarDatum[] = countBy(stats.pageViews, (event) =>
    normalizePageKey(readString(event.event_data, 'page') ?? 'unknown')
  ).map(([key, value]) => ({ key, value, label: pageLabel(key) }));

  // Quality bands are ordinal: keep their natural order instead of sorting by count.
  const qualityRank = (key: string) => {
    const index = QUALITY_ORDER.indexOf(key);
    return index === -1 ? QUALITY_ORDER.length : index;
  };
  const qualityData: BarDatum[] = countBy(stats.qualityAnalyses, (event) =>
    readString(event.event_data, 'quality_category') ?? 'unknown'
  )
    .sort(([a], [b]) => qualityRank(a) - qualityRank(b))
    .map(([key, value]) => ({ key, value, label: qualityLabel(key) }));

  const numberFormat = new Intl.NumberFormat(getDateLocale(language), { maximumFractionDigits: 1 });
  const timeFormat = new Intl.DateTimeFormat(getDateLocale(language), { hour: '2-digit', minute: '2-digit' });
  const last24h = (count: number) => text(`+${count} in the last 24 h`, `+${count} in den letzten 24 Std.`);

  const recentActivity = stats.recent.slice(-RECENT_ACTIVITY_LIMIT).reverse();

  return (
    <div className="space-y-6">
      <section aria-label={text('Key figures', 'Kennzahlen')} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          title={text('Page views', 'Seitenaufrufe')}
          value={numberFormat.format(stats.pageViews.length)}
          hint={last24h(stats.recentPageViews)}
          icon={TrendingUp}
        />
        <StatTile
          title={text('Interactions', 'Interaktionen')}
          value={numberFormat.format(stats.interactions.length)}
          hint={last24h(stats.recentInteractions)}
          icon={Users}
        />
        <StatTile
          title={text('Quality analyses', 'Qualitätsanalysen')}
          value={numberFormat.format(stats.qualityAnalyses.length)}
          hint={last24h(stats.recentQualityAnalyses)}
          icon={Award}
        />
        <StatTile
          title={text('Avg. quality score', 'Ø Qualitätswert')}
          value={stats.averageScore === null ? '–' : numberFormat.format(stats.averageScore)}
          hint={text('out of 100', 'von 100')}
          icon={MessageSquare}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{text('Page views by page', 'Seitenaufrufe nach Seite')}</CardTitle>
          </CardHeader>
          <CardContent>
            <AnalyticsBarList
              data={pageViewData}
              caption={text('Page views by page', 'Seitenaufrufe nach Seite')}
              categoryLabel={text('Page', 'Seite')}
              valueLabel={text('Views', 'Aufrufe')}
              emptyMessage={text('No page views recorded yet.', 'Noch keine Seitenaufrufe erfasst.')}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{text('Argument quality distribution', 'Verteilung der Argumentqualität')}</CardTitle>
          </CardHeader>
          <CardContent>
            <AnalyticsBarList
              data={qualityData}
              caption={text('Argument quality distribution', 'Verteilung der Argumentqualität')}
              categoryLabel={text('Quality band', 'Qualitätsstufe')}
              valueLabel={text('Analyses', 'Analysen')}
              emptyMessage={text('No quality analyses recorded yet.', 'Noch keine Qualitätsanalysen erfasst.')}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{text('Recent activity', 'Letzte Aktivität')}</CardTitle>
        </CardHeader>
        <CardContent>
          {recentActivity.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {text('No activity in the last 24 hours.', 'Keine Aktivität in den letzten 24 Stunden.')}
            </p>
          ) : (
            <ol className="divide-y">
              {recentActivity.map((event) => (
                <li key={`${event.timestamp}-${event.event_type}`} className="flex items-center justify-between gap-4 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant="outline" className="shrink-0">{eventTypeLabel(event.event_type)}</Badge>
                    <span className="truncate text-sm">
                      {describeEvent(event)}
                    </span>
                  </div>
                  <time dateTime={event.timestamp} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {timeFormat.format(new Date(event.timestamp))}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
