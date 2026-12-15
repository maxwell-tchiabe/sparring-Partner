'use client';
import React, { useState } from 'react';
import { CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/common/Button';

const plans = [
  {
    name: 'Basic',
    price: { monthly: 0, yearly: 0 },
    features: [
      'Limited chat messages',
      'Standard AI responses',
      'Community support',
    ],
    cta: 'Current Plan',
    highlight: false,
    disabled: true,
  },
  {
    name: 'Pro',
    price: { monthly: 9.99, yearly: 99.99 },
    features: [
      'Unlimited chat messages',
      'Priority AI responses',
      'Access to advanced AI models',
      'Voice message support',
      'Image and PDF uploads',
      'Personalized learning insights',
      'Early access to new features',
      'Premium support',
    ],
    cta: 'Upgrade Now',
    highlight: true,
    disabled: false,
  },
  {
    name: 'Enterprise',
    price: { monthly: 39.99, yearly: 399.99 },
    features: [
      'All Pro features',
      'Custom integrations',
      'Dedicated account manager',
      'Team management',
      'SLA & priority support',
    ],
    cta: 'Contact Sales',
    highlight: false,
    disabled: false,
  },
];

export default function UpgradePage() {
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-transparent px-4 py-10">
      <div className="surface-card w-full max-w-5xl rounded-3xl p-6 sm:p-10 flex flex-col items-center">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-indigo-800">Plans for every learner</p>
        <h1 className="text-center text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 mb-2">
          Upgrade Your Plan
        </h1>
        <div className="flex gap-2 mb-8">
          <button
            className={`px-4 py-2 rounded-l-lg font-semibold border transition-all ${billing === 'monthly' ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-white text-gray-700 border-gray-300'}`}
            onClick={() => setBilling('monthly')}
          >
            Monthly
          </button>
          <button
            className={`px-4 py-2 rounded-r-lg font-semibold border transition-all ${billing === 'yearly' ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-white text-gray-700 border-gray-300'}`}
            onClick={() => setBilling('yearly')}
          >
            Yearly
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col items-center rounded-2xl border shadow-sm p-6 bg-white relative ${plan.highlight ? 'border-indigo-400 ring-2 ring-indigo-100' : 'border-slate-200'}`}
            >
              {plan.highlight && (
                <span className="absolute top-3 right-3 bg-indigo-700 text-white text-xs px-3 py-1 rounded-full font-bold">
                  Most Popular
                </span>
              )}
              <h2 className="text-xl font-bold mb-2 text-slate-950">
                {plan.name}
              </h2>
              <div className="flex items-end gap-1 mb-4">
                <span className="text-3xl font-extrabold text-slate-950">
                  {plan.price[billing] === 0
                    ? 'Free'
                    : `$${plan.price[billing]}`}
                </span>
                {plan.price[billing] !== 0 && (
                  <span className="text-base text-gray-500 mb-1">
                    / {billing}
                  </span>
                )}
              </div>
              <ul className="mb-6 w-full">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2 py-1">
                    <CheckCircle className="text-emerald-700 w-4 h-4" />
                    <span className="text-gray-700 text-sm">{feature}</span>
                  </li>
                ))}
              </ul>
              {plan.disabled ? (
                <Button
                  disabled
                  variant="secondary"
                  className="w-full opacity-60 cursor-not-allowed"
                >
                  {plan.cta}
                </Button>
              ) : plan.name === 'Enterprise' ? (
                <a href="mailto:sales@example.com" className="w-full">
                  <Button
                    variant="outline"
                    className="w-full border-indigo-300 text-indigo-800 font-bold hover:bg-indigo-50"
                  >
                    {plan.cta}
                  </Button>
                </a>
              ) : (
                <Link href="/checkout" className="w-full">
                  <Button
                    variant={plan.highlight ? 'primary' : 'outline'}
                    className={`w-full ${plan.highlight ? 'bg-gradient-to-r from-cyan-700 to-indigo-700 text-white font-bold hover:from-cyan-800 hover:to-indigo-800' : 'border-indigo-300 text-indigo-800 font-bold hover:bg-indigo-50'}`}
                  >
                    {plan.cta}
                  </Button>
                </Link>
              )}
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-gray-600">
          Cancel anytime. 30-day money-back guarantee.
        </p>
      </div>
    </div>
  );
}
