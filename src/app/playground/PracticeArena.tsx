'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CheckCircle2, CircleX, Flag, Gauge, Infinity as Endless, Keyboard, Pause,
  Play, RotateCcw, Shuffle, Target, Timer,
} from 'lucide-react';
import { advance, edit, newPractice, practiceMetrics, type Practice } from '@/lib/practice';
import { formatDuration } from '@/lib/utils/timer';

const optionClass = 'flex items-center justify-center gap-1.5 rounded-lg px-3 sm:px-4 py-2 text-sm font-semibold text-slate-600 enabled:hover:text-indigo-700 aria-pressed:bg-white aria-pressed:text-indigo-700 aria-pressed:shadow-sm dark:aria-pressed:bg-indigo-700 dark:aria-pressed:text-white dark:aria-pressed:hover:text-white focus-visible:outline-indigo-600';

export default function PracticeArena() {
  const [practice, setPractice] = useState<Practice | null>(null);
  const [focused, setFocused] = useState(false);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const phase = practice?.phase;
  const startedAt = practice?.startedAt;

  // Generate the first exercise in the browser, independently of the contest.
  useEffect(() => {
    setPractice(newPractice('Words', 0));
  }, []);

  useEffect(() => {
    if (phase !== 'typing' || startedAt === undefined) return;
    // Edits score immediately. Between keys only the displayed second needs a tick.
    let timeout: number;
    const schedule = () => {
      const untilNextSecond = 1000 - ((performance.now() - startedAt) % 1000);
      timeout = window.setTimeout(tick, Math.ceil(untilNextSecond));
    };
    const tick = () => {
      const now = performance.now();
      setPractice(current => current && advance(current, now));
      schedule();
    };
    const onVisibilityChange = () => {
      if (document.hidden) pause();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [phase, startedAt]);

  useEffect(() => {
    if (phase === 'finished' || phase === 'paused') {
      setFocused(false);
      action.current?.focus({ preventScroll: true });
    }
    if (phase === 'ready' && window.matchMedia('(pointer: fine)').matches) {
      input.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  // A phone keyboard can shrink only the visual viewport, leaving the layout unchanged.
  useEffect(() => {
    if (!focused) return;
    const viewport = window.visualViewport;
    const keepVisible = () => {
      const bounds = input.current?.getBoundingClientRect();
      if (!bounds) return;
      const top = (viewport?.offsetTop ?? 0) + 80; // sticky header and a little space
      const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - 16;
      if (bounds.top < top || bounds.bottom > bottom) {
        window.scrollBy(0, bounds.top - top - Math.max(0, (bottom - top - bounds.height) / 2));
      }
    };
    keepVisible();
    const target = viewport ?? window;
    target.addEventListener('resize', keepVisible);
    return () => target.removeEventListener('resize', keepVisible);
  }, [focused]);

  function pause() {
    const now = performance.now();
    setPractice(current => {
      if (current?.phase !== 'typing') return current;
      const next = advance(current, now);
      return next.phase === 'finished' ? next : { ...next, phase: 'paused' };
    });
  }

  if (!practice) return <div className="h-[440px] glass-panel rounded-3xl" aria-busy="true" />;

  const { mode, duration, elapsedMs, stats, passage, typed } = practice;
  const { wpm, accuracy, correct } = practiceMetrics(practice);
  const active = phase === 'typing' || phase === 'paused';
  const countdown = duration > 0 && phase !== 'finished';
  const seconds = countdown ? Math.ceil(duration - elapsedMs / 1000) : Math.floor(elapsedMs / 1000);

  function reset(nextMode = mode, nextDuration = duration) {
    setPractice(newPractice(nextMode, nextDuration, passage));
    setPasteBlocked(false);
    input.current?.focus({ preventScroll: true });
  }

  return (
    <section aria-label="Typing practice">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div role="group" aria-label="Practice text" className="inline-flex bg-slate-200/70 rounded-xl p-1">
          {(['Words', 'Sentences'] as const).map(option => (
            <button key={option} aria-pressed={mode === option} className={optionClass} disabled={active}
              onClick={() => reset(option, duration)}>
              {option}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Duration" className="inline-flex bg-slate-200/70 rounded-xl p-1">
          {[0, 30, 60, 120].map(limit => (
            <button key={limit} aria-pressed={duration === limit} className={optionClass} disabled={active}
              onClick={() => reset(mode, limit)}>
              {limit ? `${limit}s` : <><Endless size={18} aria-hidden /> Endless</>}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl glass-panel shadow-card-lg">
        <dl className="grid grid-cols-4 border-b border-slate-200 divide-x divide-slate-200 py-5 sm:py-6">
          {[
            { label: countdown ? 'Time left' : 'Elapsed', value: formatDuration(seconds), icon: Timer },
            { label: 'WPM', value: wpm, icon: Gauge },
            { label: 'Accuracy', value: `${Number(accuracy.toFixed(1))}%`, icon: Target },
            { label: 'Mistypes', value: stats.incorrectKeystrokes, icon: CircleX },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center justify-center gap-3">
              <Icon className="hidden sm:block text-indigo-600" size={21} aria-hidden />
              <div className="flex flex-col-reverse text-center sm:text-left gap-1">
                <dt className="text-[11px] sm:text-xs text-slate-600 font-medium">{label}</dt>
                <dd className="font-bold tabular-nums tracking-tight text-base sm:text-2xl">{value}</dd>
              </div>
            </div>
          ))}
        </dl>

        {phase === 'paused' || phase === 'finished' ? (
          <div className="flex flex-col items-center text-center justify-center px-5 py-10 gap-4 min-h-[300px]">
            {phase === 'paused' ? <Pause className="text-indigo-600" /> : <CheckCircle2 className="text-emerald-600" size={32} />}
            <div role="status">
              <h2 className="text-2xl font-bold tracking-tight">{phase === 'paused' ? 'Practice paused' : 'Practice complete'}</h2>
              <p className="mt-2 text-sm text-slate-600">
                {correct} correct characters · {stats.corrections} {stats.corrections === 1 ? 'correction' : 'corrections'}
              </p>
            </div>
            {phase === 'paused' ? (
              <div className="flex flex-wrap justify-center gap-2">
                <button ref={action} className="btn-primary" onClick={() => {
                  setPractice({ ...practice, phase: 'typing', startedAt: performance.now() - elapsedMs });
                  requestAnimationFrame(() => input.current?.focus());
                }}><Play size={16} aria-hidden /> Resume</button>
                <button className="btn-secondary" onClick={() => setPractice({ ...practice, phase: 'finished' })}>Finish</button>
              </div>
            ) : (
              <button ref={action} className="btn-primary" onClick={() => reset()}>
                <RotateCcw size={16} aria-hidden /> Practice again
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="p-4 sm:p-8">
              <div className="relative rounded-lg focus-within:ring-2 focus-within:ring-offset-8 focus-within:ring-offset-white focus-within:ring-indigo-300">
                <Passage passage={passage} typed={typed} />
                <textarea
                  ref={input}
                  aria-label="Type the practice text"
                  aria-describedby="passage practice-hint"
                  className="absolute inset-0 w-full h-full cursor-text resize-none opacity-0 text-base"
                  autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                  value={typed} maxLength={passage.length}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onSelect={e => {
                    // The highlighted character is always the next position to type.
                    const field = e.currentTarget;
                    const end = field.value.length;
                    if (field.selectionStart !== end || field.selectionEnd !== end) field.setSelectionRange(end, end);
                  }}
                  onChange={e => {
                    setPasteBlocked(false);
                    setPractice(edit(practice, e.currentTarget.value, performance.now()));
                  }}
                  onPaste={e => { e.preventDefault(); setPasteBlocked(true); }}
                  onDrop={e => e.preventDefault()}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-8 py-4 border-t border-slate-200">
              <p id="practice-hint" className={`flex items-center gap-2 text-sm text-slate-600 ${active ? 'w-full sm:w-auto' : ''}`}>
                <Keyboard size={17} aria-hidden />
                {pasteBlocked ? 'Type the text instead of pasting.' : !focused ? 'Tap the text to type' :
                  active ? 'Use Backspace to correct a mistake' : 'Start typing to begin'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {active ? (
                  <>
                    <button className="btn-secondary px-4 py-2.5" onClick={pause}>
                      <Pause size={16} aria-hidden /> Pause
                    </button>
                    <button className="btn-primary px-4 py-2.5" onClick={() => setPractice({ ...advance(practice, performance.now()), phase: 'finished' })}>
                      <Flag size={16} aria-hidden /> Finish
                    </button>
                  </>
                ) : (
                  <button className="btn-secondary px-4 py-2.5" onClick={() => reset()}>
                    <Shuffle size={16} aria-hidden /> New text
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

const Passage = memo(function Passage({ passage, typed }: { passage: string; typed: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);

  const followCursor = useCallback(() => {
    const box = viewport.current;
    const current = cursor.current;
    if (!box || !current) return;
    const lineHeight = parseFloat(getComputedStyle(box).lineHeight);
    const line = Math.floor(current.offsetTop / lineHeight);
    box.scrollTop = Math.max(0, line - 1) * lineHeight;
  }, []);

  useLayoutEffect(followCursor, [followCursor, typed.length, passage]);
  useEffect(() => {
    const observer = new ResizeObserver(followCursor);
    observer.observe(viewport.current!);
    return () => observer.disconnect();
  }, [followCursor]);

  // Render runs of matching text together so each key updates only a few nodes.
  const runs = [];
  for (let start = 0; start < typed.length;) {
    const correct = typed[start] === passage[start];
    let end = start + 1;
    while (end < typed.length && (typed[end] === passage[end]) === correct) end++;
    runs.push(
      <span key={start} className={correct ? 'text-emerald-700' : 'text-red-700 bg-red-100 underline decoration-2 underline-offset-4'}>
        {passage.slice(start, end)}
      </span>
    );
    start = end;
  }

  return (
    <div ref={viewport} id="passage" className="relative overflow-hidden select-none whitespace-break-spaces break-words font-mono text-lg leading-9 h-[144px] sm:text-2xl sm:leading-[48px] sm:h-[192px] text-slate-500">
      {runs}
      <span ref={cursor} className="bg-indigo-100 text-indigo-800 shadow-[-2px_0_0_var(--ts-indigo)]">{passage[typed.length]}</span>
      {passage.slice(typed.length + 1)}
    </div>
  );
});
