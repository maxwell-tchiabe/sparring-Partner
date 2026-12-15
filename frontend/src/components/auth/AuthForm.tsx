'use client'

import { useAuth } from '@/contexts/AuthContext'
import { GoogleLogo } from '@/components/logos/GoogleLogo'

export function AuthForm() {
  const { signIn, signUp, signInWithGoogle, resetPassword, loading } = useAuth()

  return (
    <div className="surface-card w-full max-w-[440px] rounded-3xl p-6 sm:p-8">
      <h2 className="text-2xl font-extrabold text-center text-slate-950 mb-7">Sign in</h2>
      <div className="space-y-4">
        <button type="button" disabled={loading} onClick={() => void signIn('', '')} className="w-full min-h-12 py-3.5 rounded-xl bg-gradient-to-r from-cyan-700 to-indigo-700 text-white font-bold transition hover:from-cyan-800 hover:to-indigo-800 disabled:cursor-not-allowed disabled:opacity-60">
          Continue with Keycloak
        </button>
        <button type="button" disabled={loading} onClick={() => void signInWithGoogle()} className="w-full min-h-12 py-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold flex items-center justify-center gap-3 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60">
          <GoogleLogo className="w-5 h-5" /> Continue with Google
        </button>
        <button type="button" onClick={() => void signUp('', '')} className="w-full py-3 text-indigo-800 text-sm font-bold hover:underline underline-offset-4">
          Create account
        </button>
        <button type="button" onClick={() => void resetPassword('')} className="w-full py-3 text-slate-600 text-sm hover:text-slate-900">
          Forgot password
        </button>
      </div>
    </div>
  )
}
