import { strict as assert } from 'node:assert';
import { advance, edit, newPractice, practiceMetrics } from '../src/lib/practice';
import { computeAttemptMetrics } from '../src/lib/utils/typing';

// The clock starts with the first key. Even if no tick has fired, a late key cannot count.
const ready = newPractice('Sentences', 30);
assert.equal(advance(ready, 90_000).elapsedMs, 0);
const started = edit(ready, ready.passage[0], 90_000);
assert.equal(advance(started, 119_999).phase, 'typing');
const expired = edit(started, ready.passage.slice(0, 2), 120_000);
assert.equal(expired.phase, 'finished');
assert.equal(expired.elapsedMs, 30_000);
assert.equal(practiceMetrics(expired).correct, 1);
assert.deepEqual(advance(started, 125_000), expired);
assert.equal(edit(expired, '', 130_000), expired);

for (const mode of ['Words', 'Sentences'] as const) {
  let session = newPractice(mode, 0);
  let target = '';
  let typed = '';
  let corrections = 0;
  let mistypes = 0;
  // Over an hour of simulated typing, with corrected and uncorrected errors.
  for (let i = 0; i < 20_000; i++) {
    const char = session.passage[session.typed.length];
    assert.ok(char, 'ran out of practice text');
    target += char;
    const wrong = i % 11 === 0;
    if (wrong) mistypes++;
    session = edit(session, session.typed + (wrong ? '#' : char), i * 200);
    if (wrong && i % 2 === 0) {
      session = edit(session, session.typed.slice(0, -1), i * 200 + 50);
      session = edit(session, session.typed + char, i * 200 + 100);
      corrections++;
    }
    typed += session.typed.slice(-1);
    assert.ok(session.passage.length < 1600, 'the practice buffer keeps growing');
  }
  const expected = computeAttemptMetrics({
    passage: target, typedText: typed, elapsedSeconds: session.elapsedMs / 1000,
    totalKeystrokes: typed.length + corrections, incorrectKeystrokes: mistypes, corrections,
  });
  assert.equal(session.phase, 'typing');
  assert.equal(session.stats.corrections, corrections);
  assert.equal(session.stats.incorrectKeystrokes, mistypes);
  assert.deepEqual(practiceMetrics(session), {
    accuracy: expected.accuracy, correct: expected.correctCharacters, wpm: expected.wpmDisplay,
  });
  const paused = { ...session, phase: 'paused' as const };
  assert.equal(advance(paused, 9_000_000), paused);
  assert.equal(edit(paused, '', 9_000_000), paused);

  const fresh = newPractice(mode, 0, session.passage);
  assert.notEqual(fresh.passage, session.passage);
  assert.equal(fresh.stats.totalKeystrokes, 0);
  assert.equal(fresh.phase, 'ready');
}

console.log('Practice timing, long sessions, corrections and scoring passed.');
