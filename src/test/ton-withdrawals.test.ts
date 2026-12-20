import { withdrawalAddress } from "@/lib/withdrawal-address.server";
// @vitest-environment node
import { expect,it } from "vitest";
import { Address } from "@ton/core";
import { withdrawalQuote, withdrawalNotice, WITHDRAWAL_ADMIN_CHAT } from "@/lib/ton-withdrawals";
it("10.000 EP corresponde a 1 TON bruto com taxa de 10% e 0,9 TON líquido",()=>{
 expect(withdrawalQuote(10000n)).toEqual({gross:1000000000n,fee:100000000n,net:900000000n});
 expect(withdrawalQuote(1n)).toEqual({gross:100000n,fee:10000n,net:90000n});
 expect(()=>withdrawalQuote(-1n)).toThrow();
});
it("converte a carteira para UQ da rede principal sem alterar o destino",()=>{
 const raw="0:"+"a".repeat(64), friendly=withdrawalAddress(raw);
 expect(friendly.startsWith("UQ")).toBe(true);
 expect(Address.parse(friendly).toRawString()).toBe(raw);
 expect(()=>withdrawalAddress(Address.parse(raw).toString({testOnly:true}))).toThrow();
 expect(()=>withdrawalAddress("0x"+"a".repeat(64))).toThrow();
});
it("avisa o administrador aprovado com o líquido e a taxa",()=>{
 expect(WITHDRAWAL_ADMIN_CHAT).toBe(8118569391);
 const text=withdrawalNotice({id:"pedido",ep:"10000",gross_nano:"1000000000",fee_nano:"100000000",net_nano:"900000000",address:"UQdestino",status:"pending",notification_status:"pending",created_at:"agora"});
 expect(text).toContain("Pagar líquido: 0.900000000 TON");
 expect(text).toContain("Taxa 10%: 0.100000000 TON");
 expect(text).toContain("Carteira: UQdestino");
});