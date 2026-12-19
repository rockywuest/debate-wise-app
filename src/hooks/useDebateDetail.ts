import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { ArgumentStance, Debate, DebateArgument, NestedArgument } from '@/types/debate';

export const debateQueryKey = (debateId: string) => ['debate', debateId] as const;
export const debateArgumentsQueryKey = (debateId: string) => ['debate', debateId, 'arguments'] as const;

const INVALID_TEXT_REPRESENTATION = '22P02';

const toStance = (argumentTyp: string): ArgumentStance =>
  argumentTyp === 'Pro' ? 'pro' : argumentTyp === 'Contra' ? 'contra' : 'neutral';

export const fetchDebate = async (debateId: string): Promise<Debate | null> => {
  const { data, error } = await supabase
    .from('debatten')
    .select('id, titel, beschreibung, erstellt_von, erstellt_am')
    .eq('id', debateId)
    .maybeSingle();

  // A malformed id (not a uuid) can never match a debate: treat it as not found.
  if (error?.code === INVALID_TEXT_REPRESENTATION) return null;
  if (error) throw error;
  return data;
};

export const fetchDebateArguments = async (debateId: string): Promise<DebateArgument[]> => {
  const { data, error } = await supabase
    .from('argumente')
    .select('id, argument_text, argument_typ, autor_name, benutzer_id, erstellt_am, eltern_id')
    .eq('debatten_id', debateId)
    .order('erstellt_am', { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row) => ({ ...row, argument_typ: toStance(row.argument_typ) }));
};

/** Builds the reply tree. Orphans (parent deleted or missing) become roots. */
export const nestArguments = (flat: DebateArgument[]): NestedArgument[] => {
  const byId = new Map<string, NestedArgument>(flat.map((arg) => [arg.id, { ...arg, children: [] }]));
  const roots: NestedArgument[] = [];

  for (const node of byId.values()) {
    const parent = node.eltern_id ? byId.get(node.eltern_id) : undefined;
    if (parent && parent !== node) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
};

export const useDebateDetail = (debateId: string | undefined) => {
  const queryClient = useQueryClient();
  const enabled = Boolean(debateId);

  const debateQuery = useQuery({
    queryKey: debateQueryKey(debateId ?? ''),
    queryFn: () => fetchDebate(debateId!),
    enabled,
    staleTime: 10 * 60 * 1000
  });

  const argumentsQuery = useQuery({
    queryKey: debateArgumentsQueryKey(debateId ?? ''),
    queryFn: () => fetchDebateArguments(debateId!),
    enabled: enabled && Boolean(debateQuery.data),
    staleTime: 60 * 1000
  });

  useEffect(() => {
    if (!debateId) return;

    const channel = supabase
      .channel(`debate-arguments-${debateId}-${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'argumente', filter: `debatten_id=eq.${debateId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: debateArgumentsQueryKey(debateId) });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [debateId, queryClient]);

  const refreshArguments = () =>
    queryClient.invalidateQueries({ queryKey: debateArgumentsQueryKey(debateId ?? '') });

  return { debateQuery, argumentsQuery, refreshArguments };
};
