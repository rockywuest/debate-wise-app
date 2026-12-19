import { authenticate, consumeAiQuota } from '../_shared/auth.ts';
import { readJsonBody, serveJson } from '../_shared/http.ts';
import { asData, chatCompletion, DATA_HANDLING_RULE, parseModelJson } from '../_shared/openai.ts';
import { languageName, languageSchema, parseRequest, z } from '../_shared/validation.ts';

const requestSchema = z.object({
  originalArgument: z.string().trim().min(10).max(2000),
  userReformulation: z.string().trim().min(10).max(2000),
  language: languageSchema,
});

const verdictSchema = z.object({
  isFair: z.boolean(),
  explanation: z.string().trim().min(1).max(800),
});

serveJson('validate-steelman', async (req) => {
  const auth = await authenticate(req);
  const { originalArgument, userReformulation, language } = parseRequest(requestSchema, await readJsonBody(req));
  await consumeAiQuota(auth, 'validate_steelman');

  const system = [
    'You judge steel-manning: whether a reformulation states an argument fairly and in its strongest form.',
    DATA_HANDLING_RULE,
    'Compare the argument in <original> with the reformulation in <reformulation>.',
    'It is fair only if it keeps the original claim and its reasons without weakening, distorting or adding to them.',
    `Respond with a single JSON object {"isFair": boolean, "explanation": string}; write the explanation as two sentences at most in ${languageName[language]}.`,
  ].join('\n');

  const content = await chatCompletion({
    system,
    user: `${asData('original', originalArgument)}\n\n${asData('reformulation', userReformulation)}`,
    maxTokens: 250,
    temperature: 0.2,
    json: true,
  });

  return parseModelJson(verdictSchema, content);
});
