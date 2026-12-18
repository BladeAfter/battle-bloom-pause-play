// @vitest-environment node
import {it,expect} from "vitest";
import {Cell} from "@ton/core";
import {nativePayload} from "../lib/native-gram";
import {tonManifest,manifestUrl} from "../lib/ton-manifest";
it("generates an ordinary TON comment without a global Buffer",()=>{
 const id=crypto.randomUUID();
 const saved=globalThis.Buffer;
 let encoded="";
 try{
  Reflect.deleteProperty(globalThis,"Buffer");
  encoded=nativePayload(id);
 }finally{globalThis.Buffer=saved}
 const cell=Cell.fromBase64(encoded).beginParse();
 expect(cell.loadUint(32)).toBe(0);
 expect(cell.loadStringTail()).toBe("MB:"+id);
});
it("serves a public TON Connect manifest from the application domain",async()=>{
 const url=manifestUrl("https://app.example"," ");
 expect(url).toBe("https://app.example/tonconnect-manifest.json");
 const res=tonManifest(new Request(url));
 expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
 expect(await res.json()).toEqual({url:"https://app.example",name:"Muta Bloom",iconUrl:"https://app.example/mutabloom-192.png"});
});
