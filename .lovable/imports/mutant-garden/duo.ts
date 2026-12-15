import { WebSocket } from "ws";
import assert from "node:assert/strict";
let users = [0, 1].map(() => new WebSocket("ws://127.0.0.1:8080"));
let seen = new Set(),
  sent = false;
let timeout = setTimeout(() => process.exit(1), 5000);
users.forEach((s, i) => {
  s.on("open", () => s.send('{"auth":""}'));
  s.on("message", (raw) => {
    let g = JSON.parse(raw.toString());
    if (!i && !sent) {
      sent = true;
      s.send("[20,1,2]");
      s.send("[0,1,2]");
    }
    if (g.p.length) {
      assert.equal(g.p[0].i, 0);
      assert.equal(g.p.length, 1);
      seen.add(i);
      if (seen.size === 2) {
        clearTimeout(timeout);
        users.forEach((u) => u.close());
        console.log("Dupla sincronizada");
      }
    }
  });
});
