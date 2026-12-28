import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

/**
 * True only when both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are
 * configured (via `.env.local` or Vercel Environment Variables).
 * When false, the public portfolio seamlessly falls back to `src/data/portfolioData.ts`
 * and `src/data/dialogues.ts`.
 */
export const isSupabaseConfigured =
  supabaseUrl.length > 0 &&
  supabaseAnonKey.length > 0 &&
  !supabaseUrl.includes('your-project-id')

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null

export const PORTFOLIO_STORAGE_BUCKET = 'portfolio-art'
