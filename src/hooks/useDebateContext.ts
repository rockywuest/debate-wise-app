import { createContext, useContext } from 'react';

export type DebateContextValue = {
  debateId: string;
  title: string;
  description: string | null;
};

/**
 * Exposes the current debate's topic to deeply nested argument components, so
 * AI relevance checks score arguments against the real debate topic.
 */
export const DebateContext = createContext<DebateContextValue | null>(null);

export const useDebateContext = (): DebateContextValue | null => useContext(DebateContext);
