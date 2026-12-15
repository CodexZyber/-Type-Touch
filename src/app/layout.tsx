import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/layout/Navbar';
import DeviceGate from '@/components/layout/DeviceGate';
import Footer from '@/components/layout/Footer';
import { themeScript } from '@/components/layout/theme';

export const metadata: Metadata = {
  title: 'Tensor School Typing Championship',
  description:
    'The official Tensor School touch-typing championship. Enter the contest arena, type the passage, and climb the live leaderboard.',
  icons: {
    icon: '/favicon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <meta name="theme-color" content="#4338ca" />
      </head>
      <body className="min-h-screen flex flex-col bg-brand-bg text-slate-900 font-sans">
        <DeviceGate>
          <Navbar />
          <main className="flex-1 flex flex-col">{children}</main>
          <Footer />
        </DeviceGate>
      </body>
    </html>
  );
}
