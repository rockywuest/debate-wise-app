import { supabase } from '@/integrations/supabase/client';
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

export class ArgumentAnalysisError extends Error {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'ArgumentAnalysisError';
    this.cause = cause;
  }
}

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
    throw new ArgumentAnalysisError('Analysis request failed', error);
  }

  const analysis: unknown = isRecord(data) ? data.analysis : undefined;
  if (!isArgumentAnalysis(analysis)) {
    throw new ArgumentAnalysisError('Analysis response has an unexpected shape');
  }

  return analysis;
};
