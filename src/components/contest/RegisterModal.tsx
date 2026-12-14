'use client';

import React, { useEffect, useState } from 'react';
import { Participant } from '@/types';
import { saveParticipant, SIGNIN_ERRORS } from '@/lib/utils/participant-session';
import { normalizeStudentEmail, SCHOOL_EMAIL_MESSAGE } from '../../../scripts/student-email.mjs';
import { AlertCircle, ArrowRight, X } from 'lucide-react';

interface RegisterModalProps {
  eventId?: string;
  onRegistered: (participant: Participant) => void;
  onClose?: () => void;
}

/**
 * Student email sign-in with credentials issued by the host.
 */
export default function RegisterModal({ eventId, onRegistered, onClose }: RegisterModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'zoho' | 'password' | null>(null);

  useEffect(() => {
    fetch('/api/auth/mode')
      .then((res) => res.json())
      .then((data) => setMode(data.mode === 'zoho' ? 'zoho' : 'password'))
      .catch(() => setMode('password'));
    // Back from a failed Zoho sign-in
    const url = new URL(window.location.href);
    const code = url.searchParams.get('signin_error');
    if (code) {
      setError(SIGNIN_ERRORS[code] || SIGNIN_ERRORS.zoho_error);
      url.searchParams.delete('signin_error');
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const schoolEmail = normalizeStudentEmail(email);
    if (!schoolEmail) {
      setError(SCHOOL_EMAIL_MESSAGE);
      return;
    }
    if (!password) {
      setError('Enter the contest password from your host.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: schoolEmail, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Sign-in failed');
      }

      saveParticipant(data.participant);
      onRegistered(data.participant);
    } catch (err: any) {
      setError(err.message || 'Sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-2xl p-7 bg-white border border-slate-200 shadow-card-lg relative">
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <span className="ts-eyebrow block mb-2">Enter the contest</span>
        <h3 className="text-xl font-bold text-slate-900 mb-1">Who&apos;s typing?</h3>
        <p className="text-sm text-slate-500 mb-5">
          {mode === 'zoho'
            ? 'Sign in with your Tensor School or AlgoUniversity Zoho account.'
            : 'Use your Tensor School or AlgoUniversity email and the contest password from your host.'}
        </p>

        {error && (
          <div role="alert" className="p-3 mb-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'zoho' && (
          <div className="space-y-4">
            <a href="/api/auth/zoho/start" className="btn-primary w-full">
              <span>Sign in with Zoho</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <p className="text-[11px] text-center text-slate-400">
              Signing in here signs you out on any other device.
            </p>
          </div>
        )}

        {mode === 'password' && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="ts-label" htmlFor="reg-email">
              School email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoFocus
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="ts-input font-mono"
            />
          </div>

          <div>
            <label className="ts-label" htmlFor="reg-password">
              Contest password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="ts-input font-mono"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <span>{submitting ? 'Signing in…' : 'Enter Contest Arena'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-[11px] text-center text-slate-400">
            Signing in here signs you out on any other device.
          </p>
        </form>
        )}
      </div>
    </div>
  );
}
