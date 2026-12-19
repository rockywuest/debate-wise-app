import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { InputValidator } from '@/utils/inputValidation';
import { useTranslation } from '@/utils/i18n';

export const MAX_DEBATE_DESCRIPTION_LENGTH = 2000;

// Raised by the debatten BEFORE INSERT/UPDATE trigger (see supabase/migrations).
const DEBATE_RULE_VIOLATIONS = ['debate_rate_limited', 'debate_title_length', 'debate_description_length'] as const;
type DebateRuleViolation = (typeof DEBATE_RULE_VIOLATIONS)[number];

const readDebateRuleViolation = (error: unknown): DebateRuleViolation | null => {
  const message = typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : '';
  return DEBATE_RULE_VIOLATIONS.find((code) => message.includes(code)) ?? null;
};

export interface Debate {
  id: string;
  titel: string;
  beschreibung?: string | null;
  erstellt_von: string;
  erstellt_am: string;
  aktualisiert_am: string;
}

export const debatesQueryKey = ['debates'] as const;

const fetchDebates = async (): Promise<Debate[]> => {
  const { data, error } = await supabase
    .from('debatten')
    .select('*')
    .order('erstellt_am', { ascending: false });

  if (error) throw error;
  return data ?? [];
};

/** Shared debate list: every consumer reads one cache entry, so a new debate shows up everywhere. */
export const useDebates = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { language } = useTranslation();
  const queryClient = useQueryClient();
  const text = (en: string, de: string) => (language === 'de' ? de : en);

  const debatesQuery = useQuery({
    queryKey: debatesQueryKey,
    queryFn: fetchDebates,
    staleTime: 30 * 1000
  });

  const describeViolation = (code: DebateRuleViolation | null): string => {
    switch (code) {
      case 'debate_rate_limited':
        return text('You can start up to 5 debates per hour. Please try again later.', 'Sie können bis zu 5 Debatten pro Stunde starten. Bitte versuchen Sie es später erneut.');
      case 'debate_title_length':
        return text('Titles must be between 3 and 200 characters.', 'Titel müssen zwischen 3 und 200 Zeichen lang sein.');
      case 'debate_description_length':
        return text(
          `The description may contain at most ${MAX_DEBATE_DESCRIPTION_LENGTH} characters.`,
          `Die Beschreibung darf höchstens ${MAX_DEBATE_DESCRIPTION_LENGTH} Zeichen enthalten.`
        );
      default:
        return text('Please try again.', 'Bitte versuchen Sie es erneut.');
    }
  };

  const createDebate = async (titel: string, beschreibung?: string): Promise<Debate | null> => {
    if (!user) {
      toast({
        title: text('Sign-in required', 'Anmeldung erforderlich'),
        description: text('You must be signed in to create a debate.', 'Sie müssen angemeldet sein, um eine Debatte zu erstellen.'),
        variant: 'destructive'
      });
      return null;
    }

    const titleValidation = InputValidator.validateTitle(titel);
    const descriptionTooLong = (beschreibung?.length ?? 0) > MAX_DEBATE_DESCRIPTION_LENGTH;
    if (!titleValidation.isValid || descriptionTooLong) {
      toast({
        title: text('Invalid debate', 'Ungültige Debatte'),
        description: descriptionTooLong
          ? text(
              `The description may contain at most ${MAX_DEBATE_DESCRIPTION_LENGTH} characters.`,
              `Die Beschreibung darf höchstens ${MAX_DEBATE_DESCRIPTION_LENGTH} Zeichen enthalten.`
            )
          : titleValidation.errors.join(', '),
        variant: 'destructive'
      });
      return null;
    }

    try {
      const { data, error } = await supabase
        .from('debatten')
        .insert({ titel, beschreibung, erstellt_von: user.id })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: text('Debate created', 'Debatte erstellt'),
        description: text('The new debate was created successfully.', 'Die neue Debatte wurde erfolgreich erstellt.')
      });

      await queryClient.invalidateQueries({ queryKey: debatesQueryKey });
      return data;
    } catch (error: unknown) {
      if (import.meta.env.DEV) {
        console.error('Error creating debate:', error);
      }
      toast({
        title: text('Failed to create debate', 'Fehler beim Erstellen der Debatte'),
        description: describeViolation(readDebateRuleViolation(error)),
        variant: 'destructive'
      });
      return null;
    }
  };

  return {
    debates: debatesQuery.data ?? [],
    loading: debatesQuery.isPending,
    error: debatesQuery.isError,
    fetchDebates: debatesQuery.refetch,
    createDebate
  };
};
