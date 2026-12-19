import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { HttpError } from './http.ts';

export type AiAction = 'analyze_argument' | 'summarize_thread' | 'validate_steelman';

export type AuthenticatedRequest = {
  client: SupabaseClient;
  userId: string;
};

/**
 * Resolves the calling user from the bearer token. The gateway's JWT check
 * alone also accepts the public anon key, so a real user session is required here.
 */
export const authenticate = async (req: Request): Promise<AuthenticatedRequest> => {
  const authorization = req.headers.get('Authorization') ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length).trim() : '';
  if (!token) {
    throw new HttpError(401, 'unauthorized');
  }

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !anonKey) {
    throw new HttpError(500, 'server_misconfigured', 'SUPABASE_URL or SUPABASE_ANON_KEY is missing');
  }

  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    throw new HttpError(401, 'unauthorized');
  }

  return { client, userId: data.user.id };
};

/** Counts the call against the user's hourly quota (public.consume_ai_quota). */
export const consumeAiQuota = async ({ client }: AuthenticatedRequest, action: AiAction): Promise<void> => {
  const { data, error } = await client.rpc('consume_ai_quota', { p_action: action });
  if (error) {
    throw new HttpError(500, 'quota_check_failed', error.message);
  }
  if (data !== true) {
    throw new HttpError(429, 'rate_limited');
  }
};
