'use client'

import { useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'

export default function ResetPasswordPage() {
  const { resetPassword, loading } = useAuth()
  useEffect(() => { if (!loading) void resetPassword('') }, [loading, resetPassword])
  return <main className="flex min-h-screen items-center justify-center bg-transparent px-6 text-center font-medium text-slate-600">Redirecting to Keycloak password reset...</main>
}
