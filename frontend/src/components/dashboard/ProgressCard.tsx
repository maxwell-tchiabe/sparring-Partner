"use client"

import React from 'react';
import { Card, CardContent } from '@/components/common/Card';
import { calculateProgress } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface ProgressCardProps {
  title: string;
  current: number;
  total: number;
  icon: React.ReactNode;
  color: string;
}

export function ProgressCard({ title, current, total, icon, color }: ProgressCardProps) {
  const progress = calculateProgress(current, total);
  
  return (
    <Card className="group relative overflow-hidden border border-slate-200 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5">
      <div className="absolute inset-0 bg-gradient-to-br from-orange-50/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      
      <CardContent className="p-6 relative z-10">
        <div className="flex flex-row items-center justify-between mb-6">
          <div className="space-y-1">
             <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">{title}</span>
             <div className="flex items-baseline gap-1">
               <span className="text-3xl font-extrabold tracking-tight text-slate-950">{current}</span>
               <span className="text-slate-500 font-bold text-sm">/ {total}</span>
             </div>
          </div>
          <div className={cn(
            "p-3 rounded-2xl border border-orange-200 bg-orange-50 text-orange-800 transition-transform duration-300 group-hover:scale-105",
          )}>
            {icon}
          </div>
        </div>

        <div className="space-y-3">
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div 
              className={cn(
                "h-full rounded-full transition-all duration-1000 ease-in-out relative",
                color.split(' ')[0]
              )} 
              style={{ 
                width: `${progress}%`,
                boxShadow: `0 0 15px ${color.includes('blue') ? 'rgba(37,99,235,0.5)' : color.includes('emerald') ? 'rgba(16,185,129,0.5)' : color.includes('purple') ? 'rgba(147,51,234,0.5)' : 'rgba(249,115,22,0.5)'}`
              }}
            >
              <div className="absolute inset-0 bg-white/20 animate-pulse" />
            </div>
          </div>
          <div className="flex justify-between items-center text-[10px] font-bold tracking-widest uppercase">
            <span className="text-slate-500">Progress</span>
            <span className="text-slate-800 group-hover:text-orange-700 transition-colors">{progress}%</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
