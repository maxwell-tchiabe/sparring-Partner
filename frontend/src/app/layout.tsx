import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/contexts/AppContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { Navigation } from '@/components/common/Navigation';
import { NotificationProvider } from '@/contexts/NotificationContext';
import { SessionProvider } from 'next-auth/react';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'EvoChat - AI Language Learning Assistant',
  description:
    'AI-powered language learning platform with multimodal input and personalized learning',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/favicon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light">
      <body className={inter.className}>
        <SessionProvider>
          <AuthProvider>
            <NotificationProvider>
              <AppProvider>
                <div className="page-background flex h-[100dvh] overflow-hidden">
                  <Navigation />
                  <main className="flex-1 overflow-auto">{children}</main>
                </div>
              </AppProvider>
            </NotificationProvider>
          </AuthProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
