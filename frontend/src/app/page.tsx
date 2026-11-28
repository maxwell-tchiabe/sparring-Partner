'use client';

import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/contexts/AuthContext';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  FileText,
  Home as HomeIcon,
  Landmark,
  MessageSquare,
  Mic,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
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

const knowledgeDomains = [
  {
    icon: TrendingUp,
    title: 'Investments & ETFs',
    description: 'Risk, diversification, and long-term investing concepts.',
  },
  {
    icon: Landmark,
    title: 'Mortgages & financing',
    description: 'Loan types, rates, and the trade-offs behind them.',
  },
  {
    icon: HomeIcon,
    title: 'Real estate',
    description: 'Buying, renting, valuing, and managing property.',
  },
  {
    icon: Scale,
    title: 'Tax & legal',
    description: 'Finance- and property-related tax and legal basics.',
  },
];

const knowledgeHonesty = [
  {
    icon: Search,
    text: 'Retrieves before it answers — no citation, no claim.',
  },
  {
    icon: FileText,
    text: 'Cites the page — source, institution, date, and page numbers when available.',
  },
  {
    icon: ShieldCheck,
    text: 'Admits gaps — if the library has no match, it says so instead of inventing a source.',
  },
  {
    icon: BookOpen,
    text: 'Stays general — informational guidance, not individualized financial, legal, or tax advice.',
  },
];

const knowledgeSteps = [
  {
    step: '01',
    title: 'Detect the topic',
    description: 'EvoChat recognizes finance, property, and related questions.',
  },
  {
    step: '02',
    title: 'Retrieve the excerpts',
    description: 'Relevant passages are pulled from the document library.',
  },
  {
    step: '03',
    title: 'Answer with citations',
    description: 'The reply includes the source and page numbers to check.',
  },
];

const exampleQuestions = [
  {
    icon: Landmark,
    domain: 'Mortgages & financing',
    question: 'How do fixed and variable mortgage rates differ?',
  },
  {
    icon: HomeIcon,
    domain: 'Real estate',
    question: 'What should I check before buying a property?',
  },
  {
    icon: TrendingUp,
    domain: 'Investments & ETFs',
    question: 'How should I think about risk when investing in ETFs?',
  },
  {
    icon: Scale,
    domain: 'Tax & legal',
    question: 'How are ETF gains taxed in Germany?',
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
              New · Finance &amp; property knowledge base
            </div>
            <h1 className="mx-auto max-w-4xl text-balance text-5xl font-extrabold tracking-tight text-slate-950 sm:text-6xl lg:text-7xl">
              Build real fluency.
              <span className="block bg-gradient-to-r from-cyan-700 to-indigo-700 bg-clip-text text-transparent">
                Get grounded answers.
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-8 text-slate-600 sm:text-xl">
              EvoChat is your conversation partner for language practice — and a
              careful guide to finance, mortgages, real estate, and related
              tax/legal questions. Answers come with the sources behind them.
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
              <a
                href="#knowledge-base"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-7 py-3 font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
              >
                Explore the knowledge base
              </a>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 text-emerald-700"
                  aria-hidden="true"
                />
                No credit card required
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 text-emerald-700"
                  aria-hidden="true"
                />
                Page-level citations
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 text-emerald-700"
                  aria-hidden="true"
                />
                General information, not professional advice
              </span>
            </div>
          </div>

          <div className="mx-auto mt-16 grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] lg:items-start">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_24px_70px_-35px_rgba(15,23,42,0.28)] sm:p-8">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800">
                    <BrainCircuit className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">
                      Your conversation
                    </p>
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
                <MessageSquare
                  className="h-4 w-4 text-indigo-700"
                  aria-hidden="true"
                />
                Your next message starts the practice
              </div>
            </div>

            <div className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-[0_18px_48px_-24px_rgba(99,102,241,0.28)] lg:mt-12">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-indigo-700">
                <FileText className="h-4 w-4" aria-hidden="true" />
                Grounded answer
              </div>
              <p className="mt-4 text-sm font-semibold leading-6 text-slate-950">
                What should I compare before choosing a mortgage?
              </p>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Compare the fixed-rate period, fees, early-repayment rules, and
                what happens at the end of the term — not just the headline
                rate.
              </p>
              <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3">
                <p className="flex items-start gap-2 text-xs font-semibold text-indigo-900">
                  <FileText
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Source · Financing guide · pp. 1–2</span>
                </p>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Illustrative example. General information only.
              </p>
            </div>
          </div>
        </section>

        <section
          id="knowledge-base"
          className="scroll-mt-24 px-6 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl rounded-[2rem] border border-indigo-100 bg-indigo-50/70 p-6 sm:p-10 lg:p-12">
            <header className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
                New · Knowledge base
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Practical questions, answered with sources.
              </h2>
              <p className="mt-4 text-lg leading-7 text-slate-600">
                Ask about investments, mortgages, property, or related tax and
                legal topics. EvoChat searches a curated document library and
                answers with the source title, institution, date, and page
                numbers — so you can check the evidence yourself.
              </p>
            </header>

            <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:items-start">
              <div className="rounded-3xl border border-indigo-100 bg-white p-6 shadow-sm sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                  You ask
                </p>
                <p className="mt-2 text-lg font-bold leading-7 text-slate-950">
                  What should I compare before choosing a mortgage?
                </p>
                <div className="mt-5 rounded-2xl bg-slate-100 px-4 py-4">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                    EvoChat answers
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    Look beyond the headline rate: compare the fixed-rate
                    period, monthly payment, fees, early-repayment rules, and
                    what happens at the end of the fixed term. The right
                    trade-off depends on your budget and how long you plan to
                    stay.
                  </p>
                </div>
                <div className="mt-4 flex items-start gap-2 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-900">
                  <FileText
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Source · Financing guide · pp. 1–2</span>
                </div>
                <p className="mt-4 text-xs text-slate-500">
                  Illustrative example. General information only.
                </p>
              </div>

              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  {knowledgeDomains.map(
                    ({ icon: Icon, title, description }) => (
                      <article
                        key={title}
                        className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm"
                      >
                        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-800">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <h3 className="font-bold text-slate-950">{title}</h3>
                        <p className="mt-1 text-sm leading-5 text-slate-600">
                          {description}
                        </p>
                      </article>
                    )
                  )}
                </div>

                <div className="rounded-3xl border border-indigo-100 bg-white p-6">
                  <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-indigo-800">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    How it stays honest
                  </h3>
                  <ul className="mt-4 space-y-3">
                    {knowledgeHonesty.map(({ icon: Icon, text }) => (
                      <li
                        key={text}
                        className="flex items-start gap-3 text-sm leading-6 text-slate-700"
                      >
                        <Icon
                          className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700"
                          aria-hidden="true"
                        />
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {knowledgeSteps.map(({ step, title, description }) => (
                <div
                  key={step}
                  className="rounded-2xl border border-indigo-100 bg-white/80 p-4"
                >
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-700">
                    Step {step}
                  </p>
                  <p className="mt-1 font-bold text-slate-950">{title}</p>
                  <p className="mt-1 text-sm leading-5 text-slate-600">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl">
            <header className="mx-auto mb-14 max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
                One partner
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Practice and practical questions, connected
              </h2>
              <p className="mt-4 text-lg leading-7 text-slate-600">
                Conversation, memory, progress, and a sourced knowledge base
                work together in one place.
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
                    icon={BookOpen}
                    title="Knowledge base"
                    description="Ask finance and property questions with cited answers."
                  />
                </div>
                <div className="order-first flex justify-center md:order-none">
                  <div className="relative z-10 flex min-h-44 w-full max-w-sm flex-col items-center justify-center rounded-3xl border border-indigo-200 bg-white p-7 text-center shadow-[0_18px_48px_-24px_rgba(99,102,241,0.28)]">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800">
                      <BrainCircuit className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-950">
                      EvoChat
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      One partner for practice and practical questions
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
                Beyond flashcards. Practice that remembers — and answers that
                show their work.
              </h2>
              <p className="mt-4 text-lg leading-7 text-slate-600">
                EvoChat helps you turn everyday practice into lasting
                confidence, with practical questions backed by sources.
              </p>
            </header>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {capabilities.map(({ icon: Icon, title, description }) => (
                <article key={title} className="surface-card p-6">
                  <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-5xl">
            <header className="mx-auto mb-10 max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
                Try a question
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                What would you ask?
              </h2>
              <p className="mt-4 text-lg leading-7 text-slate-600">
                These are examples of the finance and property topics EvoChat
                can help with. Answers are general information with sources, not
                individualized advice.
              </p>
            </header>
            <div className="grid gap-5 sm:grid-cols-2">
              {exampleQuestions.map(({ icon: Icon, domain, question }) => (
                <article key={question} className="surface-card p-6 sm:p-7">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-indigo-700">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {domain}
                  </div>
                  <p className="mt-4 text-lg font-bold leading-7 text-slate-950">
                    “{question}”
                  </p>
                </article>
              ))}
            </div>
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => handleProtectedAction('/chat')}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-700 to-indigo-700 px-7 py-3 font-bold text-white shadow-md shadow-indigo-900/10 transition hover:-translate-y-0.5 hover:from-cyan-800 hover:to-indigo-800"
              >
                Ask your own question
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="mx-auto mt-3 max-w-xl text-xs leading-5 text-slate-500">
                Examples only. EvoChat provides general information, not
                individualized financial, legal, or tax advice.
              </p>
            </div>
          </div>
        </section>

        <section className="px-6 pb-20 sm:pb-24">
          <div className="mx-auto max-w-5xl rounded-3xl bg-slate-900 px-6 py-14 text-center text-white shadow-xl shadow-slate-900/10 sm:px-12">
            <BookOpen
              className="mx-auto h-8 w-8 text-indigo-300"
              aria-hidden="true"
            />
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
              Ready to practice — or get a straight answer?
            </h2>
            <p className="mx-auto mt-4 max-w-xl leading-7 text-slate-300">
              Start a conversation, or ask a finance or property question and
              see the sources for yourself.
            </p>
            <button
              type="button"
              onClick={() => handleProtectedAction('/chat')}
              className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-700 to-indigo-700 px-7 py-3 font-bold text-white transition hover:from-cyan-800 hover:to-indigo-800"
            >
              Start for free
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
