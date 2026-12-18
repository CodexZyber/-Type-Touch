import { randomInt } from 'node:crypto';

const teams = ['The library team', 'A student group', 'The design class', 'The science club'];
const projects = [
  'catalog a collection of old photographs',
  'map the paths around the school',
  'build a guide to local wildlife',
  'track repairs in a busy workshop',
  'organize supplies for a weekend fair',
  'record readings from several weather stations',
  'plan routes for a fleet of delivery bikes',
  'make an index for a small museum',
];
const starts = [
  'They drew a simple diagram on paper and checked that everyone understood the plan.',
  'They began with a short list of tasks and took turns trying the first version.',
  'They set up a small trial so they could spot mistakes before the project grew.',
  'They saved a copy of the first version so later changes would be easy to compare.',
];
const findings = [
  'During the first trial, an extra step made the work slower than anyone had expected.',
  'The work went smoothly at first, but an unclear label confused several people.',
  'Some entries were easy to check, while others needed a second look before they could be trusted.',
  'A quiet stretch in the afternoon gave the team time to look closely at a few unusual results.',
];
const responses = [
  'The group made one small change, repeated the trial, and wrote down what improved.',
  'They compared two examples side by side and kept notes on the choices that saved time.',
  'Each person suggested one improvement, and the group tested the simplest idea first.',
  'They asked a new volunteer to try the next version and watched where the instructions caused trouble.',
];
const endings = [
  'By the end of the week, a new volunteer could step in and pick up where the group had left off.',
  'The notes from that afternoon later helped another team solve a similar problem in half the time.',
  'They shared what they had learned at the next meeting and left enough detail for others to check their work.',
  'At the next meeting, the group could explain the final choices and show the evidence behind each one.',
];

const choose = (entries: readonly string[]) => entries[randomInt(entries.length)];

/** The unique reference makes the full paragraph distinct even if choices or custom text repeat. */
export function generatePassage(reference: string, custom?: string | null): string {
  const opening = `${choose(teams)} opened project ${reference} to ${choose(projects)}.`;
  const source = custom?.trim();
  if (source) return `${opening} ${source.replace(/\s+/g, ' ')}`;

  return [opening, choose(starts), choose(findings), choose(responses), choose(endings)].join(' ');
}
