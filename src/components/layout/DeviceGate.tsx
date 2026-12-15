'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Laptop } from 'lucide-react';
import { desktopBrowser, desktopInput, DEVICE_MESSAGE } from '@/lib/device';

export default function DeviceGate({ children }: { children: ReactNode }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    const fine = window.matchMedia('(any-pointer: fine)');
    const check = () => {
      const hints = (navigator as Navigator & { userAgentData?: { mobile: boolean; platform: string } }).userAgentData;
      setAllowed(desktopBrowser(navigator.userAgent, !!hints?.mobile, hints?.platform || navigator.platform) &&
        desktopInput(navigator.userAgent, navigator.platform, navigator.maxTouchPoints, fine.matches));
    };
    check();
    fine.addEventListener('change', check);
    window.addEventListener('pageshow', check);
    return () => {
      fine.removeEventListener('change', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);

  if (allowed === null) return <noscript>Enable JavaScript on a laptop to open the contest.</noscript>;
  if (allowed) return children;
  return (
    <main className="m-auto max-w-md p-7 text-center">
      <Laptop aria-hidden className="mx-auto text-indigo-600 mb-4" size={44} />
      <h1 className="text-2xl font-bold">Laptop required</h1>
      <p className="mt-3 text-slate-600">{DEVICE_MESSAGE}</p>
    </main>
  );
}
