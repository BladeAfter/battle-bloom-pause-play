import { createServer } from "node:http";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { WebSocketServer, WebSocket } from "ws";
import pg from "pg";
import { act, start, tick } from "./game.ts";
const token = process.env.BOT_TOKEN,
  db = process.env.DATABASE_URL
    ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
    : null;
if (token && (!db || !process.env.ORIGIN))
  throw Error("Configure DATABASE_URL e ORIGIN");
if (db)
  await db.query(
    "create table if not exists harvest (player bigint primary key, wins int default 0)",
  );
const html = readFileSync("Mutant-Garden-03.html", "utf8");
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(
    token
      ? html.replace(
          "<canvas",
          '<script src="https://telegram.org/js/telegram-web-app.js"></script><canvas',
        )
      : html,
  );
});
let id = 0;
function verify(raw: string) {
  if (!token) return String(--id);
  let data = new URLSearchParams(raw),
    hash = Buffer.from(data.get("hash") || "", "hex");
  data.delete("hash");
  let time = Date.now() / 1000 - Number(data.get("auth_date"));
  let key = createHmac("sha256", "WebAppData").update(token).digest();
  let mac = createHmac("sha256", key)
    .update(
      [...data]
        .map(([k, v]) => k + "=" + v)
        .sort()
        .join("\n"),
    )
    .digest();
  if (
    !(time >= -30 && time < 3600) ||
    hash.length !== 32 ||
    !timingSafeEqual(hash, mac)
  )
    throw Error();
  let user = JSON.parse(data.get("user") || "{}");
  if (!Number.isSafeInteger(user.id) || user.id <= 0) throw Error();
  return String(user.id);
}
type Player = {
  socket: WebSocket;
  id: string;
  room?: string;
  run?: (a: number[]) => void;
};
const rooms = new Map<string, Player>();
const active = new Set<string>();
new WebSocketServer({ server, maxPayload: 8192 }).on(
  "connection",
  (socket, req) => {
    if (token && req.headers.origin !== process.env.ORIGIN)
      return socket.close();
    let me: Player | undefined,
      n = 0,
      second = 0;
    let timeout = setTimeout(() => socket.close(), 10000);
    socket.on("close", () => {
      clearTimeout(timeout);
      if (me) {
        active.delete(me.id);
        if (me.room && rooms.get(me.room) === me) rooms.delete(me.room);
      }
    });
    socket.on("message", (raw) => {
      try {
        let now = Math.floor(Date.now() / 1000);
        if (second !== now) {
          second = now;
          n = 0;
        }
        if (++n > 18) return socket.close();
        let m = JSON.parse(raw.toString());
        if (me) {
          if (Array.isArray(m) && m.length === 3) me.run?.(m);
          return;
        }
        let user = verify(m.auth);
        if (active.has(user)) return socket.close();
        active.add(user);
        clearTimeout(timeout);
        me = { socket, id: user };
        let key = "public";
        if (m.room === "new") {
          do {
            key = randomBytes(4).toString("hex").toUpperCase();
          } while (rooms.has(key));
          me.room = key;
          rooms.set(key, me);
          socket.send(JSON.stringify({ invite: key }));
          return;
        }
        if (m.room) {
          if (
            typeof m.room !== "string" ||
            !/^[A-F0-9]{8}$/.test(m.room) ||
            !rooms.has(m.room)
          )
            return socket.close(4004, "Room unavailable");
          key = m.room;
        }
        const waiting = rooms.get(key);
        if (!waiting) {
          me.room = key;
          rooms.set(key, me);
          return;
        }
        rooms.delete(key);
        const pair = [waiting, me];
        let g = start();
        for (let p of pair) p.run = (a) => act(g, a[0], a[1], a[2]);
        let timer = setInterval(() => {
          if (
            pair.some(
              (p) =>
                p.socket.readyState !== 1 || p.socket.bufferedAmount > 500000,
            )
          ) {
            clearInterval(timer);
            pair.forEach((p) => p.socket.close());
            return;
          }
          tick(g);
          for (let p of pair) p.socket.send(JSON.stringify(g));
          if (g.end) {
            clearInterval(timer);
            if (g.base.hp > 0 && db && token)
              db.query(
                "insert into harvest(player,wins) values($1,1),($2,1) on conflict(player) do update set wins=harvest.wins+1",
                pair.map((p) => p.id),
              ).catch(console.error);
            pair.forEach((p) => p.socket.close());
          }
        }, 50);
      } catch {
        socket.close();
      }
    });
  },
);
server.listen(8080, "127.0.0.1");
