import { authenticate, consumeAiQuota } from '../_shared/auth.ts';
import { readJsonBody, serveJson } from '../_shared/http.ts';
import { asData, chatCompletion, DATA_HANDLING_RULE } from '../_shared/openai.ts';
import { languageName, languageSchema, parseRequest, z } from '../_shared/validation.ts';

const argumentText = z.string().trim().min(1).max(2000);

const requestSchema = z.object({
  parentArgument: argumentText,
  childArguments: z.array(argumentText).min(1).max(20),
  language: languageSchema,
});

serveJson('summarize-thread', async (req) => {
  const auth = await authenticate(req);
  const { parentArgument, childArguments, language } = parseRequest(requestSchema, await readJsonBody(req, 65_536));
  await consumeAiQuota(auth, 'summarize_thread');

  const system = [
    'You summarise debate threads neutrally and precisely, without taking sides.',
    DATA_HANDLING_RULE,
    '<parent> holds the main argument, each <reply> one response to it.',
    'Identify the main points of agreement and disagreement and present them objectively in a short, structured summary.',
    `Write the summary in ${languageName[language]}.`,
  ].join('\n');

  const user = [asData('parent', parentArgument), ...childArguments.map((reply) => asData('reply', reply))].join('\n\n');

  const summary = await chatCompletion({ system, user, maxTokens: 500, temperature: 0.3 });
  return { summary: summary.trim() };
});
