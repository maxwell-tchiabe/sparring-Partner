'use client';

import { Layout } from '@/components/layout/Layout';
import { Sparkles, FileText } from 'lucide-react';

interface LegalLayoutProps {
  title: string;
  subtitle: string;
  lastUpdated?: string;
  children: React.ReactNode;
}

export function LegalLayout({ title, subtitle, lastUpdated, children }: LegalLayoutProps) {
  return (
    <Layout>
      <div className="min-h-screen bg-transparent text-slate-700">
        <div className="max-w-4xl mx-auto px-6 py-16 sm:py-20">
          <header className="mb-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 mb-5">
              <FileText className="w-3 h-3 text-orange-700" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-orange-800">Legal document</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-slate-950 tracking-tight mb-4">
              {title}
            </h1>
            <p className="text-lg text-slate-600 font-medium max-w-2xl mx-auto">
              {subtitle}
            </p>
            {lastUpdated && (
              <div className="mt-8 text-xs font-semibold text-slate-500 uppercase tracking-wider border-t border-slate-200 pt-4 inline-block">
                Last Updated: {lastUpdated}
              </div>
            )}
          </header>

          <main className="surface-card prose prose-slate max-w-none rounded-3xl p-6 sm:p-10
            prose-headings:text-slate-950 prose-headings:font-extrabold prose-headings:tracking-tight
            prose-p:leading-relaxed prose-p:text-slate-700
            prose-li:text-slate-700
            prose-strong:text-slate-950 prose-strong:font-bold
            prose-a:text-orange-800 prose-a:no-underline hover:prose-a:underline
          ">
            {children}
          </main>

          <div className="mt-12 pt-8 border-t border-slate-200 text-center">
            <div className="inline-flex items-center gap-4 p-5 bg-white border border-slate-200 rounded-2xl text-left">
              <Sparkles className="w-5 h-5 text-orange-700 shrink-0" />
              <p className="text-sm text-slate-600 leading-relaxed">
                EvoChat is committed to transparency and data sovereignty. <br />
                If you have questions about these documents, please <span className="font-semibold text-orange-800">contact our legal desk</span>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
