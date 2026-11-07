// src/config/supabase.ts
import 'dotenv/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../utils/errors.js';

declare global {
  // eslint-disable-next-line no-var
  var __supabaseInstance: SupabaseClient | undefined;
}

export const SUPABASE_EVIDENCE_BUCKET =
  process.env['SUPABASE_STORAGE_BUCKET'] || 'evidence-photos';

/**
 * Checks whether Supabase Storage credentials are configured in environment variables.
 */
export function isSupabaseStorageConfigured(): boolean {
  const supabaseUrl = process.env['SUPABASE_URL']?.trim();
  const supabaseKey = (
    process.env['SUPABASE_SERVICE_ROLE_KEY'] || process.env['SUPABASE_ANON_KEY']
  )?.trim();
  return Boolean(supabaseUrl && supabaseKey);
}

/**
 * Returns a lazy-initialized singleton SupabaseClient instance.
 * Uses SUPABASE_SERVICE_ROLE_KEY if available for server-side storage uploads,
 * falling back to SUPABASE_ANON_KEY.
 */
export function getSupabaseClient(): SupabaseClient {
  if (globalThis.__supabaseInstance) {
    return globalThis.__supabaseInstance;
  }

  const supabaseUrl = process.env['SUPABASE_URL']?.trim();
  const supabaseKey = (
    process.env['SUPABASE_SERVICE_ROLE_KEY'] || process.env['SUPABASE_ANON_KEY']
  )?.trim();

  if (!supabaseUrl || !supabaseKey) {
    throw new AppError(
      'Supabase Storage is not configured. Missing SUPABASE_URL or SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY in environment variables.',
      500,
      'STORAGE_CONFIGURATION_ERROR'
    );
  }

  const client = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  if (process.env['NODE_ENV'] !== 'production') {
    globalThis.__supabaseInstance = client;
  }

  return client;
}
