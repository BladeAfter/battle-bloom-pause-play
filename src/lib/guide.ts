import { z } from "zod";
export const path = [
  ["origin", "awaken"],
  ["companions", "inspect"],
  ["energy", "charge"],
  ["lotus", "root"],
  ["ember", "ignite"],
  ["tempo", "accelerate"],
  ["pulse", "defend"],
  ["growth", "upgrade"],
  ["genes", "splice"],
  ["summon", "reveal"],
  ["world", "visit"],
  ["graduation", "accept"],
] as const;
export const topics = [
  "map",
  "lands",
  "tower",
  "raid",
  "garden",
  "arena",
  "clan",
  "archive",
  "patrol",
  "missions",
  "wallet",
  "lab",
  "shop",
  "evolution",
  "resources",
  "battle",
  "checkin",
] as const;
export const eventSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("step"),
    at: z
      .number()
      .int()
      .min(0)
      .max(path.length - 1),
    event: z.string().max(24),
    value: z.number().int().min(0).max(100).optional(),
  }),
  z.object({ op: z.literal("context"), topic: z.enum(topics) }),
  z.object({ op: z.enum(["skip", "pause", "resume"]) }),
]);
export type GuideEvent = z.infer<typeof eventSchema>;
export type Guide = {
  version: number;
  enrolled: boolean;
  at: number;
  done: string[];
  seen: string[];
  skipped: boolean;
  paused: boolean;
  finished: boolean;
  claimed: boolean;
  updated: number;
  started: number;
  times: number[];
};
export function initialGuide(newcomer: boolean, now = Date.now()): Guide {
  return {
    version: 1,
    enrolled: newcomer,
    at: 0,
    done: [],
    seen: [],
    skipped: !newcomer,
    paused: false,
    finished: false,
    claimed: false,
    updated: now,
    started: now,
    times: [],
  };
}
export function transition(state: Guide, action: GuideEvent, now: number): Guide {
  const s = { ...state, updated: now };
  if (action.op === "context") {
    if (state.seen.includes(action.topic)) return state;
    return { ...s, seen: [...s.seen, action.topic] };
  }
  if (state.finished) return state;
  if (action.op === "step") {
    if (action.at < state.at) return state;
    const step = path[state.at];
    if (
      !step ||
      action.at !== state.at ||
      step[1] !== action.event ||
      state.paused ||
      state.skipped
    )
      throw Error("Guide sequence");
    const values: Record<string, number[]> = {
      inspect: [0, 5],
      root: [0],
      ignite: [2],
      accelerate: [2],
      defend: [2],
      upgrade: [1],
      splice: [0, 1, 2, 3, 4, 5],
      reveal: [1, 5],
      visit: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    };
    if (values[action.event] && !values[action.event]!.includes(action.value ?? -1))
      throw Error("Guide target");
    const finished = state.at === path.length - 1;
    return {
      ...s,
      at: state.at + 1,
      done: [...state.done, step[0]],
      times: [...state.times, Math.max(0, Math.min(now - state.updated, 300000))],
      finished,
      claimed: finished,
    };
  }
  return {
    ...s,
    enrolled: state.enrolled || action.op === "resume",
    paused: action.op === "pause",
    skipped: action.op === "skip",
  };
}
