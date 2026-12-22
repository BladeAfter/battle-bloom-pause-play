// Public snapshot. Prices, time gates and credits are never submitted by the client.
export type Journey = {
  now: number;
  won: number;
  unlocked: number;
  done: boolean[];
  claimed: number[];
  scout: number | null;
  trained?: number | null;
  choices?: number[];
  substitute?: boolean;
  reminders: boolean;
  available: boolean;
  canNotify: boolean;
};
export type JourneyCommand = {
  op: "read" | "hatch" | "claim" | "enable" | "disable";
  day?: number | undefined;
  species?: 0 | 5 | undefined;
  language?: string | undefined;
};
export const growthTime = 4 * 60 * 60 * 1000;
export const journeySteps = [
  ["Vença a primeira fase", "Primeira evolução grátis", "play"],
  ["Evolua uma planta", "2 DNA", "evolve"],
  ["Colete uma expedição", "1 fragmento de Brasa", "lands"],
  ["Enfrente um chefe", "20 Bioenergia", "raid"],
  ["Lute na Arena", "Moldura Aurora", "arena"],
  ["Participe de uma colônia", "2 DNA", "clan"],
  ["Complete os seis objetivos", "Flor da Aurora", "journey"],
] as const;
export const nextGift = (s: Journey) =>
  s.done.findIndex((done, i) => done && i < s.unlocked && !s.claimed.includes(i + 1)) + 1;
