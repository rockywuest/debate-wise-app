import { z } from 'npm:zod@3.25.76';
import { HttpError } from './http.ts';

export { z };

export const languageSchema = z.enum(['de', 'en']).default('de');
export type Language = z.infer<typeof languageSchema>;

export const languageName: Record<Language, string> = {
  de: 'German',
  en: 'English',
};

export const parseRequest = <T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> => {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new HttpError(
      400,
      'invalid_request',
      result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  return result.data;
};
