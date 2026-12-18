import type { ChampionshipEvent, PublicChampionshipEvent } from '../types';

export function publicEvent({ passage, final_passage, ...event }: ChampionshipEvent): PublicChampionshipEvent {
  return event;
}
