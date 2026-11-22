'use client'

import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { signIn, signOut, useSession } from 'next-auth/react'
import { createContext, useContext } from 'react'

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
  const isAuthenticated = status === 'authenticated'
  const user = isAuthenticated && data?.user ? { id: data.user.id, email: data.user.email, name: data.user.name } : null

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
