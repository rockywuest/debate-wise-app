import { FunctionsHttpError } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ArgumentAnalysisError,
  calculateQualityScore,
  isArgumentAnalysis,
  requestArgumentAnalysis,
  toAnalysisFailure
} from './argumentAnalysis';

const invoke = vi.hoisted(() => vi.fn());

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke } }
}));

const validAnalysis = {
  relevanz: { score: 4, begruendung: 'Relevant.' },
  substantiierung: { status: 'Vorhanden', begruendung: 'Cites a study.' },
  spezifitaet: { status: 'Vage', begruendung: 'General wording.' },
  fehlschluss: { status: 'Keiner', begruendung: 'None found.' }
};

const request = {
  argumentText: 'Nuclear power provides reliable baseload energy.',
  debateTitle: 'Energy',
  debateDescription: 'Which sources should we prioritise?',
  language: 'en' as const
};

const httpError = (status: number) => new FunctionsHttpError(new Response(JSON.stringify({ error: 'x' }), { status }));

describe('argument analysis', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it('weights relevance, evidence, specificity and logic', () => {
    expect(calculateQualityScore(validAnalysis)).toBe(Math.round((4 / 5) * 40 + 25 + 0 + 15));
  });

  it('rejects analyses with a missing dimension or out-of-range score', () => {
    expect(isArgumentAnalysis(validAnalysis)).toBe(true);
    expect(isArgumentAnalysis({ ...validAnalysis, fehlschluss: undefined })).toBe(false);
    expect(isArgumentAnalysis({ ...validAnalysis, relevanz: { score: 9, begruendung: '' } })).toBe(false);
  });

  it('sends the debate context and language to the edge function', async () => {
    invoke.mockResolvedValue({ data: { analysis: validAnalysis }, error: null });

    await expect(requestArgumentAnalysis(request)).resolves.toEqual(validAnalysis);
    expect(invoke).toHaveBeenCalledWith('analyze-fallacies', {
      body: {
        argumentText: request.argumentText,
        debateContext: 'Energy: Which sources should we prioritise?',
        language: 'en'
      }
    });
  });

  it.each([
    [429, 'rate_limited'],
    [401, 'unauthorized'],
    [502, 'unavailable']
  ])('maps HTTP %i to the %s failure', async (status, failure) => {
    invoke.mockResolvedValue({ data: null, error: httpError(status) });

    const error = await requestArgumentAnalysis(request).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ArgumentAnalysisError);
    expect(toAnalysisFailure(error)).toBe(failure);
  });

  it('treats a malformed response as unavailable', async () => {
    invoke.mockResolvedValue({ data: { analysis: { relevanz: 'high' } }, error: null });

    const error = await requestArgumentAnalysis(request).catch((caught: unknown) => caught);
    expect(toAnalysisFailure(error)).toBe('unavailable');
  });
});
