import { BackgroundCircleProvider } from '@/components/background-circle-provider';

export default function VoicePage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-transparent">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <h1 className="text-xl font-bold text-slate-950">Voice practice</h1>
      </header>
      <BackgroundCircleProvider />
    </div>
  );
}
