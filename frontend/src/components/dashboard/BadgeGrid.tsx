"use client"

import React from 'react';
import { Badge } from '@/types';
import { Card, CardContent } from '@/components/common/Card';
import { formatDate } from '@/lib/utils';
import * as LucideIcons from 'lucide-react';
import { cn } from '@/lib/utils';

interface BadgeGridProps {
  badges: Badge[];
}

export function BadgeGrid({ badges }: BadgeGridProps) {
  if (badges.length === 0) {
    return (
      <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-slate-300">
        <p className="text-slate-600 font-medium leading-relaxed max-w-xs mx-auto">
          Complete your first session to earn your first badge!
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      {badges.map((badge) => (
        <BadgeCard key={badge.id} badge={badge} />
      ))}
    </div>
  );
}

function BadgeCard({ badge }: { badge: Badge }) {
  // Dynamically get Lucide icon
  const IconComponent = (LucideIcons as any)[badge.icon] || LucideIcons.Award;

  return (
    <Card className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md">
      <div className="absolute inset-0 bg-gradient-to-br from-orange-50/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      
      <CardContent className="p-0 relative z-10">
        <div className="h-36 flex items-center justify-center bg-gradient-to-br from-orange-50 to-slate-100 relative overflow-hidden">
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm transition-transform duration-300 group-hover:scale-105">
            <IconComponent className="w-10 h-10 text-orange-700" />
          </div>
          {/* Decorative particles for premium feel */}
          <div className="absolute top-4 right-4 w-2 h-2 rounded-full bg-orange-300" />
          <div className="absolute bottom-6 left-8 w-1 h-1 rounded-full bg-slate-300" />
        </div>
        
        <div className="p-8">
          <h3 className="font-bold text-xl text-slate-950 tracking-tight">{badge.name}</h3>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">{badge.description}</p>
          
          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Achieved</span>
            <span className="text-xs font-bold text-orange-800">{formatDate(badge.earnedAt)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
