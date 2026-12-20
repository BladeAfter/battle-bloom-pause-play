import type { World } from "./exploration.functions";

type Command = {
  op: string;
  req: string;
  n: number;
  stance: number;
  slot?: number | undefined;
  team: string[];
  id?: string | undefined;
  moves?: number[] | undefined;
  floor?: number | undefined;
};
type Rpc = (cmd: Command) => Promise<World>;

// Migration 0013 resolves "tower" immediately. Never send it on entry to that RPC.
// Recompute every legacy turn from the authenticated roster and the move list.
export async function towerCommand(cmd: Command, rpc: Rpc): Promise<World> {
  const { op, team, moves } = cmd;
  if (op !== "tower" && !(moves && (op === "strike" || op === "retreat"))) return rpc(cmd);

  const world = await rpc({ ...cmd, op: "read" });
  if ("duel" in world) {
    if (moves) throw Error("Tower version changed");
    return rpc(cmd);
  }
  if (op === "retreat") return world;
  const floor = op === "tower" ? cmd.n : cmd.floor;
  if (
    !floor ||
    floor > Math.min(world.peak + 1, world.rules.floors) ||
    world.buffs.length < Math.floor((floor - 1) / 5)
  )
    throw Error("Floor");
  const roster = world.plants.filter((p) => team.includes(p.id));
  if (
    !team.length ||
    roster.length !== team.length ||
    new Set(roster.map((p) => p.s)).size !== team.length ||
    world.runs.some((r) => r.team.some((id) => team.includes(id)))
  )
    throw Error("Team");
  const enemy =
    110 + floor * 5 + (floor === 100 ? 100 : floor % 25 === 0 ? 75 : floor % 10 === 0 ? 45 : 0);
  const power =
    roster.reduce((sum, p) => sum + p.power, 0) +
    Math.min(100, Math.floor(world.xp / 10)) +
    world.buffs.reduce((sum, b) => sum + (b === floor % 4 ? 17 : 6), 0);
  const id = op === "tower" ? cmd.req : cmd.id;
  if (!id || (op === "strike" && moves?.length !== cmd.n)) throw Error("Turn");
  const sequence = op === "tower" ? [] : [...moves!, cmd.stance];
  const fight: NonNullable<World["duel"]> = {
    id,
    floor,
    team,
    power,
    enemy,
    hp: power,
    foe: enemy,
    turn: 0,
    charge: 0,
    threat: floor % 4,
    move: 0,
    taken: 0,
    dealt: 0,
    heal: 0,
    xp: 0,
    state: "active",
    moves: sequence,
  };
  for (const move of sequence) {
    if (fight.state !== "active") throw Error("Finished");
    const counter = move === fight.threat;
    const damage =
      Math.floor(power / [7, 4, 5, 7][move]!) +
      (counter ? Math.floor(power / 12) : 0) +
      (fight.charge === 3 ? Math.floor(power / 4) : 0);
    // Keep the original minimum power requirement and give each enemy at least three phases.
    const cap = power + 55 < enemy ? Math.floor(enemy / 13) : Math.ceil(enemy / 3);
    fight.dealt = Math.min(fight.foe, cap, damage);
    fight.foe -= fight.dealt;
    fight.heal = move === 3 ? Math.min(power - fight.hp, Math.floor(power / 10)) : 0;
    fight.taken = fight.foe
      ? Math.min(
          fight.hp + fight.heal,
          Math.floor(enemy / 5 / (move === 0 ? 2 : 1) / (counter ? 2 : 1)),
        )
      : 0;
    fight.hp += fight.heal - fight.taken;
    fight.move = move;
    fight.turn++;
    fight.charge = fight.turn % 4;
    fight.threat = (floor + fight.turn + move) % 4;
    fight.state = !fight.foe ? "won" : !fight.hp || fight.turn === 12 ? "lost" : "active";
  }
  if (fight.state !== "won") return { ...world, duel: fight };
  const result = await rpc({ op: "tower", req: id, n: floor, team, stance: floor % 4 });
  if ("duel" in result || result.peak < floor) throw Error("Tower changed");
  fight.xp = Math.max(0, result.xp - world.xp);
  return { ...result, duel: fight };
}
