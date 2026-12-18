import { strict as assert } from 'node:assert';
import { desktopInput, desktopRequest } from '../src/lib/device';
import { generatePassage } from '../src/lib/passages';
import { publicEvent } from '../src/lib/public-event';
import {
  liveMetrics, sameAttempt, verifyEdits, type AttemptStart, type AttemptSubmission, type Edit,
} from '../src/lib/attempt-integrity';
import type { ChampionshipEvent } from '../src/types';

const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';
const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130';
const desktop = (agent: string, hints = {}) => desktopRequest(new Headers({ 'user-agent': agent, ...hints }));
for (const agent of [mac, win, 'Mozilla/5.0 (X11; Linux x86_64) Firefox/130',
  'Mozilla/5.0 (Linux aarch64) Chrome/130']) {
  assert.ok(desktop(agent), agent);
}
for (const agent of ['', 'iPad', 'iPhone', 'Linux; Android 13', 'Windows NT 10.0; Xbox', 'X11; SmartTV']) {
  assert.equal(desktop(agent), false);
}
assert.equal(desktop(mac, { 'sec-ch-ua-mobile': '?1' }), false);
assert.equal(desktop(win, { 'sec-ch-ua-platform': '"Android"' }), false);
assert.equal(desktopInput(mac, 'MacIntel', 5, true), false); // iPad with trackpad
assert.equal(desktopInput(win, 'Win32', 10, false), false);
assert.equal(desktopInput(win, 'Win32', 10, true), true); // touchscreen laptop

const customSource = 'A short example chosen by the contest host.';
const issuedPassages = Array.from({ length: 600 }, (_, index) => {
  const reference = String(10000 + index);
  const issued = generatePassage(reference, index % 3 === 0 ? customSource : null);
  assert.match(issued, new RegExp(` opened project ${reference} to `));
  assert.match(issued, /^[\x20-\x7e]+$/);
  if (index % 3 === 0) assert.ok(issued.endsWith(customSource));
  return issued;
});
assert.equal(new Set(issuedPassages).size, issuedPassages.length);
const publicSnapshot = publicEvent({ id: 'event', passage: 'private qualifier', final_passage: 'private final' } as ChampionshipEvent);
assert.deepEqual(publicSnapshot, { id: 'event' });

const start: AttemptStart = {
  attemptId: 'a', participantId: 'p', sessionId: 's', eventId: 'e', round: 'QUALIFIER',
  leaderboardVersion: 3, roundStart: 'start', roundEnd: 'end', startedMs: 10000, durationMs: 5000,
};
const event = { id: 'e', start_time: 'start', end_time: 'end', leaderboard_version: 3 } as ChampionshipEvent;
const passage = 'Type one character at a time.';
const edits: Edit[] = [[100, 'wrong'], [200, 'backspace']];
for (let i = 0; i < passage.length; i++) edits.push([300 + i * 100, 'correct']);
const input: AttemptSubmission = { ...start, edits, typedText: passage, tabSwitches: 0, fullscreen: true };
assert.ok(sameAttempt(start, input, event));
for (const change of [{ attemptId: 'b' }, { sessionId: 'other' }, { participantId: 'other' },
  { eventId: 'other' }, { round: 'FINAL' as const }, { leaderboardVersion: 4 }]) {
  assert.ok(!sameAttempt(start, { ...input, ...change }, event));
}
assert.ok(!sameAttempt(start, input, { ...event, leaderboard_version: 4 }));
assert.ok(!sameAttempt(start, input, { ...event, start_time: 'restarted' }));

const verify = (changes: Partial<AttemptSubmission>, now = 14000) =>
  verifyEdits(start, { ...input, ...changes }, passage, now);
assert.throws(() => verify({ fullscreen: false }), /Fullscreen/);
assert.throws(() => verify({ fullscreen: undefined }), /Fullscreen/);
assert.throws(() => verify({ tabSwitches: 1 }), /Fullscreen/);
const result = verify({});
assert.equal(result.elapsedSeconds, 4);
assert.equal(result.totalKeystrokes, passage.length + 1);
assert.equal(result.incorrectKeystrokes, 1);
assert.equal(result.corrections, 1);
assert.equal(result.timeline.length, 4);
assert.equal(result.timeline[0].errors, 1);
const live = liveMetrics(start, edits.slice(0, 5), passage.length, 11000);
assert.equal(live.accuracy, 75);
assert.equal(live.wpm, 36);

const partial = { typedText: 'T', edits: edits.slice(0, 3) };
assert.throws(() => verify(partial, 14999));
assert.equal(verify(partial, 15420).elapsedSeconds, 5);
assert.throws(() => verify(partial, 20001));
assert.throws(() => verify({}, 10900)); // future edits
assert.throws(() => verify({ edits: [] }));
assert.throws(() => verify({ edits: [[100, 'correct']] }));
assert.throws(() => verify({ edits: edits.slice(1) })); // impossible backspace
assert.throws(() => verify({ typedText: passage.toLowerCase() }));
assert.throws(() => verify({ edits: edits.map(([, action]) => [100, action]) }), /quickly/);
assert.throws(() => verify({ edits: [[500, 'wrong'], ...edits.slice(1)] }));
assert.throws(() => verify({ edits: [...edits, [3500, 'backspace']] }));
assert.throws(() => verify({ edits: [[5000, 'correct']], typedText: 'T' }, 15000));
console.log('Device, attempt binding, reset, timing, edit replay and live score checks passed.');
