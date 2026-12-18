import { calculateAccuracy, calculateWPM, type TimelinePoint } from './utils/typing';
import type { ChampionshipEvent, RoundKind } from '../types';

export const SUBMISSION_GRACE_MS = 5000;
export type AttemptIdentity = {
  eventId: string;
  participantId: string;
  sessionId: string;
  round: RoundKind;
  leaderboardVersion: number;
};

export type AttemptStart = AttemptIdentity & {
  attemptId: string;
  roundStart: string | null;
  roundEnd: string | null;
  startedMs: number;
  durationMs: number;
};

// Only relative time and the action are sent. Erased characters are never sent.
// The server replays this stream, then discards it after deriving the metrics.
export type Edit = [ms: number, action: 'correct' | 'wrong' | 'backspace'];
export type AttemptTicket = AttemptIdentity & { attemptId: string };
export type AttemptProgress = AttemptTicket & { edits: Edit[] };
export type AttemptSubmission = AttemptProgress & {
  typedText: string;
  tabSwitches: number;
  fullscreen: boolean;
};

export function sameAttempt(start: AttemptStart, input: AttemptProgress, event: ChampionshipEvent) {
  const final = start.round === 'FINAL';
  return start.attemptId === input.attemptId &&
    start.eventId === input.eventId && start.eventId === event.id &&
    start.round === input.round && start.participantId === input.participantId &&
    start.sessionId === input.sessionId &&
    start.leaderboardVersion === input.leaderboardVersion &&
    start.leaderboardVersion === event.leaderboard_version &&
    start.roundStart === (final ? event.final_start_time : event.start_time) &&
    start.roundEnd === (final ? event.final_end_time : event.end_time);
}

export function verifyEdits(start: AttemptStart, input: AttemptSubmission, passage: string, now: number) {
  if (input.fullscreen !== true || input.tabSwitches !== 0) {
    throw new Error('Fullscreen was interrupted. This attempt cannot be scored.');
  }
  const { edits, typedText } = input;
  const age = now - start.startedMs;
  if (age < 0 || age > start.durationMs + SUBMISSION_GRACE_MS) {
    throw new Error('The attempt expired. Start a new test.');
  }
  if (typeof typedText !== 'string' || !typedText.length || typedText.length > passage.length) {
    throw new Error('No valid typing record. Please type the passage manually.');
  }
  // A partial passage must run to the server deadline. Network grace may
  // deliver the record late but never adds typing time or inflates WPM.
  if (typedText.length < passage.length && age < start.durationMs) {
    throw new Error('The test is still running.');
  }
  const elapsedMs = Math.min(start.durationMs, age);
  const { stack, correct, ...metrics } = replayEdits(start, edits, passage.length, elapsedMs);
  if (stack.length !== typedText.length || stack.some((ok, i) => ok !== (typedText[i] === passage[i]))) {
    throw new Error('The typing record does not match the submitted text. Start a new test.');
  }
  return {
    startedAt: new Date(start.startedMs).toISOString(),
    completedAt: new Date(start.startedMs + elapsedMs).toISOString(),
    ...metrics,
  };
}

// Live progress is provisional. Only the final submission can earn a rank.
export function liveMetrics(start: AttemptStart, edits: Edit[], passageLength: number, now: number) {
  const age = now - start.startedMs;
  if (age < 0 || age > start.durationMs) throw new Error('The attempt expired.');
  const result = replayEdits(start, edits, passageLength, age);
  return {
    wpm: calculateWPM(result.correct, result.elapsedSeconds).display,
    accuracy: calculateAccuracy(result.totalKeystrokes - result.incorrectKeystrokes, result.totalKeystrokes),
    progress: Math.round(result.stack.length / passageLength * 100),
  };
}

function replayEdits(start: AttemptStart, edits: Edit[], passageLength: number, elapsedMs: number) {
  if (!Array.isArray(edits) || !edits.length || edits.length > 15000) {
    throw new Error('No valid typing record. Please type the passage manually.');
  }
  const elapsedSeconds = Math.max(1, Math.round(elapsedMs / 10) / 100);
  const timeline: TimelinePoint[] = [];
  const stack: boolean[] = [];
  const insertions: number[] = [];
  let previous = -1, totalKeystrokes = 0, incorrectKeystrokes = 0, corrections = 0;
  let correct = 0, burst = 0, errors = 0;
  const recordSecond = () => {
    const t = timeline.length + 1;
    timeline.push({ t, wpm: calculateWPM(correct, Math.min(t, elapsedSeconds)).display, raw: burst * 12, errors });
    burst = errors = 0;
  };

  const invalid = 'The typing record does not match the submitted text. Start a new test.';
  for (let i = 0; i < edits.length; i++) {
    const edit = edits[i];
    if (!Array.isArray(edit) || edit.length !== 2 || stack.length === passageLength) throw new Error(invalid);
    const [ms, action] = edit;
    if (!Number.isInteger(ms) || ms < previous || ms >= start.durationMs || ms > elapsedMs + 20) throw new Error(invalid);
    previous = ms;
    while (ms >= (timeline.length + 1) * 1000) recordSecond();
    if (action === 'backspace') {
      if (!stack.length) throw new Error(invalid);
      if (stack.pop()) correct--;
      corrections++;
    } else if (action === 'correct' || action === 'wrong') {
      // Allow chords, timer rounding and holding Backspace. Limit insertions only.
      const n = insertions.length;
      if ((n >= 12 && ms - insertions[n - 12] < 200) || (n >= 36 && ms - insertions[n - 36] < 1000)) {
        throw new Error('Input arrived too quickly to verify. Type each character manually.');
      }
      insertions.push(ms);
      stack.push(action === 'correct');
      totalKeystrokes++;
      burst++;
      if (action === 'correct') correct++;
      else { incorrectKeystrokes++; errors++; }
    } else throw new Error(invalid);
  }
  while (timeline.length < Math.ceil(elapsedMs / 1000)) recordSecond();
  return { stack, correct, elapsedSeconds, totalKeystrokes, incorrectKeystrokes, corrections, timeline };
}
