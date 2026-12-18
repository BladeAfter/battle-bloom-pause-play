import { test } from "node:test";
import assert from "node:assert/strict";
import { Address, beginCell } from "@ton/ton";
import { orderTag, matchesTransfer } from "./testnet-reconcile.mjs";
test("binds Jetton transfer to order, amount and derived wallets", async () => {
  assert.equal(await orderTag("test"),2171358332090393188n);
  const [source, dest, sender] = [1, 2, 3].map((i) => new Address(0, Buffer.alloc(32, i)));
  const order = {
    id: crypto.randomUUID(),
    jettonUnits: "1000000000",
    created_at: new Date(Date.now() - 600000).toISOString(),
  };
  const tx = {
    now: Math.floor(Date.now() / 1000) - 240,
    endStatus: "active",
    description: {
      type: "generic",
      actionPhase: { success: true, resultCode: 0 },
      computePhase: { type: "vm", success: true, exitCode: 0 },
    },
    inMessage: {
      info: { type: "internal", src: source, dest },
      body: beginCell()
        .storeUint(0x178d4519, 32)
        .storeUint(await orderTag(order.id), 64)
        .storeCoins(1000000000n)
        .storeAddress(sender)
        .endCell(),
    },
  };
  assert(await matchesTransfer(tx, order, source, dest, sender));
  assert(!(await matchesTransfer(tx, order, dest, source, sender)));
  assert(!(await matchesTransfer(tx, { ...order, id: crypto.randomUUID() }, source, dest, sender)));
  assert(!(await matchesTransfer(tx, { ...order, jettonUnits: "1" }, source, dest, sender)));
  tx.description.aborted = true;
  assert(!(await matchesTransfer(tx, order, source, dest, sender)));
});
import {matchesNative,checkNative} from "./native-check.mjs";
test("native GRAM needs a successful transfer to the hot wallet with exact reference and amount",async()=>{
 const [from,to]=[1,2].map(n=>Address.parse("0:"+String(n).repeat(64)));
 const order={id:crypto.randomUUID(),master:null,address:from.toRawString(),treasury:to.toRawString(),kind:"deposit",units:"1000000000",created_at:new Date(Date.now()-600000).toISOString()};
 const tx={now:Math.floor(Date.now()/1000)-240,lt:1n,hash:()=>new Uint8Array(32).fill(12),endStatus:"active",description:{type:"generic",computePhase:{type:"vm",success:true,exitCode:0}},
 inMessage:{info:{type:"internal",src:from,dest:to,value:{coins:1000000000n}},body:beginCell().storeUint(0,32).storeStringTail("MB:"+order.id).endCell()}};
 assert(matchesNative(tx,order,from,to));
 assert(!matchesNative(tx,{...order,units:"1"},from,to));
 assert(!matchesNative(tx,{...order,id:crypto.randomUUID()},from,to));
 assert(!matchesNative(tx,order,to,from));
 assert(!matchesNative({...tx,now:Date.now()/1000},order,from,to));
 const calls=[];
 await checkNative({getTransactions:async()=>[tx],getTransaction:async()=>tx},order,from,to,async(_,args)=>calls.push(args));
 assert.equal(calls.length,1);
 assert.equal(calls[0].v.comment,"MB:"+order.id);
 tx.inMessage.info.bounced=true;
 assert(!matchesNative(tx,order,from,to));
});
