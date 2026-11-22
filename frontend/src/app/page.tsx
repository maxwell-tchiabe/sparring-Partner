'use client';

import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/contexts/AuthContext';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Globe2,
  MessageSquare,
  Mic,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

const capabilities = [
  {
    icon: MessageSquare,
    title: 'Natural conversation',
    description:
      'Practice real scenarios and get thoughtful feedback without interrupting your flow.',
  },
  {
    icon: BrainCircuit,
    title: 'Memory that connects',
    description:
      'EvoChat remembers your patterns and brings useful practice back at the right time.',
  },
  {
    icon: BarChart3,
    title: 'Clear progress',
    description:
      'See the habits, vocabulary, and grammar patterns that are shaping your fluency.',
  },
  {
    icon: Mic,
    title: 'Practice your way',
    description:
      'Bring text, voice, images, and documents into one flexible learning space.',
  },
];

const testimonials = [
  {
    quote:
      'It feels like having a tutor who remembers what I am working on and helps me keep moving.',
    author: 'Sarah B.',
    role: 'Language learner',
  },
  {
    quote:
      'The feedback helped me spot patterns I had been missing for years. Practice feels personal.',
    author: 'Michael T.',
    role: 'Bilingual professional',
  },
];

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();

  const handleProtectedAction = (path: string) => {
    router.push(user ? path : '/login');
  };

  return (
    <Layout>
      <div className="min-h-screen overflow-hidden bg-transparent text-slate-950">
        <section className="relative isolate px-6 pb-24 pt-20 sm:pt-28 lg:pb-32">
          <div className="pointer-events-none absolute left-1/2 top-16 -z-10 h-64 w-[min(90vw,56rem)] -translate-x-1/2 rounded-full bg-indigo-100/70 blur-3xl" />

          <div className="mx-auto max-w-5xl text-center">
            <div className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/90 px-4 py-2 text-sm font-semibold text-indigo-800 shadow-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              A more personal way to practice
            </div>
            <h1 className="mx-auto max-w-4xl text-balance text-5xl font-extrabold tracking-tight text-slate-950 sm:text-6xl lg:text-7xl">
              Build real fluency,
              <span className="block bg-gradient-to-r from-cyan-700 to-indigo-700 bg-clip-text text-transparent">one conversation at a time.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-8 text-slate-600 sm:text-xl">
              EvoChat listens, remembers what you are learning, and creates
              practical conversation practice that grows with you.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => handleProtectedAction('/chat')}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-700 to-indigo-700 px-7 py-3 font-bold text-white shadow-md shadow-indigo-900/10 transition hover:-translate-y-0.5 hover:from-cyan-800 hover:to-indigo-800"
              >
                Start for free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleProtectedAction('/dashboard')}
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-7 py-3 font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
              >
                See how it works
              </button>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                No credit card required
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Practice at your own pace
              </span>
            </div>
          </div>

          <div className="mx-auto mt-16 max-w-3xl rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_24px_70px_-35px_rgba(15,23,42,0.28)] sm:p-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800">
                  <BrainCircuit className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-bold text-slate-900">Your conversation</p>
                  <p className="text-sm text-slate-500">French · At a café</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                Ready when you are
              </span>
            </div>
            <div className="space-y-4 py-6">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-indigo-700 px-4 py-3 text-sm leading-6 text-white sm:max-w-[70%]">
                I would like to order a coffee and something to eat.
              </div>
              <div className="max-w-[90%] rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-700 sm:max-w-[78%]">
                Bien sûr. Vous pouvez dire : « Je voudrais un café et quelque
                chose à manger. » Would you like to try ordering a pastry too?
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
              <MessageSquare className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              Your next message starts the practice
            </div>
          </div>
        </section>

        <section className="px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl">
            <header className="mx-auto mb-14 max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
                Connected learning
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Your learning tools, working together
              </h2>
              <p className="mt-4 text-lg leading-7 text-slate-600">
                Each conversation connects practice, memory, and progress into
                one clear learning journey.
              </p>
            </header>

            <div className="relative mx-auto max-w-5xl">
              <svg
                aria-hidden="true"
                className="integration-connectors pointer-events-none absolute inset-0 hidden h-full w-full md:block"
                viewBox="0 0 1000 500"
                preserveAspectRatio="none"
              >
                <path d="M500 250 C390 170 330 115 165 110" />
                <path d="M500 250 C610 170 670 115 835 110" />
                <path d="M500 250 C390 330 330 385 165 390" />
                <path d="M500 250 C610 330 670 385 835 390" />
              </svg>
              <div className="relative grid gap-5 md:grid-cols-3 md:items-center">
                <div className="space-y-5">
                  <IntegrationCard
                    icon={MessageSquare}
                    title="Conversation"
                    description="Practice with scenarios that feel real."
                  />
                  <IntegrationCard
                    icon={Upload}
                    title="Your materials"
                    description="Bring notes, images, and documents."
                  />
                </div>
                <div className="order-first flex justify-center md:order-none">
                  <div className="relative z-10 flex min-h-44 w-full max-w-sm flex-col items-center justify-center rounded-3xl border border-indigo-200 bg-white p-7 text-center shadow-[0_18px_48px_-24px_rgba(99,102,241,0.28)]">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800">
                      <BrainCircuit className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-950">EvoChat</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      One partner for your progress
                    </p>
                  </div>
                </div>
                <div className="space-y-5">
                  <IntegrationCard
                    icon={BrainCircuit}
                    title="Learning memory"
                    description="Revisit useful feedback over time."
                  />
                  <IntegrationCard
                    icon={BarChart3}
                    title="Progress insights"
                    description="See what is improving and what is next."
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl">
            <header className="mx-auto mb-12 max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
                Built around you
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Beyond flashcards. Practice that remembers.
              </h2>
              <p className="mt-4 text-lg leading-7 text-slate-600">
                EvoChat helps you turn everyday practice into lasting language
                confidence.
              </p>
            </header>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {capabilities.map(({ icon: Icon, title, description }) => (
                <article key={title} className="surface-card p-6">
                  <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-5xl">
            <header className="mx-auto mb-10 max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
                Learners say
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                A little more confidence with every session
              </h2>
            </header>
            <div className="grid gap-5 md:grid-cols-2">
              {testimonials.map(({ quote, author, role }) => (
                <article key={author} className="surface-card p-7 sm:p-8">
                  <div className="mb-5 flex gap-1 text-indigo-600" role="img" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star key={index} className="h-4 w-4 fill-current" aria-hidden="true" />
                    ))}
                  </div>
                  <blockquote className="text-lg leading-7 text-slate-700">
                    “{quote}”
                  </blockquote>
                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <p className="font-bold text-slate-950">{author}</p>
                    <p className="text-sm text-slate-500">{role}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 pb-20 sm:pb-24">
          <div className="mx-auto max-w-5xl rounded-3xl bg-slate-900 px-6 py-14 text-center text-white shadow-xl shadow-slate-900/10 sm:px-12">
            <Globe2 className="mx-auto h-8 w-8 text-indigo-300" aria-hidden="true" />
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
              Ready to make your next conversation count?
            </h2>
            <p className="mx-auto mt-4 max-w-xl leading-7 text-slate-300">
              Start practicing with a partner that remembers where you are going.
            </p>
            <button
              type="button"
              onClick={() => handleProtectedAction('/chat')}
              className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-700 to-indigo-700 px-7 py-3 font-bold text-white transition hover:from-cyan-800 hover:to-indigo-800"
            >
              Start practicing
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </Layout>
  );
}

function IntegrationCard({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof BrainCircuit;
  title: string;
  description: string;
}) {
  return (
    <article className="relative z-10 min-h-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_30px_-20px_rgba(15,23,42,0.32)] transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-800">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <h3 className="font-bold text-slate-950">{title}</h3>
      <p className="mt-1 text-sm leading-5 text-slate-600">{description}</p>
    </article>
  );
}
