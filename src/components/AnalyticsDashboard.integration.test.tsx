import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { readStoredAnalyticsEvents, toQualityCategory } from '@/hooks/useAnalytics';
import { I18nProvider } from '@/utils/i18n';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } })
}));

const DEBATE_ID = '3f2b9c1e-8a4d-4e5f-9b6a-1c2d3e4f5a6b';

const storeEvents = (events: unknown[]) => {
  localStorage.setItem('analytics_events', JSON.stringify(events));
};

const event = (event_type: string, event_data: Record<string, unknown>, timestamp = new Date().toISOString()) => ({
  event_type,
  user_id: 'user-1',
  event_data,
  page_url: '/',
  user_agent: 'vitest',
  timestamp
});

const renderDashboard = (language: 'en' | 'de' = 'en') => {
  localStorage.setItem('debate-wise-language', language);
  return render(
    <I18nProvider>
      <AnalyticsDashboard />
    </I18nProvider>
  );
};

describe('readStoredAnalyticsEvents', () => {
  beforeEach(() => localStorage.clear());

  it('returns an empty list for corrupt storage', () => {
    localStorage.setItem('analytics_events', '{not json');
    expect(readStoredAnalyticsEvents()).toEqual([]);
  });

  it('drops malformed entries instead of crashing the dashboard', () => {
    storeEvents([
      event('page_view', { page: 'analytics' }),
      { event_type: 'page_view' },
      null,
      event('page_view', { page: 'x' }, 'not-a-date')
    ]);
    expect(readStoredAnalyticsEvents()).toHaveLength(1);
  });
});

describe('toQualityCategory', () => {
  it.each([
    [100, 'excellent'],
    [80, 'excellent'],
    [79, 'good'],
    [60, 'good'],
    [59, 'needs_improvement']
  ])('maps %i to %s', (score, category) => {
    expect(toQualityCategory(score)).toBe(category);
  });
});

describe('AnalyticsDashboard', () => {
  beforeEach(() => localStorage.clear());

  it('shows empty states when nothing was recorded', () => {
    renderDashboard();
    expect(screen.getByText('No page views recorded yet.')).toBeInTheDocument();
    expect(screen.getByText('No quality analyses recorded yet.')).toBeInTheDocument();
    expect(screen.getByText('No activity in the last 24 hours.')).toBeInTheDocument();
  });

  it('aggregates page views per page and folds per-debate keys together', () => {
    storeEvents([
      event('page_view', { page: 'analytics' }),
      event('page_view', { page: `debate_detail_${DEBATE_ID}` }),
      event('page_view', { page: 'debate_detail_9f2b9c1e-8a4d-4e5f-9b6a-1c2d3e4f5a6b' }),
      event('page_view', { page: 'debate_detail' })
    ]);

    renderDashboard();

    const table = screen.getByRole('table', { name: 'Page views by page' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByRole('rowheader')).toHaveTextContent('Debate detail');
    expect(rows[0]).toHaveTextContent('375%');
    expect(within(rows[1]).getByRole('rowheader')).toHaveTextContent('Analytics');
  });

  it('keeps quality bands in ordinal order and averages the scores', () => {
    storeEvents([
      event('argument_quality_analysis', { quality_score: 40, quality_category: 'needs_improvement' }),
      event('argument_quality_analysis', { quality_score: 41, quality_category: 'needs_improvement' }),
      event('argument_quality_analysis', { quality_score: 90, quality_category: 'excellent' })
    ]);

    renderDashboard();

    const table = screen.getByRole('table', { name: 'Argument quality distribution' });
    const headers = within(table).getAllByRole('rowheader').map((cell) => cell.textContent);
    expect(headers).toEqual(['Excellent (≥ 80)', 'Needs improvement (< 60)']);
    expect(screen.getByText('57')).toBeInTheDocument();
  });

  it('renders German copy when the language is set to DE', () => {
    renderDashboard('de');
    expect(screen.getByText('Noch keine Seitenaufrufe erfasst.')).toBeInTheDocument();
    expect(screen.getByText('Seitenaufrufe')).toBeInTheDocument();
  });
});
