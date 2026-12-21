import {expect,it,vi} from "vitest";
import {pending,replayQueue} from "../lib/pending-match";
const match={matchId:"9f88487a-f456-4b06-8813-697dbda566dc",deck:[0,1],actions:[],stage:0};
it("retains failed replays for the authenticated owner and coalesces retries",async()=>{
  await expect(replayQueue(async()=>{throw new TypeError("fetch")})("one",match)).rejects.toThrow();
  expect(pending("two")).toEqual([]);
  expect(pending("one")).toEqual([match]);
  const send=vi.fn(async()=>({duplicate:true}));
  const retry=replayQueue(send);
  await Promise.all([retry("one",match),retry("one",match)]);
  expect(send).toHaveBeenCalledTimes(1);
  expect(pending("one")).toEqual([]);
});
it("discards rejected matches",async()=>{
  await expect(replayQueue(async()=>{throw Error("invalid replay")})("one",match)).rejects.toThrow();
  expect(pending("one")).toEqual([]);
});
