'use client'

import { useAuth } from '@/contexts/AuthContext'
import { GoogleLogo } from '@/components/logos/GoogleLogo'

export function AuthForm() {
  const { signIn, signUp, signInWithGoogle, resetPassword, loading } = useAuth()

  return (
    <div className="w-full max-w-[440px] bg-slate-900/40 border border-white/10 rounded-2xl p-8">
      <h2 className="text-3xl font-black text-center text-white mb-8">Sign In</h2>
      <div className="space-y-4">
        <button type="button" disabled={loading} onClick={() => void signIn('', '')} className="w-full py-3.5 rounded-xl bg-cyan-500 text-white font-bold">
          Continue with Keycloak
        </button>
        <button type="button" disabled={loading} onClick={() => void signInWithGoogle()} className="w-full py-3.5 rounded-xl bg-white text-slate-900 font-bold flex items-center justify-center gap-3">
          <GoogleLogo className="w-5 h-5" /> Continue with Google
        </button>
        <button type="button" onClick={() => void signUp('', '')} className="w-full py-3 text-cyan-400 text-sm font-bold">
          Create account
        </button>
        <button type="button" onClick={() => void resetPassword('')} className="w-full py-3 text-slate-400 text-sm">
          Forgot password
        </button>
      </div>
    </div>
  )
}
