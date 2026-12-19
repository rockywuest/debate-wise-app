import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useLocalizedText } from '@/utils/i18n';

export type RatingType = 'insightful' | 'concede_point';

export type LeaderboardEntry = {
  id: string;
  username: string;
  reputation_score: number;
};

type RateArgumentErrorCode =
  | 'not_authenticated'
  | 'invalid_rating_type'
  | 'argument_not_found'
  | 'self_rating'
  | 'already_rated'
  | 'rate_limited';

type RateArgumentResult =
  | { success: true; points_awarded: number }
  | { success: false; code: RateArgumentErrorCode };

export const leaderboardQueryKey = ['leaderboard'] as const;
export const argumentRatingsQueryKey = (argumentId: string) => ['argument-ratings', argumentId] as const;

export const fetchLeaderboard = async (): Promise<LeaderboardEntry[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, reputation_score')
    .order('reputation_score', { ascending: false })
    .limit(10);

  if (error) throw error;
  return data ?? [];
};

const isRateArgumentResult = (value: unknown): value is RateArgumentResult =>
  typeof value === 'object' &&
  value !== null &&
  'success' in value &&
  (value.success === true ? 'points_awarded' in value : 'code' in value);

export const useReputation = () => {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const text = useLocalizedText();

  const describeRatingError = (code: RateArgumentErrorCode | 'unknown'): { title: string; description: string } => {
    switch (code) {
      case 'not_authenticated':
        return {
          title: text('Sign-in required', 'Anmeldung erforderlich'),
          description: text('You must be signed in to rate.', 'Sie müssen angemeldet sein, um zu bewerten.')
        };
      case 'already_rated':
        return {
          title: text('Already rated', 'Bereits bewertet'),
          description: text('You already submitted this rating for the argument.', 'Sie haben dieses Argument bereits so bewertet.')
        };
      case 'self_rating':
        return {
          title: text('Self-rating not allowed', 'Selbstbewertung nicht erlaubt'),
          description: text('You cannot rate your own arguments.', 'Sie können Ihre eigenen Argumente nicht bewerten.')
        };
      case 'rate_limited':
        return {
          title: text('Slow down', 'Etwas langsamer'),
          description: text('Too many ratings in a short time. Please try again in a few minutes.', 'Zu viele Bewertungen in kurzer Zeit. Bitte versuchen Sie es in einigen Minuten erneut.')
        };
      case 'argument_not_found':
        return {
          title: text('Argument not found', 'Argument nicht gefunden'),
          description: text('The argument may have been removed.', 'Das Argument wurde möglicherweise entfernt.')
        };
      default:
        return {
          title: text('Failed to submit rating', 'Fehler beim Bewerten'),
          description: text('An unexpected error occurred.', 'Ein unerwarteter Fehler ist aufgetreten.')
        };
    }
  };

  /**
   * Rating and the reputation award happen atomically in one RPC that derives
   * the rater from auth.uid() (migration *_security_hardening.sql); the client
   * never grants points.
   */
  const rateArgument = async (argumentId: string, ratingType: RatingType): Promise<boolean> => {
    if (!user) {
      toast({ ...describeRatingError('not_authenticated'), variant: 'destructive' });
      return false;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('rate_argument', {
        p_argument_id: argumentId,
        p_rating_type: ratingType
      });

      if (error) throw error;
      if (!isRateArgumentResult(data)) throw new Error('Unexpected rate_argument response');

      if (!('points_awarded' in data)) {
        toast({ ...describeRatingError('code' in data ? data.code : 'unknown'), variant: 'destructive' });
        return false;
      }

      toast({
        title: text('Rating saved', 'Bewertung gespeichert'),
        description: text(
          `The author received +${data.points_awarded} reputation points.`,
          `Der Autor erhält +${data.points_awarded} Reputationspunkte.`
        )
      });
      void queryClient.invalidateQueries({ queryKey: argumentRatingsQueryKey(argumentId) });
      void queryClient.invalidateQueries({ queryKey: leaderboardQueryKey });
      return true;
    } catch (error: unknown) {
      if (import.meta.env.DEV) {
        console.error('Error rating argument:', error);
      }
      toast({ ...describeRatingError('unknown'), variant: 'destructive' });
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    rateArgument,
    loading
  };
};
