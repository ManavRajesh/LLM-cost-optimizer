import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const PLACEHOLDER_URL = "https://your-project-ref.supabase.co";
const PLACEHOLDER_KEY = "your_supabase_service_role_key_here";

export interface SupabaseServerConfig {
  url: string;
  serviceRoleKey: string;
}

/**
 * Reads server-only Supabase configuration from environment variables.
 * Returns null if missing or still set to .env.example placeholders.
 */
export function getSupabaseServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): SupabaseServerConfig | null {
  const url = env.SUPABASE_URL?.trim();
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (
    !url ||
    !serviceRoleKey ||
    url === PLACEHOLDER_URL ||
    serviceRoleKey === PLACEHOLDER_KEY
  ) {
    return null;
  }

  return { url, serviceRoleKey };
}

/**
 * Creates a server-side Supabase client authenticated with the service-role key.
 * Never import or call this from client components.
 */
export function createSupabaseServerClient(
  env: NodeJS.ProcessEnv = process.env,
): SupabaseClient {
  const config = getSupabaseServerConfig(env);
  if (config === null) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createClient(config.url, config.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
