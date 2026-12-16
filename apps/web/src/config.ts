export interface AppConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/** Reads the Supabase settings from the Vite environment. Returns `null` if they are missing or malformed. */
export function loadConfig(
  env: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>,
): AppConfig | null {
  const supabaseUrl = env.VITE_SUPABASE_URL?.trim();
  const supabasePublishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!supabaseUrl || !supabasePublishableKey) return null;

  try {
    const { protocol, hostname, origin } = new URL(supabaseUrl);
    // Plain HTTP is only acceptable for a local Supabase instance.
    if (protocol !== 'https:' && !(protocol === 'http:' && LOCAL_HOSTS.has(hostname))) return null;
    // The client appends /auth/v1, /rest/v1 etc. itself, so a copied URL with a path (e.g. ".../rest/v1/") must be reduced to the origin.
    return { supabaseUrl: origin, supabasePublishableKey };
  } catch {
    return null;
  }
}
