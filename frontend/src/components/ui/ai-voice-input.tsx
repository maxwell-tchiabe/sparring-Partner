'use client';

import { Mic, Square } from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface AIVoiceInputProps {
  onStart?: () => void;
  onStop?: (duration: number) => void;
  isConnected?: boolean;
  className?: string;
}

export function AIVoiceInput({
  onStart,
  onStop,
  isConnected = false,
  className,
}: AIVoiceInputProps) {
  const [active, setActive] = useState(false);
  const [time, setTime] = useState(0);
  const [isClient, setIsClient] = useState(false);
  const [status, setStatus] = useState<
    'disconnected' | 'connecting' | 'connected'
  >('disconnected');

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    if (active) {
      intervalId = setInterval(() => {
        setTime((t) => t + 1);
      }, 1000);
    } else {
      setTime(0);
    }

    return () => clearInterval(intervalId);
  }, [active]);

  useEffect(() => {
    if (isConnected) {
      setStatus('connected');
      setActive(true);
    } else {
      setStatus('disconnected');
      setActive(false);
    }
  }, [isConnected]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStart = () => {
    setStatus('connecting');
    onStart?.();
  };

  const handleStop = () => {
    onStop?.(time);
    setStatus('disconnected');
  };

  return (
    <div className={cn('w-full py-4', className)}>
      <div className="relative max-w-xl w-full mx-auto flex items-center flex-col gap-4">
        <div
          className={cn(
            'px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700'
          )}
        >
          {status === 'connected'
            ? 'Connected'
            : status === 'connecting'
              ? 'Connecting...'
              : 'Disconnected'}
        </div>

        <button
          className={cn(
            'group w-16 h-16 cursor-pointer rounded-xl flex items-center justify-center transition-colors',
            active
              ? 'bg-rose-50 hover:bg-rose-100 border border-rose-200'
              : 'bg-white hover:bg-orange-50 border border-slate-200'
          )}
          type="button"
          onClick={active ? handleStop : handleStart}
          disabled={status === 'connecting'}
        >
          {status === 'connecting' ? (
            <div
              className="w-6 h-6 rounded-sm animate-spin bg-orange-700 cursor-pointer pointer-events-auto"
              style={{ animationDuration: '3s' }}
            />
          ) : active ? (
            <Square className="w-6 h-6 text-red-500" />
          ) : (
            <Mic className="w-6 h-6 text-orange-800" />
          )}
        </button>

        <span
          className={cn(
            'font-mono text-sm transition-opacity duration-300',
            active
              ? 'text-slate-700'
              : 'text-slate-500'
          )}
        >
          {formatTime(time)}
        </span>
      </div>
    </div>
  );
}
