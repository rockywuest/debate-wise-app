import { useCallback } from 'react';
import { useAuth } from './useAuth';

const STORAGE_KEY = 'analytics_events';
const MAX_STORED_EVENTS = 100;

export type AnalyticsEventType = 'page_view' | 'user_interaction' | 'argument_quality_analysis';

export type QualityCategory = 'excellent' | 'good' | 'needs_improvement';

export interface StoredAnalyticsEvent {
  event_type: string;
  user_id: string;
  event_data: Record<string, unknown>;
  page_url: string;
  user_agent: string;
  timestamp: string;
}

interface AnalyticsEventInput {
  event_type: AnalyticsEventType;
  event_data?: Record<string, unknown>;
  page_url?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStoredEvent = (value: unknown): value is StoredAnalyticsEvent =>
  isRecord(value) &&
  typeof value.event_type === 'string' &&
  typeof value.timestamp === 'string' &&
  !Number.isNaN(Date.parse(value.timestamp)) &&
  isRecord(value.event_data);

export const readStoredAnalyticsEvents = (): StoredAnalyticsEvent[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isStoredEvent) : [];
  } catch {
    return [];
  }
};

export const toQualityCategory = (qualityScore: number): QualityCategory =>
  qualityScore >= 80 ? 'excellent' : qualityScore >= 60 ? 'good' : 'needs_improvement';

export const useAnalytics = () => {
  const { user } = useAuth();

  const trackEvent = useCallback((event: AnalyticsEventInput) => {
    // Events are stored locally only, and only for signed-in users.
    if (!user) return;

    const storedEvent: StoredAnalyticsEvent = {
      event_type: event.event_type,
      user_id: user.id,
      event_data: event.event_data ?? {},
      page_url: event.page_url ?? window.location.pathname,
      user_agent: navigator.userAgent,
      timestamp: new Date().toISOString()
    };

    try {
      const events = [...readStoredAnalyticsEvents(), storedEvent].slice(-MAX_STORED_EVENTS);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch (error) {
      // Quota exceeded or storage disabled (private mode): analytics must never break the UI.
      if (import.meta.env.DEV) {
        console.warn('Analytics event could not be stored:', error);
      }
    }
  }, [user]);

  const trackPageView = useCallback((page: string) => {
    trackEvent({
      event_type: 'page_view',
      event_data: { page },
      page_url: window.location.pathname
    });
  }, [trackEvent]);

  const trackInteraction = useCallback((interaction: string, data?: Record<string, unknown>) => {
    trackEvent({
      event_type: 'user_interaction',
      event_data: { interaction, ...data }
    });
  }, [trackEvent]);

  const trackArgumentQuality = useCallback((argumentId: string, qualityScore: number) => {
    trackEvent({
      event_type: 'argument_quality_analysis',
      event_data: {
        argument_id: argumentId,
        quality_score: qualityScore,
        quality_category: toQualityCategory(qualityScore)
      }
    });
  }, [trackEvent]);

  return {
    trackEvent,
    trackPageView,
    trackInteraction,
    trackArgumentQuality,
    getAnalyticsData: readStoredAnalyticsEvents
  };
};
