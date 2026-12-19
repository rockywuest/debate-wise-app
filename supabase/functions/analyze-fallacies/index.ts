import { authenticate, consumeAiQuota } from '../_shared/auth.ts';
import { readJsonBody, serveJson } from '../_shared/http.ts';
import { asData, chatCompletion, DATA_HANDLING_RULE, parseModelJson } from '../_shared/openai.ts';
import { languageName, languageSchema, parseRequest, z } from '../_shared/validation.ts';

const requestSchema = z.object({
  argumentText: z.string().trim().min(20).max(2000),
  debateContext: z.string().trim().max(2400).default(''),
  language: languageSchema,
});

const reason = z.string().trim().min(1).max(600);

// Keys and status values are a contract with src/lib/argumentAnalysis.ts.
const analysisSchema = z.object({
  relevanz: z.object({ score: z.coerce.number().int().min(1).max(5), begruendung: reason }),
  substantiierung: z.object({ status: z.enum(['Vorhanden', 'Fehlend']), begruendung: reason }),
  spezifitaet: z.object({ status: z.enum(['Konkret', 'Vage']), begruendung: reason }),
  fehlschluss: z.object({ status: z.string().trim().min(1).max(80), begruendung: reason }),
});

serveJson('analyze-fallacies', async (req) => {
  const auth = await authenticate(req);
  const { argumentText, debateContext, language } = parseRequest(requestSchema, await readJsonBody(req));
  await consumeAiQuota(auth, 'analyze_argument');

  const system = [
    'You are a precise reviewer of argument quality in a structured civic debate.',
    DATA_HANDLING_RULE,
    'Assess the argument in <argument> in the context of the debate in <debate>:',
    '1. relevanz: relevance to the debate, integer score 1-5.',
    '2. substantiierung: "Vorhanden" if it offers evidence, data or concrete examples, otherwise "Fehlend".',
    '3. spezifitaet: "Konkret" if it is specific, "Vage" if it is vague or general.',
    '4. fehlschluss: the name of the logical fallacy it commits, or exactly "Keiner" if there is none.',
    `Write every "begruendung" as one or two sentences in ${languageName[language]}.`,
    'Respond with a single JSON object and nothing else:',
    '{"relevanz":{"score":1,"begruendung":""},"substantiierung":{"status":"Vorhanden","begruendung":""},' +
      '"spezifitaet":{"status":"Konkret","begruendung":""},"fehlschluss":{"status":"Keiner","begruendung":""}}',
  ].join('\n');

  const content = await chatCompletion({
    system,
    user: `${asData('debate', debateContext || '(no context provided)')}\n\n${asData('argument', argumentText)}`,
    maxTokens: 600,
    temperature: 0.2,
    json: true,
  });

  return { analysis: parseModelJson(analysisSchema, content) };
});
