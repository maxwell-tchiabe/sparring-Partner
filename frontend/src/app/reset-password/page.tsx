'use client'

import { useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'

export default function ResetPasswordPage() {
  const { resetPassword, loading } = useAuth()
  useEffect(() => { if (!loading) void resetPassword('') }, [loading, resetPassword])
  return <main className="min-h-screen flex items-center justify-center bg-[#05050A] text-white">Redirecting to Keycloak password reset...</main>
}
