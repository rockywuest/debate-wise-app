import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { debateArgumentsQueryKey } from '@/hooks/useDebateDetail';
import { InputValidator } from '@/utils/inputValidation';
import { useLocalizedText } from '@/utils/i18n';

export type ArgumentTyp = 'These' | 'Pro' | 'Contra';

// Raised by the argumente BEFORE INSERT trigger (see supabase/migrations).
const SERVER_RULE_VIOLATIONS = ['argument_rate_limited', 'argument_debate_limit', 'argument_length', 'argument_parent_mismatch'] as const;
type ServerRuleViolation = (typeof SERVER_RULE_VIOLATIONS)[number];

const readServerRuleViolation = (error: unknown): ServerRuleViolation | null => {
  const message = typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : '';
  return SERVER_RULE_VIOLATIONS.find((code) => message.includes(code)) ?? null;
};

/**
 * Creates an argument or reply. Client-side checks only give fast feedback;
 * length, rate limits, parent/debate consistency and the author name are
 * enforced by the database.
 */
export const useCreateArgument = (debateId: string) => {
  const [creating, setCreating] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const text = useLocalizedText();

  const describeViolation = (code: ServerRuleViolation | null): string => {
    switch (code) {
      case 'argument_rate_limited':
        return text('You are posting very quickly. Please wait a few minutes.', 'Sie posten sehr schnell. Bitte warten Sie einige Minuten.');
      case 'argument_debate_limit':
        return text('You reached the maximum number of arguments for this debate.', 'Sie haben die maximale Anzahl an Argumenten für diese Debatte erreicht.');
      case 'argument_length':
        return text('Arguments must be between 10 and 2000 characters.', 'Argumente müssen zwischen 10 und 2000 Zeichen lang sein.');
      case 'argument_parent_mismatch':
        return text('The argument you replied to no longer belongs to this debate.', 'Das beantwortete Argument gehört nicht mehr zu dieser Debatte.');
      default:
        return text('An unexpected error occurred.', 'Ein unerwarteter Fehler ist aufgetreten.');
    }
  };

  const createArgument = async (argumentText: string, argumentTyp: ArgumentTyp, parentId?: string): Promise<boolean> => {
    if (!user) {
      toast({
        title: text('Sign-in required', 'Anmeldung erforderlich'),
        description: text('You must be signed in to create an argument.', 'Sie müssen angemeldet sein, um ein Argument zu erstellen.'),
        variant: 'destructive'
      });
      return false;
    }

    const validation = InputValidator.validateAndSanitizeArgument(argumentText);
    if (!validation.isValid || !validation.sanitizedValue) {
      toast({
        title: text('Invalid argument', 'Ungültiges Argument'),
        description: validation.errors.join(', '),
        variant: 'destructive'
      });
      return false;
    }

    setCreating(true);
    try {
      const { error } = await supabase.from('argumente').insert({
        debatten_id: debateId,
        eltern_id: parentId ?? null,
        argument_text: validation.sanitizedValue,
        argument_typ: argumentTyp,
        benutzer_id: user.id
      });

      if (error) throw error;

      void queryClient.invalidateQueries({ queryKey: debateArgumentsQueryKey(debateId) });
      return true;
    } catch (error: unknown) {
      if (import.meta.env.DEV) {
        console.error('Error creating argument:', error);
      }
      toast({
        title: text('Failed to create argument', 'Fehler beim Erstellen des Arguments'),
        description: describeViolation(readServerRuleViolation(error)),
        variant: 'destructive'
      });
      return false;
    } finally {
      setCreating(false);
    }
  };

  return { createArgument, creating };
};
