'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import ArenaScreen from './ArenaScreen';
import { arenaFocused, enterArenaFullscreen, leaveArenaFullscreen, watchArena } from '@/lib/arena-fullscreen';
import ManualTypingField from '@/components/ManualTypingField';
import type { Edit, AttemptProgress, AttemptSubmission, AttemptTicket } from '@/lib/attempt-integrity';
import { ChampionshipEvent, Participant, TypingAttempt, RoundKind } from '@/types';
import {
  computeAttemptMetrics,
  diffKeystrokes,
  EMPTY_KEYSTROKE_STATS,
  KeystrokeStats,
} from '@/lib/utils/typing';
import { formatDuration } from '@/lib/utils/timer';
import ResultCard from './ResultCard';
import { Play, Timer, Target, Flame, AlertCircle, ShieldAlert, Sparkles } from 'lucide-react';

type ArenaRun = { ticket?: AttemptTicket; stopWatching: () => void };

function sendForfeit(ticket: AttemptTicket) {
  // A server reservation already consumes the attempt even if this last
  // request is lost when the browser closes.
  void fetch('/api/attempts/forfeit', {
    method: 'POST', keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...ticket, tabSwitches: document.hidden ? 1 : 0 }),
  }).catch(() => {});
}

interface TypingInterfaceProps {
  event: ChampionshipEvent;
  participant: Participant;
  serverOffsetMs: number;
  onAttemptSubmitted?: () => void;
  /** QUALIFIER (default) or FINAL: picks the round window, attempt quota and submission tag. */
  round?: RoundKind;
}

export default function TypingInterface({
  event,
  participant,
  serverOffsetMs,
  onAttemptSubmitted,
  round = 'QUALIFIER',
}: TypingInterfaceProps) {
  const [gameState, setGameState] = useState<'READY' | 'STARTING' | 'TYPING' | 'SUBMITTING' | 'RESULT'>('READY');
  const [input, setInput] = useState<string>('');
  const [keystrokeStats, setKeystrokeStats] = useState<KeystrokeStats>(EMPTY_KEYSTROKE_STATS);
  const [timeRemaining, setTimeRemaining] = useState<number>(event.test_duration || 60);
  const [attemptResult, setAttemptResult] = useState<{
    attempt: TypingAttempt;
    isPersonalBest: boolean;
    personalBestWpm: number;
    leaderboardRank: number;
  } | null>(null);
  const [userAttemptsCount, setUserAttemptsCount] = useState<number>(0);
  const [pasteWarning, setPasteWarning] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Precision Timing & State Refs (immune to re-render cycles and keystroke churn)
  const startTimeRef = useRef<number>(0);
  const deadlineRef = useRef<number>(0);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const latestInputRef = useRef<string>('');
  const keystrokeStatsRef = useRef<KeystrokeStats>(EMPTY_KEYSTROKE_STATS);
  const isSubmittingRef = useRef<boolean>(false);
  const activeRun = useRef<ArenaRun | null>(null);
  const edits = useRef<Edit[]>([]);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const textDisplayRef = useRef<HTMLDivElement>(null);
  const finishAttemptRef = useRef<() => void>(() => {});

  // Each round has its own passage; the final's is set when the host starts it
  const passage =
    (round === 'FINAL' ? event.final_passage || event.passage : event.passage) || 'Loading the official passage...';

  // Fetch participant's historical attempt count
  const fetchUserAttempts = useCallback(async () => {
    try {
      const res = await fetch(`/api/participants?participantId=${encodeURIComponent(participant.id)}&round=${round}`);
      const data = await res.json();
      if (data.success) setUserAttemptsCount(data.attemptsCount);
    } catch (e) {
      // silent fallback
    }
  }, [participant.id, round]);

  useEffect(() => {
    fetchUserAttempts();
  }, [fetchUserAttempts]);

  const isMaxAttemptsReached = Boolean(
    event.max_attempts && userAttemptsCount >= event.max_attempts
  );

  // Maximum allowed test duration taking into account event end time (Requirement 13)
  const calculateEffectiveTestDuration = () => {
    const baseDuration = event.test_duration || 60;
    const windowEnd = round === 'FINAL' ? event.final_end_time : event.end_time;
    if (!windowEnd) return baseDuration;

    const nowServer = Date.now() + serverOffsetMs;
    const endServer = new Date(windowEnd).getTime();
    const remainingEventSecs = Math.max(0, Math.floor((endServer - nowServer) / 1000));

    return Math.min(baseDuration, remainingEventSecs);
  };

  const releaseRun = useCallback((forfeit: boolean) => {
    const run = activeRun.current;
    if (!run) return;
    activeRun.current = null;
    run.stopWatching();
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (forfeit && run.ticket) sendForfeit(run.ticket);
    leaveArenaFullscreen();
  }, []);

  useEffect(() => () => releaseRun(true), [releaseRun]);

  const forfeit = useCallback(() => {
    if (!activeRun.current) return;
    const started = !!activeRun.current.ticket;
    releaseRun(true);
    isSubmittingRef.current = true;
    setGameState('READY');
    setErrorMessage(started
      ? 'Attempt forfeited. One attempt was used and no leaderboard score was recorded.'
      : 'Fullscreen was interrupted during setup. Check your remaining attempts before starting again.');
    fetchUserAttempts();
  }, [releaseRun, fetchUserAttempts]);

  const finishAttempt = useCallback(async () => {
    const ticket = activeRun.current?.ticket;
    if (isSubmittingRef.current || !ticket) return;
    if (!arenaFocused()) return forfeit();
    isSubmittingRef.current = true;
    // Stop monitoring before exiting fullscreen for a normal submission.
    releaseRun(false);

    setGameState('SUBMITTING');

    const payload: AttemptSubmission = {
      ...ticket, edits: edits.current, fullscreen: true, tabSwitches: 0,
      typedText: latestInputRef.current,
    };

    try {
      const res = await fetch('/api/attempts/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to record attempt');
      }

      if (data.attemptsUsed !== undefined) {
        setUserAttemptsCount(data.attemptsUsed);
      } else {
        setUserAttemptsCount((prev) => prev + 1);
      }

      setAttemptResult({
        attempt: data.attempt,
        isPersonalBest: data.isPersonalBest,
        personalBestWpm: data.personalBestWpm,
        leaderboardRank: data.leaderboardRank,
      });
      setGameState('RESULT');
      if (onAttemptSubmitted) onAttemptSubmitted();
    } catch (err: any) {
      setErrorMessage(err.message || 'Submission error');
      setGameState('READY');
      fetchUserAttempts();
    }
  }, [forfeit, releaseRun, onAttemptSubmitted, fetchUserAttempts]);

  // Keep finishAttemptRef always pointing to current finishAttempt
  useEffect(() => {
    finishAttemptRef.current = finishAttempt;
  }, [finishAttempt]);

  // Start Test Action
  const handleStartTest = async () => {
    if (activeRun.current || (gameState !== 'READY' && gameState !== 'RESULT')) return;
    const run: ArenaRun = { stopWatching: () => {} };
    activeRun.current = run;
    setGameState('STARTING');
    setErrorMessage(null);
    let durationMs: number;
    try {
      const entered = await enterArenaFullscreen();
      if (activeRun.current !== run) {
        if (!activeRun.current) leaveArenaFullscreen();
        return;
      }
      if (!entered || !arenaFocused() || typeof HTMLDialogElement === 'undefined' ||
          !HTMLDialogElement.prototype.showModal) {
        throw new Error('Fullscreen is required. Allow fullscreen in a supported browser and try again. No attempt was used.');
      }
      run.stopWatching = watchArena(forfeit);
      const identity = {
        eventId: event.id, leaderboardVersion: event.leaderboard_version, round,
        participantId: participant.id, sessionId: participant.session_id,
      };
      const res = await fetch('/api/attempts/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...identity, fullscreen: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Cannot start test.');
      run.ticket = { ...identity, attemptId: data.attemptId };
      if (activeRun.current !== run) {
        sendForfeit(run.ticket);
        fetchUserAttempts();
        return;
      }
      if (!arenaFocused()) return forfeit();
      durationMs = data.durationMs;
      setUserAttemptsCount(data.attemptsUsed);
    } catch (err: any) {
      if (activeRun.current !== run) return;
      releaseRun(true);
      setErrorMessage(err.message || 'Cannot start test.');
      setGameState('READY');
      fetchUserAttempts();
      return;
    }

    isSubmittingRef.current = false;
    latestInputRef.current = '';
    keystrokeStatsRef.current = EMPTY_KEYSTROKE_STATS;
    setKeystrokeStats(EMPTY_KEYSTROKE_STATS);
    edits.current = [];
    setInput('');
    setTimeRemaining(Math.ceil(durationMs / 1000));
    startTimeRef.current = performance.now();
    deadlineRef.current = startTimeRef.current + durationMs;
    setGameState('TYPING');
    setPasteWarning(null);
  };

  // Use monotonic time so changing the system clock cannot extend a test.
  // NOTE: This effect depends ONLY on gameState. It does NOT depend on 'input' state,
  // preventing the timer from pausing or resetting on keystrokes!
  useEffect(() => {
    if (gameState !== 'TYPING') {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      return;
    }

    inputRef.current?.focus();
    const tick = () => {
      if (!arenaFocused()) return forfeit();
      const now = performance.now();
      const remainingMs = deadlineRef.current - now;
      const remainingSecs = Math.max(0, Math.ceil(remainingMs / 1000));

      setTimeRemaining(remainingSecs);

      if (remainingMs <= 0) {
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        finishAttemptRef.current();
      }
    };

    // Immediate initial sync tick
    tick();

    // Check the deadline independently of keyboard events.
    timerIntervalRef.current = setInterval(tick, 200);

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [gameState, forfeit]);

  // Grand Final: push live progress once a second while typing
  useEffect(() => {
    if (round !== 'FINAL' || gameState !== 'TYPING') return;
    const tick = () => {
      const ticket = activeRun.current?.ticket;
      if (!ticket || isSubmittingRef.current || !edits.current.length || performance.now() >= deadlineRef.current - 250) return;
      fetch('/api/attempts/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...ticket, edits: edits.current } satisfies AttemptProgress),
      }).catch(() => { /* Live updates are best effort. */ });
    };
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [round, gameState]);

  // Anti-Cheat: Passage Copy Interception
  const handleCopyPassage = (e: React.ClipboardEvent) => {
    e.preventDefault();
    setPasteWarning('⚠️ Copying the championship passage is prohibited.');
    setTimeout(() => setPasteWarning(null), 3000);
  };

  const handleEdit = (value: string) => {
    if (gameState !== 'TYPING' || isSubmittingRef.current || value.length > passage.length) return;
    const now = performance.now();
    if (!arenaFocused()) return forfeit();
    if (now >= deadlineRef.current) return finishAttemptRef.current();
    const action = value.length < latestInputRef.current.length ? 'backspace'
      : value[value.length - 1] === passage[value.length - 1] ? 'correct' : 'wrong';
    edits.current.push([Math.floor(now - startTimeRef.current), action]);
    setPasteWarning(null);

    // Keystroke accounting: every new character is a keystroke, every character that
    // differs from the passage is a mistype, every removed character is a correction.
    // Backspacing never undoes a mistype (keystroke-based accuracy).
    const nextStats = diffKeystrokes(latestInputRef.current, value, passage, keystrokeStatsRef.current);
    keystrokeStatsRef.current = nextStats;
    setKeystrokeStats(nextStats);

    latestInputRef.current = value;
    setInput(value);

    // Scroll only the passage, and only when the cursor leaves its visible area.
    if (textDisplayRef.current) {
      const panel = textDisplayRef.current;
      const cursor = panel.querySelector<HTMLElement>('.active-char');
      if (cursor && (cursor.offsetTop < panel.scrollTop || cursor.offsetTop + cursor.offsetHeight > panel.scrollTop + panel.clientHeight)) {
        panel.scrollTop = cursor.offsetTop - panel.clientHeight / 2;
      }
    }

    // If passage completely typed before timer expires, finish attempt
    if (value.length === passage.length) {
      finishAttemptRef.current();
    }
  };

  // Live Stats calculations (same formula the server applies on submit)
  const effectiveElapsed = startTimeRef.current
    ? Math.max(1, (performance.now() - startTimeRef.current) / 1000)
    : Math.max(1, (event.test_duration || 60) - timeRemaining);
  const liveMetrics = computeAttemptMetrics({
    passage,
    typedText: input,
    elapsedSeconds: effectiveElapsed,
    ...keystrokeStats,
  });
  const liveAcc = liveMetrics.accuracy;
  const liveWpm = liveMetrics.wpmDisplay;

  // Render Ready State
  if (gameState === 'READY') {
    const maxSecs = calculateEffectiveTestDuration();

    return (
      <div className="w-full max-w-3xl mx-auto rounded-3xl p-10 glass-panel border border-slate-200 text-center animate-fade-in shadow-card">
        <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 mx-auto mb-5 shadow-glow-indigo">
          <Flame className="w-8 h-8" />
        </div>

        {round === 'FINAL' && <span className="ts-eyebrow block mb-2">Grand Final round</span>}
        <h2 className="text-3xl font-extrabold text-slate-900 mb-2 tracking-tight">Ready?</h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto mb-4">
          The test lasts exactly <strong className="text-slate-900">{event.test_duration || 60} seconds</strong>. {round === 'FINAL' ? 'Every finalist types the same passage; spectators watch your progress live.' : 'All students receive the identical passage.'} Minimum <strong className="text-indigo-700">{event.minimum_accuracy || 85}% accuracy</strong> required to qualify.
        </p>
        <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
          WPM counts correct characters only (5 characters = 1 word). Accuracy is measured per keystroke:
          every wrong key press counts, even if you backspace and fix it.
        </p>

        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs font-mono text-slate-600 mb-6">
          <span>
            {event.max_attempts
              ? `Attempts used: ${userAttemptsCount} of ${event.max_attempts}`
              : `Attempts taken: ${userAttemptsCount} (Unlimited)`}
          </span>
        </div>

        {maxSecs < (event.test_duration || 60) && (
          <div className="mb-6 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 text-xs inline-flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Event ending soon! This attempt is capped at {maxSecs} seconds.</span>
          </div>
        )}

        {isMaxAttemptsReached && (
          <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>You have used all {event.max_attempts} attempts for this round.</span>
          </div>
        )}

        <div className="mx-auto mb-5 max-w-lg rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-4 text-left text-sm text-indigo-800">
          <p className="flex items-center gap-2 font-bold"><ShieldAlert size={17} aria-hidden /> Fullscreen required</p>
          <p className="mt-1 leading-relaxed">
            Keep this window active until the timer ends. If it loses focus, exits fullscreen, or reloads,
            you use one attempt and earn no leaderboard score.
          </p>
        </div>
        {errorMessage && <p role="alert" className="mb-4 text-sm text-red-700">{errorMessage}</p>}
        <button
          onClick={handleStartTest}
          disabled={maxSecs <= 0 || isMaxAttemptsReached}
          className="px-10 py-4 rounded-xl font-black text-white bg-indigo-700 hover:bg-indigo-800 transition-all duration-200 shadow-glow-indigo flex items-center justify-center space-x-2.5 mx-auto text-base disabled:opacity-40 group"
        >
          <Play className="w-5 h-5 fill-white group-hover:scale-110 transition-transform" />
          <span>{isMaxAttemptsReached ? 'No attempts left' : 'Start fullscreen test'}</span>
        </button>

        <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-center space-x-6 text-xs text-slate-500 font-mono">
          <span>Keystrokes tracked</span>
          <span>·</span>
          <span>Paste blocked</span>
          <span>·</span>
          <span>Server verified</span>
        </div>
      </div>
    );
  }

  // Render Result State
  if (gameState === 'RESULT' && attemptResult) {
    const isNowMaxReached = Boolean(event.max_attempts && userAttemptsCount >= event.max_attempts);

    return (
      <ResultCard
        attempt={attemptResult.attempt}
        isPersonalBest={attemptResult.isPersonalBest}
        personalBestWpm={attemptResult.personalBestWpm}
        leaderboardRank={attemptResult.leaderboardRank}
        onTryAgain={handleStartTest}
        canTryAgain={calculateEffectiveTestDuration() > 0 && !isNowMaxReached}
        minimumAccuracy={event.minimum_accuracy || 85}
        attemptsUsed={userAttemptsCount}
        maxAttempts={event.max_attempts}
      />
    );
  }

  // Render Submitting / Processing State
  if (gameState === 'STARTING' || gameState === 'SUBMITTING') {
    return (
      <div className="w-full max-w-xl mx-auto rounded-3xl p-12 glass-panel border border-slate-200 text-center animate-fade-in">
        <div className="w-12 h-12 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto mb-4" />
        <h3 className="text-xl font-bold text-slate-900 mb-1">{gameState === 'STARTING' ? 'Starting your test…' : 'Scoring your attempt…'}</h3>
        <p className="text-xs text-slate-500">Checking the contest session</p>
      </div>
    );
  }

  // Render Active Typing State
  return (
    <ArenaScreen onLeave={forfeit}>
      <div className="space-y-4">
        {/* Live Metrics HUD */}
        <div className="grid grid-cols-4 gap-3 p-4 rounded-2xl glass-panel border border-slate-200">
          <div className="flex items-center space-x-3 px-3 py-1.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
              <Timer className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Time Left</div>
              <div
                className={`text-xl font-black font-mono tracking-tight ${
                  timeRemaining <= 10 ? 'text-red-600 animate-pulse' : 'text-slate-900'
                }`}
              >
                {formatDuration(timeRemaining)}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3 px-3 py-1.5 border-l border-slate-200">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Live WPM</div>
              <div className="text-xl font-black font-mono text-slate-900 tracking-tight">{liveWpm}</div>
            </div>
          </div>

          <div className="flex items-center space-x-3 px-3 py-1.5 border-l border-slate-200">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Accuracy</div>
              <div
                className={`text-xl font-black font-mono tracking-tight ${
                  liveAcc >= (event.minimum_accuracy || 85) ? 'text-slate-900' : 'text-red-600'
                }`}
              >
                {keystrokeStats.totalKeystrokes === 0 ? '100' : liveAcc}%
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3 px-3 py-1.5 border-l border-slate-200">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Progress</div>
              <div className="text-xl font-black font-mono text-slate-900 tracking-tight">
                {Math.min(100, Math.round((input.length / passage.length) * 100))}%
              </div>
            </div>
          </div>
        </div>

        {/* Paste / Anti-Cheat Warning Banner */}
        {pasteWarning && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center space-x-2 animate-fade-in shadow-lg">
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-600" />
            <span className="font-medium">{pasteWarning}</span>
          </div>
        )}

        {/* Passage Display Arena */}
        <div
          ref={textDisplayRef}
          onCopy={handleCopyPassage}
          onClick={() => inputRef.current?.focus()}
          className="arena-passage relative overflow-y-auto p-7 rounded-2xl glass-panel border border-slate-200 cursor-text select-none text-lg sm:text-xl leading-relaxed tracking-wide font-mono transition-all"
        >
          {passage.split('').map((char, index) => {
            let charClass = 'text-slate-500'; // Default untyped
            const isTyped = index < input.length;
            const isCurrent = index === input.length;

            if (isTyped) {
              const isCorrect = input[index] === char;
              charClass = isCorrect ? 'text-emerald-700 font-medium' : 'text-red-600 bg-red-100 underline';
            }

            return (
              <span
                key={index}
                className={`${charClass} ${isCurrent ? 'active-char relative bg-indigo-100 text-indigo-700 border-b-2 border-indigo-600 font-bold' : ''}`}
              >
                {char}
              </span>
            );
          })}
        </div>

        {/* The typing field only accepts keyboard edits. */}
        <div className="relative">
          <ManualTypingField
            ref={inputRef}
            aria-label="Type the contest passage"
            value={input}
            onEdit={handleEdit}
            onBlocked={() => setPasteWarning('Use your keyboard to type one character at a time. Pasting and dropping text are blocked.')}
            placeholder="Start typing the passage here..."
            rows={2}
            className="w-full px-5 py-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-base placeholder-slate-400 focus:outline-none focus:border-indigo-600 transition-colors resize-none shadow-inner"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono mt-1 px-1">
            <span>Leaving fullscreen forfeits this attempt</span>
            <span>
              Raw {liveMetrics.rawWpm.toFixed(0)} WPM •{' '}
              <span className={keystrokeStats.incorrectKeystrokes > 0 ? 'text-red-600' : ''}>
                {keystrokeStats.incorrectKeystrokes} mistypes
              </span>{' '}
              • {keystrokeStats.corrections} corrected • {input.length} / {passage.length}
            </span>
          </div>
        </div>
      </div>
    </ArenaScreen>
  );
}
