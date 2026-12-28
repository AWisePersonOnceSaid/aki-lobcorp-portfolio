import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, KeyRound, Lock, ShieldAlert } from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient'
import { LobCorpEmblem } from '../LobCorpEmblem'

export function AdminLoginGate() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setErrorMsg(null)
    setSubmitting(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) {
        setErrorMsg(error.message)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      id="admin-login-gate"
      className="relative flex min-h-screen w-full flex-col justify-between bg-[#0A0A0A] text-[#F4F39E]"
    >
      <div className="pointer-events-none fixed inset-0 crt-scanlines opacity-75" />
      <div className="pointer-events-none fixed inset-0 facility-vignette" />

      {/* Top Hazard Strip */}
      <header className="relative z-10 w-full border-b border-[#38382C] bg-[#0D0D0B]">
        <div className="h-2.5 w-full hazard-red opacity-90" />
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <LobCorpEmblem size={34} />
            <div className="leading-tight">
              <div className="font-mono text-[10px] tracking-[0.2em] text-[#E63946] uppercase">
                RESTRICTED SECTOR // CLEARANCE LV.5
              </div>
              <div className="font-display text-lg font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
                AKI SATO // CONTROL TERMINAL
              </div>
            </div>
          </div>

          <Link
            id="admin-back-to-site-link"
            to="/"
            className="clip-chamfer-sm inline-flex items-center gap-1.5 border border-[#444434] bg-[#141411] px-3 py-1.5 font-mono text-xs font-semibold tracking-[0.1em] text-[#F4F39E] uppercase transition-colors hover:border-[#F4F39E] hover:bg-[#F4F39E] hover:text-[#0A0A0A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>View Live Site</span>
          </Link>
        </div>
      </header>

      {/* Center Login Console */}
      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10">
        <div className="border-2 border-[#3E3E30] bg-[#0F0F0C] shadow-[0_0_50px_rgba(230,57,70,0.14)]">
          <div className="flex items-center justify-between border-b border-[#2E2E24] bg-[#161210] px-5 py-3">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-[0.18em] text-[#E63946] uppercase">
              <Lock className="h-4 w-4" />
              <span>MANAGER AUTHENTICATION</span>
            </div>
            <span className="font-mono text-[10px] tracking-[0.14em] text-[#87865B] uppercase">
              ADMIN ONLY
            </span>
          </div>

          <div className="p-6">
            {!isSupabaseConfigured ? (
              <div
                id="admin-supabase-unconfigured"
                className="space-y-4 border border-[#F4A236]/60 bg-[#1B140A] p-4 font-mono text-xs"
              >
                <div className="flex items-start gap-2.5 text-[#F4A236]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-bold tracking-[0.12em] uppercase">
                      SUPABASE CREDENTIALS NOT CONFIGURED YET
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#E2CF9A]">
                      The public portfolio works automatically with local fallback data, and this
                      Control Terminal activates as soon as you connect your Supabase project:
                    </p>
                  </div>
                </div>

                <ol className="list-decimal space-y-1.5 pl-5 text-[11px] leading-relaxed text-[#C8C794]">
                  <li>
                    Open your Supabase project → <strong>SQL Editor</strong> and run{' '}
                    <code className="text-[#F4F39E]">supabase_schema.sql</code>.
                  </li>
                  <li>
                    In Supabase → <strong>Authentication → Users</strong>, click{' '}
                    <strong>Add User</strong> to create your single admin email + password.
                  </li>
                  <li>
                    Add <code className="text-[#F4F39E]">VITE_SUPABASE_URL</code> and{' '}
                    <code className="text-[#F4F39E]">VITE_SUPABASE_ANON_KEY</code> to{' '}
                    <code className="text-[#F4F39E]">.env.local</code> (or Vercel Environment
                    Variables) and redeploy.
                  </li>
                </ol>
              </div>
            ) : (
              <form id="admin-login-form" onSubmit={handleSubmit} className="space-y-4">
                <p className="font-mono text-xs leading-relaxed text-[#A9A86D]">
                  Sign in with your authorized Supabase admin email and password to update live
                  commission status, pricing, artwork, and character dialogues.
                </p>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 border border-[#E63946] bg-[#240B0D] px-3.5 py-2.5 font-mono text-xs text-[#FF8A93]"
                  >
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-email-input"
                    className="mb-1.5 block font-mono text-[11px] font-bold tracking-[0.14em] text-[#C8C794] uppercase"
                  >
                    Manager Email
                  </label>
                  <input
                    id="admin-email-input"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="aki@facility.corp"
                    className="w-full border border-[#3E3E30] bg-[#080807] px-3.5 py-2.5 font-mono text-sm text-[#F4F39E] placeholder:text-[#5F5E43] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password-input"
                    className="mb-1.5 block font-mono text-[11px] font-bold tracking-[0.14em] text-[#C8C794] uppercase"
                  >
                    Clearance Password
                  </label>
                  <input
                    id="admin-password-input"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••••••"
                    className="w-full border border-[#3E3E30] bg-[#080807] px-3.5 py-2.5 font-mono text-sm text-[#F4F39E] placeholder:text-[#5F5E43] focus:border-[#F4F39E] focus:outline-none"
                  />
                </div>

                <button
                  id="admin-login-submit"
                  type="submit"
                  disabled={submitting}
                  className="clip-chamfer-sm flex w-full cursor-pointer items-center justify-center gap-2 bg-[#F4F39E] px-4 py-3 font-display text-base font-bold tracking-[0.16em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#1EF232] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>{submitting ? 'VERIFYING CLEARANCE...' : 'AUTHORIZE & ENTER TERMINAL'}</span>
                </button>

                <div className="border-t border-[#26261E] pt-3 text-center font-mono text-[10px] tracking-[0.12em] text-[#7D7C55] uppercase">
                  PUBLIC REGISTRATION DISABLED // FACILITY SECURITY PROTOCOL
                </div>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full border-t border-[#2E2E24]">
        <div className="h-2 w-full hazard-yellow opacity-75" />
      </footer>
    </div>
  )
}
