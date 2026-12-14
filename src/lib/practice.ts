import {
  analyzeTyping, calculateAccuracy, calculateWPM, diffKeystrokes, EMPTY_KEYSTROKE_STATS,
  type KeystrokeStats,
} from './utils/typing';

// Keep practice material separate from the qualifier and final passage pool.
const WORDS = `
  ocean morning light walk find small open field bright around start together water
  watch silent green wave wind river quick stone garden train build first near move
  read sound type time simple world learn jump things breeze next under always kind
  picture black warm pass north help paper book free quiet little people blue write
  high school across voice night keep shape after home turn grow music early road
  carry plant cloud rest orange today clear bird hold day piece change note reach
  beyond team paint smile every place wild window dream each forward desk chair
  minute map space library skill pencil lake view summer spring winter travel focus
  bring gentle answer laugh young short fresh cross line easy branch path left right
  circle mountain idea clean key step room story sky tree fast play sun rain friend
  once another way down city before work jacket detail shadow seed just box zone
  example puzzle fox zero extra quiz forest silver violet fire grass landing valley
  code laptop rhythm share search practice design test number thought solve future
`.trim().split(/\s+/);

const SENTENCES = [
  'The morning train slipped past the last few houses and crossed the river.',
  'We took the long way home, stopping for tea at a small shop by the lake.',
  'A tiny green light blinked twice, and the robot began to move.',
  'Can you spot the brightest star above the trees?',
  'By noon the whole class had built a bridge out of paper and string.',
  'On the far side of the park, a boy was teaching his dog to catch a ball.',
  'She opened a fresh notebook and wrote the date in blue ink.',
  'Five minutes before sunset, the clouds turned the colour of ripe mangoes.',
  'When the rain stopped, the streets filled with bicycles again.',
  'The best part of a quiet library is the sound of a page turning.',
  'Our first game had one level, two players and a very clever fox.',
  'What would you draw if you had an empty wall and a box of paints?',
  'The keyboard has a small bump on each of the F and J keys.',
  'Someone left a folded map inside the book about space travel.',
  'The last line of the poem made everyone in the room laugh.',
  'My cousin can play a whole song after hearing it just once.',
  'After three tries, the team finally got the kite into the air.',
  'We planted a seed in a jar so we could see the roots grow.',
  'A pair of bright yellow shoes sat beside the front door.',
  'A good question can turn a short walk into an afternoon of discovery.',
];

export type PracticeMode = 'Words' | 'Sentences';

export interface Practice {
  mode: PracticeMode;
  duration: number; // seconds, zero means endless
  phase: 'ready' | 'typing' | 'paused' | 'finished';
  startedAt: number;
  elapsedMs: number;
  passage: string;
  typed: string;
  stats: KeystrokeStats;
  archivedCorrect: number;
}

function freshText(mode: PracticeMode, previous = '') {
  const pool = [...(mode === 'Words' ? WORDS : SENTENCES)];
  let text = '';
  while (text.length < 480 && pool.length) {
    const index = Math.floor(Math.random() * pool.length);
    const [item] = pool.splice(index, 1);
    if (!text && (previous.startsWith(item + ' ') || previous.endsWith(' ' + item))) continue;
    text += (text ? ' ' : '') + item;
  }
  return text;
}

export function newPractice(mode: PracticeMode, duration: number, previous?: string): Practice {
  return {
    mode, duration, phase: 'ready', startedAt: 0, elapsedMs: 0,
    passage: freshText(mode, previous), typed: '', stats: EMPTY_KEYSTROKE_STATS, archivedCorrect: 0,
  };
}

// Use the same monotonic clock for edits and timer ticks, including after a pause.
export function advance(practice: Practice, now: number): Practice {
  if (practice.phase !== 'typing') return practice;
  const elapsedMs = now - practice.startedAt;
  if (practice.duration && elapsedMs >= practice.duration * 1000) {
    return { ...practice, elapsedMs: practice.duration * 1000, phase: 'finished' };
  }
  return { ...practice, elapsedMs };
}

export function edit(practice: Practice, value: string, now: number): Practice {
  if (practice.phase === 'paused' || practice.phase === 'finished' || value === practice.typed) return practice;
  const next: Practice = practice.phase === 'ready'
    ? { ...practice, phase: 'typing', startedAt: now }
    : advance(practice, now);
  if (next.phase === 'finished') return next;

  next.stats = diffKeystrokes(practice.typed, value, practice.passage, practice.stats);
  next.typed = value;

  // Bound the work per key even after hours of typing. Keep a few lines for backspacing.
  if (value.length > 640) {
    const cut = next.passage.lastIndexOf(' ', value.length - 240) + 1;
    next.archivedCorrect += analyzeTyping(next.passage, value.slice(0, cut)).correctCharacters;
    next.passage = next.passage.slice(cut);
    next.typed = value.slice(cut);
  }
  if (next.passage.length - next.typed.length < 320) {
    next.passage += ' ' + freshText(next.mode, next.passage);
  }
  return next;
}

export function practiceMetrics(practice: Practice) {
  const { totalKeystrokes, incorrectKeystrokes } = practice.stats;
  const correct = practice.archivedCorrect + analyzeTyping(practice.passage, practice.typed).correctCharacters;
  return {
    correct,
    wpm: calculateWPM(correct, Math.max(1, practice.elapsedMs / 1000)).display,
    accuracy: totalKeystrokes ? calculateAccuracy(totalKeystrokes - incorrectKeystrokes, totalKeystrokes) : 100,
  };
}
