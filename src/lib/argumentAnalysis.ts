import { supabase } from '@/integrations/supabase/client';
import { FunctionsHttpError } from '@supabase/supabase-js';
import type { ArgumentAnalysis } from '@/types/analysis';
import type { SupportedLanguage } from '@/utils/i18n';

export const MIN_ANALYZABLE_LENGTH = 20;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStatusDimension = (value: unknown): value is { status: string; begruendung: string } =>
  isRecord(value) && typeof value.status === 'string' && typeof value.begruendung === 'string';

/**
 * The analysis comes from an LLM via an edge function: never trust its shape.
 * A malformed payload used to crash rendering (`analysis.relevanz.score`).
 */
export const isArgumentAnalysis = (value: unknown): value is ArgumentAnalysis => {
  if (!isRecord(value) || !isRecord(value.relevanz)) {
    return false;
  }

  const { score, begruendung } = value.relevanz;
  return (
    typeof score === 'number' &&
    Number.isFinite(score) &&
    score >= 0 &&
    score <= 5 &&
    typeof begruendung === 'string' &&
    isStatusDimension(value.substantiierung) &&
    isStatusDimension(value.spezifitaet) &&
    isStatusDimension(value.fehlschluss)
  );
};

export const isEvidencePresent = (status: string) => status === 'Vorhanden' || status === 'Present';
export const isConcrete = (status: string) => status === 'Konkret' || status === 'Concrete';
export const isFallacyFree = (status: string) => status === 'Keiner' || status === 'None';

/** Weighted score 0–100: relevance 40, evidence 25, specificity 20, logic 15. */
export const calculateQualityScore = (analysis: ArgumentAnalysis): number => {
  const score =
    (analysis.relevanz.score / 5) * 40 +
    (isEvidencePresent(analysis.substantiierung.status) ? 25 : 0) +
    (isConcrete(analysis.spezifitaet.status) ? 20 : 0) +
    (isFallacyFree(analysis.fehlschluss.status) ? 15 : 0);

  return Math.round(score);
};

export type AnalysisFailure = 'rate_limited' | 'unauthorized' | 'unavailable';

export class ArgumentAnalysisError extends Error {
  readonly cause?: unknown;
  readonly failure: AnalysisFailure;

  constructor(message: string, failure: AnalysisFailure = 'unavailable', cause?: unknown) {
    super(message);
    this.name = 'ArgumentAnalysisError';
    this.failure = failure;
    this.cause = cause;
  }
}

export const toAnalysisFailure = (error: unknown): AnalysisFailure =>
  error instanceof ArgumentAnalysisError ? error.failure : 'unavailable';

/** Edge functions answer errors with { error: code }; supabase-js exposes the Response as `context`. */
const readFunctionFailure = async (error: unknown): Promise<AnalysisFailure> => {
  if (!(error instanceof FunctionsHttpError) || !(error.context instanceof Response)) {
    return 'unavailable';
  }
  if (error.context.status === 429) return 'rate_limited';
  if (error.context.status === 401) return 'unauthorized';
  return 'unavailable';
};

export const describeAnalysisFailure = (failure: AnalysisFailure, text: (en: string, de: string) => string): string => {
  switch (failure) {
    case 'rate_limited':
      return text(
        'You reached the hourly limit for AI analyses. Please try again later.',
        'Sie haben das stündliche Limit für KI-Analysen erreicht. Bitte versuchen Sie es später erneut.'
      );
    case 'unauthorized':
      return text('Please sign in to use the AI analysis.', 'Bitte melden Sie sich an, um die KI-Analyse zu nutzen.');
    default:
      return text('The AI analysis is unavailable right now.', 'Die KI-Analyse ist gerade nicht verfügbar.');
  }
};

export type AnalysisRequest = {
  argumentText: string;
  debateTitle: string;
  debateDescription?: string | null;
  language: SupportedLanguage;
};

export const requestArgumentAnalysis = async ({
  argumentText,
  debateTitle,
  debateDescription,
  language
}: AnalysisRequest): Promise<ArgumentAnalysis> => {
  const { data, error } = await supabase.functions.invoke('analyze-fallacies', {
    body: {
      argumentText,
      debateContext: [debateTitle, debateDescription].filter(Boolean).join(': '),
      language
    }
  });

  if (error) {
    throw new ArgumentAnalysisError('Analysis request failed', await readFunctionFailure(error), error);
  }

  const analysis: unknown = isRecord(data) ? data.analysis : undefined;
  if (!isArgumentAnalysis(analysis)) {
    throw new ArgumentAnalysisError('Analysis response has an unexpected shape', 'unavailable');
  }

  return analysis;
};
