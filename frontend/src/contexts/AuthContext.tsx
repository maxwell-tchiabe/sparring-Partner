'use client'

import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { signIn, signOut, useSession } from 'next-auth/react'
import { createContext, useContext, useEffect } from 'react'

const IDLE_TIMEOUT_MS = 10 * 60 * 1000

type AuthUser = { id: string; email?: string | null; name?: string | null }

type AuthContextType = {
  user: AuthUser | null
  session: unknown | null
  userRole: string
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  signInWithGoogle: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  loading: boolean
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data, status } = useSession()
  const loading = status === 'loading'
  const hasRefreshError = data?.error === 'RefreshTokenError'
  const isAuthenticated = status === 'authenticated' && !hasRefreshError
  const user = isAuthenticated && data?.user ? { id: data.user.id, email: data.user.email, name: data.user.name } : null

  useEffect(() => {
    if (!hasRefreshError) return
    void signOut({ callbackUrl: '/login' })
  }, [hasRefreshError])

  useEffect(() => {
    if (!isAuthenticated) return

    let idleTimer: number
    let lastPointerMove = 0
    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => {
        void signOut({ callbackUrl: '/login' })
      }, IDLE_TIMEOUT_MS)
    }
    const handlePointerMove = () => {
      const now = Date.now()
      if (now - lastPointerMove < 1000) return
      lastPointerMove = now
      resetIdleTimer()
    }
    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'touchstart',
      'wheel',
      'scroll',
    ]

    resetIdleTimer()
    activityEvents.forEach((event) => window.addEventListener(event, resetIdleTimer, { passive: true }))
    window.addEventListener('pointermove', handlePointerMove, { passive: true })

    return () => {
      window.clearTimeout(idleTimer)
      activityEvents.forEach((event) => window.removeEventListener(event, resetIdleTimer))
      window.removeEventListener('pointermove', handlePointerMove)
    }
  }, [isAuthenticated])

  const signInWithKeycloak = async (action: 'login' | 'register' | 'reset' = 'login') => {
    await signIn('keycloak', undefined, action === 'login' ? undefined : { kc_action: action === 'register' ? 'register' : 'UPDATE_PASSWORD' })
  }

  const value: AuthContextType = {
    user,
    session: isAuthenticated ? data : null,
    userRole: '',
    signIn: async () => signInWithKeycloak('login'),
    signUp: async () => signInWithKeycloak('register'),
    signOut: async () => { await signOut({ callbackUrl: '/login' }) },
    signInWithGoogle: async () => {
      await signIn('keycloak', undefined, { kc_idp_hint: 'google' })
    },
    resetPassword: async () => signInWithKeycloak('reset'),
    updatePassword: async () => signInWithKeycloak('reset'),
    loading,
    isAuthenticated,
  }

  return (
    <AuthContext.Provider value={value}>
      {!loading ? children : <LoadingSpinner />}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}
