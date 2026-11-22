import Link from 'next/link';

const footerLinks = [
  { label: 'Terms of service', href: '/terms' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Impressum', href: '/impressum' },
];

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-10 md:flex-row md:items-center md:justify-between">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <img src="/evochat_logo.png" alt="" className="h-8 w-8 object-contain" />
            <span className="font-extrabold tracking-tight text-slate-950">EvoChat</span>
          </Link>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
            Your thoughtful AI partner for building real-world language confidence.
          </p>
        </div>

        <nav aria-label="Legal navigation">
          <ul className="flex flex-wrap gap-x-6 gap-y-3">
            {footerLinks.map(({ label, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="text-sm font-medium text-slate-600 underline-offset-4 transition hover:text-orange-700 hover:underline"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} EvoChat. All rights reserved.
      </div>
    </footer>
  );
}
