import { victoryInputSchema, type VictoryInput } from "./genetic";

// A replay is only evidence for the server. Never restore balances or unlocks from disk.
const lifetime = 86400000;
const prefix = (owner:string) => "bloom.replay.v1."+owner+".";
export function pending(owner:string) {
  const matches: VictoryInput[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix(owner))) continue;
      try {
        const item = JSON.parse(localStorage.getItem(key)!);
        const match = victoryInputSchema.parse(item.input);
        if (prefix(owner)+match.matchId !== key || !(item.until > Date.now())) throw Error();
        matches.push(match);
      } catch { localStorage.removeItem(key); }
    }
  } catch {}
  return matches;
}
export function replayQueue<T>(send:(input:VictoryInput)=>Promise<T>) {
  const active = new Map<string, Promise<T>>();
  function submit(owner:string, input:VictoryInput) {
    if (!owner || input.loss) return send(input);
    const key=prefix(owner)+input.matchId;
    const current=active.get(key);
    if(current)return current;
    try {
      if (!localStorage.getItem(key) && pending(owner).length < 8)
        localStorage.setItem(key, JSON.stringify({input,until:Date.now()+lifetime}));
    } catch {}
    const remove=()=>{try {localStorage.removeItem(key)} catch {}};
    const task=Promise.resolve().then(()=>send(input)).then(result=>{
      remove();
      return result;
    },error=>{
      if (navigator.onLine && !(error instanceof TypeError) && !/network|fetch|timeout|abort|connection|offline|502|503|504/i.test(String(error))) remove();
      throw error;
    }).finally(()=>active.delete(key));
    active.set(key,task);
    return task;
  }
  return submit;
}
