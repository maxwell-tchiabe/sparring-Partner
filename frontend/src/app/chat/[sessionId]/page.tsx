import React from 'react';
import { ChatInterface } from '@/components/chat/ChatInterface';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'EvoChat — Session',
};

export default function ChatSessionPage() {
  return (
    <div className="flex h-screen flex-col bg-[#F5F6F8]">
      <header className="flex flex-shrink-0 items-center border-b border-slate-200 bg-white px-6 py-3">
        <img
          src="/evochat_logo.png"
          alt="EvoChat Logo"
          className="mr-3 h-8 w-8 rounded-md object-contain"
        />
        <h1 className="text-lg font-bold tracking-tight text-slate-950">EvoChat</h1>
        <span className="ml-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
          Online
        </span>
      </header>
      <div className="flex-1 overflow-hidden">
        <div className="h-full flex flex-col">
          <div className="flex-1 overflow-hidden">
            <ChatInterface />
          </div>
        </div>
      </div>
    </div>
  );
}
