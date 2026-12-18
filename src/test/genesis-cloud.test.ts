// @vitest-environment node
// Opt-in live test: only use credentials for a disposable test account with 55,000 AV.
import { describe, expect, it } from 'vitest';
const url = process.env['MUTABLOOM_TEST_URL'];
const token = process.env['MUTABLOOM_TEST_TOKEN'];
const key = process.env['MUTABLOOM_TEST_KEY'];
const suite = url && token && key ? describe : describe.skip;
suite('Genesis: disposable Cloud account', () => {
  async function rpc(action: string, request: string, count = 1, slot = 0) {
    const response = await fetch(url + '/rest/v1/rpc/genesis', {
      method: 'POST', headers: {'Content-Type':'application/json', apikey: key!, Authorization: 'Bearer '+token},
      body: JSON.stringify({p_action:action,p_request:request,p_count:count,p_slot:slot}),
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.message);
    return data as {balance:number;pending:string|null;history:{request:string;price:number;revealed:number[];drops:{id:string}[]}[]};
  }
  it('charges 10,000 once, recovers concurrent requests, charges 45,000 for five, and rejects insufficient funds', async () => {
    const request=crypto.randomUUID();
    expect((await rpc('state',request)).balance).toBe(55000);
    const [first,repeated]=await Promise.all([rpc('draw',request),rpc('draw',request)]);
    expect(first.balance).toBe(45000);
    expect(repeated.balance).toBe(45000);
    expect(repeated.history[0]?.drops).toEqual(first.history[0]?.drops);
    expect(first.history[0]?.drops).toHaveLength(1);
    expect((await rpc('draw',crypto.randomUUID())).pending).toBe(request);
    expect((await rpc('state',crypto.randomUUID())).pending).toBe(request);
    await rpc('reveal',request);
    await rpc('reveal',request);
    expect((await rpc('state',request)).history[0]?.revealed).toEqual([0]);
    await rpc('finish',request);
    expect((await rpc('draw',request)).balance).toBe(45000);
    const batch=crypto.randomUUID();
    const five=await rpc('draw',batch,5);
    expect(five.balance).toBe(0);
    expect(five.history[0]?.price).toBe(45000);
    expect(five.history[0]?.drops).toHaveLength(5);
    for(let slot=0;slot<5;slot++) await rpc('reveal',batch,5,slot);
    await rpc('finish',batch,5);
    await expect(rpc('draw',crypto.randomUUID())).rejects.toThrow('Saldo insuficiente');
    const final=await rpc('state',crypto.randomUUID());
    expect(final.balance).toBe(0);
    expect(final.pending).toBeNull();
    expect(final.history).toHaveLength(2);
  });
});
const otherRequest = process.env['MUTABLOOM_OTHER_REQUEST'];
const isolation = url && token && key && otherRequest ? describe : describe.skip;
isolation('Genesis: other disposable account', () => {
  it('cannot read or modify another account draw or claim a Telegram identity', async () => {
    const headers = {apikey:key!, Authorization:'Bearer '+token,'Content-Type':'application/json'};
    const read = await fetch(url+'/rest/v1/genesis_batches?request=eq.'+otherRequest, {headers});
    expect(read.ok).toBe(true);
    expect(await read.json()).toEqual([]);
    const reveal = await fetch(url+'/rest/v1/rpc/genesis', {method:'POST',headers,
      body:JSON.stringify({p_action:'reveal',p_request:otherRequest,p_count:1,p_slot:0})});
    expect(reveal.ok).toBe(false);
    expect((await reveal.json()).message).toBe('Pedido indisponível');
    const claim = await fetch(url+'/rest/v1/rpc/claim_telegram_launch', {method:'POST',headers,
      body:JSON.stringify({p_proof:'fake',p_browser:crypto.randomUUID(),p_telegram:'1234'})});
    expect(claim.ok).toBe(false);
    const anonymous = await fetch(url+'/rest/v1/rpc/genesis', {method:'POST',
      headers:{apikey:key!,'Content-Type':'application/json'},
      body:JSON.stringify({p_action:'state',p_request:otherRequest,p_count:1,p_slot:0})});
    expect(anonymous.ok).toBe(false);
  });
});