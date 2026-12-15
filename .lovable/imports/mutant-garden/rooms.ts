import { WebSocket } from "ws";
import { once } from "node:events";
import assert from "node:assert/strict";
const clients: WebSocket[] = [];
const timer = setTimeout(() => process.exit(1), 5000);
async function open(room: string) {
  const s = new WebSocket("ws://127.0.0.1:8080");
  clients.push(s);
  await once(s, "open");
  s.send(JSON.stringify({ room, auth: "" }));
  return s;
}
try {
  const host = await open("new");
  const { invite } = JSON.parse(String((await once(host, "message"))[0]));
  assert.match(invite, /^[0-9A-F]{8}$/);
  let leaked = false;
  const guest = await open("");
  guest.on("message", () => (leaked = true));
  const friend = await open(invite);
  const [a, b] = await Promise.all([
    once(host, "message"),
    once(friend, "message"),
  ]);
  assert.deepEqual(JSON.parse(String(a[0])), JSON.parse(String(b[0])));
  const outsider = await open(invite);
  assert.equal((await once(outsider, "close"))[0], 4004);
  assert.equal(leaked, false);
  console.log("Sala privada sincronizada. Fila isolada. Código consumido.");
} finally {
  clearTimeout(timer);
  clients.forEach((s) => s.close());
}
