'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, AlertCircle } from 'lucide-react';

interface Host {
  email: string;
  added_by: string | null;
  created_at: string;
}

/** Zoho mode only: who can sign in to /admin. Renders nothing with password sign-in. */
export default function HostsPanel() {
  const [me, setMe] = useState<string | null>(null);
  const [hosts, setHosts] = useState<Host[] | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const auth = await fetch('/api/admin/auth').then((r) => r.json()).catch(() => null);
      if (auth?.mode !== 'zoho') return;
      setMe(auth.username);
      const data = await fetch('/api/admin/admins').then((r) => r.json()).catch(() => null);
      if (data?.success) setHosts(data.admins);
    })();
  }, []);

  const send = async (body: { email: string; remove?: boolean }) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Could not update hosts');
      setHosts(data.admins);
      if (!body.remove) setEmail('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!hosts) return null;

  return (
    <div className="mt-8 p-6 rounded-3xl glass-panel border border-slate-200">
      <h3 className="text-sm font-mono uppercase tracking-wider font-bold text-slate-900 flex items-center space-x-2 mb-1">
        <ShieldCheck className="w-4 h-4 text-indigo-700" />
        <span>Hosts</span>
      </h3>
      <p className="text-xs text-slate-500 mb-4">
        These Zoho accounts can open this dashboard. Students (students.tensorschool.com) cannot be hosts.
      </p>

      {error && (
        <div role="alert" className="p-3 mb-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <ul className="divide-y divide-slate-100 mb-4">
        {hosts.map((h) => (
          <li key={h.email} className="flex items-center justify-between py-2 text-sm">
            <span className="font-mono text-slate-800">
              {h.email}
              {h.email === me && <span className="ml-2 text-xs text-slate-400">(you)</span>}
            </span>
            {h.email !== me && (
              <button
                onClick={() => window.confirm(`Remove ${h.email} as a host?`) && send({ email: h.email, remove: true })}
                disabled={busy}
                aria-label={`Remove ${h.email}`}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </li>
        ))}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) send({ email });
        }}
        className="flex gap-2"
      >
        <label htmlFor="new-host" className="sr-only">Host email</label>
        <input
          id="new-host"
          type="email"
          placeholder="name@tensorschool.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="ts-input font-mono flex-1"
        />
        <button type="submit" disabled={busy || !email.trim()} className="btn-primary">
          Add host
        </button>
      </form>
    </div>
  );
}
