import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppConfig } from '../config';

export function createSupabaseClient(config: AppConfig): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabasePublishableKey);
}
