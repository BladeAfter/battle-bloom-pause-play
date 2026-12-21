import { describe, it, expect, vi } from "vitest";
import { path, topics, initialGuide, transition, eventSchema } from "../lib/guide";
const auth = vi.hoisted(() => ({ getUserById: vi.fn(), updateUserById: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { auth: { admin: auth } },
}));
import { verifyPractice, guardianState } from "../lib/guide.server";
describe("Lyra", () => {
  it("keeps veterans out and supports interruption across sessions", () => {
    expect(initialGuide(false).skipped).toBe(true);
    const first = initialGuide(true, 0);
    const s = transition(first, { op: "step", at: 0, event: "awaken" }, 300);
    for (const op of ["skip", "pause"] as const) {
      const paused = transition(s, { op }, 400);
      expect(() =>
        transition(paused, { op: "step", at: 1, event: "inspect", value: 5 }, 500),
      ).toThrow();
      expect(transition(structuredClone(paused), { op: "resume" }, 600).at).toBe(1);
    }
  });
  it("rejects invalid actions, premature rewards and unexpected targets", () => {
    const s = initialGuide(true);
    expect(() => transition(s, { op: "step", at: 11, event: "accept" }, 1)).toThrow();
    expect(() =>
      transition({ ...s, at: 1 }, { op: "step", at: 1, event: "inspect", value: 9 }, 1),
    ).toThrow();
    expect(eventSchema.safeParse({ op: "context", topic: "fake" }).success).toBe(false);
  });
  it("replays the actual game for the guided actions", () => {
    for (const e of ["root", "ignite", "defend"]) verifyPractice(e);
  });
  it("grants one insignia despite retries and repeated lessons", () => {
    let s = initialGuide(true, 0);
    for (const [at, [, event]] of path.entries()) {
      const a = {
        op: "step" as const,
        at,
        event,
        value: [0, 5, 0, 0, 2, 2, 2, 1, 3, 5, 0, 0][at]!,
      };
      s = transition(s, a, at * 100);
      expect(transition(s, a, 999)).toBe(s);
      expect(s.claimed).toBe(at === 11);
    }
    expect(s.times).toHaveLength(path.length);
    for (const topic of topics) {
      const a = { op: "context" as const, topic };
      s = transition(s, a, 1234);
      expect(transition(s, a, 1235)).toBe(s);
    }
    expect(s.seen).toEqual(topics);
    expect(transition(s, { op: "resume" }, 2000)).toBe(s);
  });
});

it("recovers a committed step after a stale device write, with no duplicate award", async () => {
  const meta: Record<string, unknown> = {};
  auth.getUserById.mockImplementation(async () => ({
    data: { user: { app_metadata: structuredClone(meta) } },
  }));
  auth.updateUserById.mockImplementation(
    async (_uid: string, patch: { app_metadata: Record<string, unknown> }) => {
      Object.assign(meta, patch.app_metadata);
      return { error: null };
    },
  );
  const start = await guardianState("player", true);
  const action = { op: "step", at: 0, event: "awaken" } as const;
  await guardianState("player", false, action);
  meta["guardian_v1"] = start;
  const restored = await guardianState("player", false, action);
  expect(restored.at).toBe(1);
  expect(restored.done).toEqual(["origin"]);
  expect(auth.updateUserById).toHaveBeenCalledTimes(2);
  auth.getUserById.mockResolvedValueOnce({ error: new Error("offline") });
  await expect(guardianState("player", false)).rejects.toThrow("Guide unavailable");
  expect((await guardianState("player", false)).at).toBe(1);
});
