'use client';

import React from 'react';
import { LearningError } from '@/types';
import { Card, CardContent } from '@/components/common/Card';
import { formatDate } from '@/lib/utils';
import { ArrowRight, CheckCircle2, History } from 'lucide-react';

interface ErrorHistoryProps {
  errors: LearningError[];
}

export function ErrorHistory({ errors }: ErrorHistoryProps) {
  if (errors.length === 0) {
    return (
      <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-slate-300">
        <div className="p-4 rounded-full bg-indigo-50 w-fit mx-auto mb-4">
          <History className="w-8 h-8 text-indigo-700/70" />
        </div>
        <p className="text-slate-600 font-medium leading-relaxed max-w-xs mx-auto">
          No errors recorded yet. Your progress is looking great!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {errors.map((error) => (
        <ErrorItem key={error.id} error={error} />
      ))}
    </div>
  );
}

function ErrorItem({ error }: { error: LearningError }) {
  return (
    <Card className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:shadow-md">
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/50 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      
      <CardContent className="p-8 relative z-10">
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 text-xs font-bold uppercase tracking-wider border border-indigo-200">
              {error.category}
            </span>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {formatDate(error.timestamp)}
            </span>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-6">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 relative transition-colors">
              <span className="text-xs font-bold text-slate-500 block mb-3 uppercase tracking-wider">Original</span>
              <p className="text-slate-600 font-medium italic line-through decoration-rose-500/30 text-sm">{error.detail}</p>
            </div>
            
            <div className="p-2 rounded-full bg-white border border-slate-200 transition-transform duration-300 group-hover:scale-105">
               <ArrowRight className="w-4 h-4 text-indigo-700" />
            </div>

            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 relative">
              <div className="flex items-center justify-between mb-3">
                 <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Corrected</span>
                 <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              </div>
              <p className="text-emerald-900 font-bold text-sm">{error.correction}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
