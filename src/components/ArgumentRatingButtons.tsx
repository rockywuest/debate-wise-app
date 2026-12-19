
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { argumentRatingsQueryKey, useReputation, type RatingType } from '@/hooks/useReputation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useLocalizedText } from '@/utils/i18n';
import { Heart, Award, CheckCircle } from 'lucide-react';

interface ArgumentRatingButtonsProps {
  argumentId: string;
  authorUserId: string;
}

interface ArgumentRating {
  rated_by_user_id: string;
  rating_type: RatingType;
}

export const ArgumentRatingButtons = ({ argumentId, authorUserId }: ArgumentRatingButtonsProps) => {
  const { rateArgument, loading } = useReputation();
  const { user } = useAuth();
  const text = useLocalizedText();

  const { data: allRatings = [], refetch } = useQuery<ArgumentRating[]>({
    queryKey: argumentRatingsQueryKey(argumentId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('argument_ratings')
        .select('rated_by_user_id, rating_type')
        .eq('argument_id', argumentId);
      if (error) throw error;
      return (data ?? []) as ArgumentRating[];
    },
    enabled: !!user,
  });

  const hasRatedInsightful = allRatings.some(
    r => r.rated_by_user_id === user?.id && r.rating_type === 'insightful',
  );
  const hasConcedePoint = allRatings.some(
    r => r.rated_by_user_id === user?.id && r.rating_type === 'concede_point',
  );
  const insightfulCount = allRatings.filter(r => r.rating_type === 'insightful').length;
  const concedePointCount = allRatings.filter(r => r.rating_type === 'concede_point').length;

  useEffect(() => {
    if (!user) return;

    const channelName = `ratings-${argumentId}-${crypto.randomUUID()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'argument_ratings',
          filter: `argument_id=eq.${argumentId}`,
        },
        () => {
          void refetch();
        },
      );

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [argumentId, user, refetch]);

  const handleRating = async (ratingType: RatingType) => {
    await rateArgument(argumentId, ratingType);
  };

  // Hide buttons on own arguments or anonymous users.
  if (!user || user.id === authorUserId) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant={hasRatedInsightful ? "default" : "outline"}
        aria-pressed={hasRatedInsightful}
        size="sm"
        onClick={() => handleRating('insightful')}
        disabled={loading || hasRatedInsightful}
        className="gap-1"
      >
        {hasRatedInsightful ? <CheckCircle className="h-3 w-3" aria-hidden="true" /> : <Heart className="h-3 w-3" aria-hidden="true" />}
        {text('Insightful', 'Einsichtig')} ({insightfulCount})
      </Button>

      <Button
        variant={hasConcedePoint ? "default" : "outline"}
        aria-pressed={hasConcedePoint}
        size="sm"
        onClick={() => handleRating('concede_point')}
        disabled={loading || hasConcedePoint}
        className="gap-1"
      >
        {hasConcedePoint ? <CheckCircle className="h-3 w-3" aria-hidden="true" /> : <Award className="h-3 w-3" aria-hidden="true" />}
        {text('Concede point', 'Punkt zugestehen')} ({concedePointCount})
      </Button>
    </div>
  );
};
