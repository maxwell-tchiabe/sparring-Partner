'use client';

import { AuthForm } from '@/components/auth/AuthForm';
import { Layout } from '@/components/layout/Layout';
import { Sparkles } from 'lucide-react';

export default function LoginPage() {
  return (
    <Layout>
      <div className="min-h-screen bg-transparent px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-7xl space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <header className="space-y-4 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-3 py-1.5 mx-auto">
              <Sparkles className="w-3 h-3 text-orange-700" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-orange-800">Personal access</span>
            </div>
            <div>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-950">
                Welcome Back
              </h1>
              <p className="text-lg text-slate-600 mt-4 font-medium max-w-md mx-auto leading-relaxed">
                Continue your cognitive language journey with EvoChat's AI-powered sparring partner.
              </p>
            </div>
          </header>

          <main className="flex justify-center pb-8">
            <AuthForm />
          </main>
        </div>
      </div>
    </Layout>
  );
}
