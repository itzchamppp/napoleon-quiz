// Napoleon-Quiz: Multiplayer-Server ohne externe Abhängigkeiten (Node 18+).
// Spielzustand, Timer und Punkte liegen komplett auf dem Server.
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 3000;
const DUR = 20;        // Sekunden pro Frage
const N = 12;          // Anzahl Fragen (muss zu public/index.html passen)
const PMAX = 30;       // Spieler pro Lobby
const L = new Map();   // code -> Lobby
const INDEX = path.join(__dirname, "public", "index.html");

const rid = () => crypto.randomBytes(8).toString("hex");
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const newCode = () => { const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s; do { s = ""; for (let i = 0; i < 5; i++) s += c[crypto.randomInt(c.length)]; } while (L.has(s)); return s; };
const clean = n => String(n || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 16);

function view(l, p) {
  const q = l.ph === "q";
  return {
    code: l.code, me: p.id, host: l.hid, ph: l.ph, k: l.k, N, dur: DUR,
    q: l.ord[l.k], o: l.o, left: q ? Math.max(0, l.qs + DUR * 1000 - Date.now()) : 0,
    players: [...l.P.values()].map(x => ({ id: x.id, n: x.n, r: x.r, sc: x.sc, gn: x.gn, ans: !!x.a, a: (!q || x.id === p.id) ? x.a : 0, on: !!x.res }))
  };
}
function push(l) { l.last = Date.now(); for (const p of l.P.values()) if (p.res) p.res.write("data: " + JSON.stringify(view(l, p)) + "\n\n"); }
const online = l => [...l.P.values()].filter(p => p.res);

function startQ(l) {
  l.ph = "q"; l.o = shuffle([1, 2, 3, 4]); l.qs = Date.now(); l.fin = false;
  for (const p of l.P.values()) { p.a = 0; p.ms = 0; p.gn = 0; }
  clearTimeout(l.t); l.t = setTimeout(() => finish(l), DUR * 1000 + 300); push(l);
}
function finish(l) {
  if (l.fin || l.ph !== "q") return; l.fin = true; clearTimeout(l.t);
  for (const p of l.P.values()) {
    let g = 0;
    if (p.a === 1) { const ms = Math.min(p.ms, DUR * 1000); g = Math.round(400 + 600 * Math.pow(1 - ms / (DUR * 1000), 1.5)); }
    p.gn = g; p.sc += g;
  }
  l.ph = "rv"; push(l);
  l.t = setTimeout(() => { if (l.k + 1 < N) { l.k++; startQ(l); } else { l.ph = "end"; push(l); } }, 6500);
}
function drop(l, p) {
  l.P.delete(p.id);
  if (!l.P.size) { clearTimeout(l.t); L.delete(l.code); return; }
  if (l.hid === p.id) l.hid = l.P.keys().next().value;
  if (l.ph === "q" && online(l).every(x => x.a)) setTimeout(() => finish(l), 600);
  push(l);
}

function act(l, p, b) {
  const host = l.hid === p.id;
  if (b.type === "ready" && l.ph === "lobby") { p.r = p.r ? 0 : 1; }
  else if (b.type === "start" && host && l.ph === "lobby" && [...l.P.values()].every(x => x.r)) {
    l.ord = shuffle([...Array(N).keys()]); l.k = 0;
    for (const x of l.P.values()) { x.sc = 0; x.gn = 0; } startQ(l); return;
  }
  else if (b.type === "answer" && l.ph === "q" && !p.a && [1, 2, 3, 4].includes(b.a)) {
    const ms = Date.now() - l.qs; if (ms > DUR * 1000 + 500) return;
    p.a = b.a; p.ms = ms; push(l);
    if (!l.fin && online(l).every(x => x.a)) setTimeout(() => finish(l), 600);
    return;
  }
  else if (b.type === "new" && host && l.ph === "end") {
    l.ph = "lobby"; l.k = 0; for (const x of l.P.values()) { x.r = x.id === l.hid ? 1 : 0; x.sc = 0; x.gn = 0; x.a = 0; }
  }
  else if (b.type === "leave") { if (p.res) { p.res.end(); p.res = null; } drop(l, p); return; }
  push(l);
}

function body(req) {
  return new Promise((ok, no) => { let s = ""; req.on("data", d => { s += d; if (s.length > 2048) { no(); req.destroy(); } }); req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch (e) { no(e); } }); });
}
const send = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  try {
    if (req.method === "GET" && (u.pathname === "/" || u.pathname === "/index.html")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" }); return res.end(fs.readFileSync(INDEX));
    }
    if (u.pathname === "/health") return send(res, 200, { ok: true, lobbies: L.size });
    if (req.method === "GET" && u.pathname === "/api/stream") {
      const l = L.get(String(u.searchParams.get("code")).toUpperCase()), p = l && l.P.get(u.searchParams.get("id"));
      if (!p) { res.writeHead(404); return res.end(); }
      if (p.res) p.res.end(); clearTimeout(p.gone);
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no" });
      res.write(": ok\n\n"); p.res = res; push(l);
      req.on("close", () => { if (p.res === res) { p.res = null; if (l.ph === "lobby" || l.ph === "end") p.gone = setTimeout(() => L.has(l.code) && l.P.has(p.id) && !p.res && drop(l, p), 10000); push(l); } });
      return;
    }
    if (req.method !== "POST") { res.writeHead(404); return res.end(); }
    const b = await body(req);
    if (u.pathname === "/api/create") {
      const n = clean(b.name); if (!n) return send(res, 400, { error: "Bitte gib einen Namen ein." });
      if (L.size >= 500) return send(res, 503, { error: "Der Server ist gerade ausgelastet." });
      const p = { id: rid(), n, r: 1, sc: 0, gn: 0, a: 0, ms: 0, res: null }, l = { code: newCode(), hid: p.id, ph: "lobby", k: 0, ord: [], o: [], qs: 0, t: null, fin: false, last: Date.now(), P: new Map([[p.id, p]]) };
      L.set(l.code, l); return send(res, 200, { code: l.code, id: p.id });
    }
    if (u.pathname === "/api/join") {
      const n = clean(b.name), l = L.get(String(b.code).toUpperCase());
      if (!n) return send(res, 400, { error: "Bitte gib einen Namen ein." });
      if (!l) return send(res, 404, { error: "Lobby nicht gefunden." });
      if (l.ph !== "lobby") return send(res, 409, { error: "Das Spiel läuft schon." });
      if (l.P.size >= PMAX) return send(res, 409, { error: "Die Lobby ist voll (30 Spieler)." });
      const p = { id: rid(), n, r: 0, sc: 0, gn: 0, a: 0, ms: 0, res: null }; l.P.set(p.id, p); return send(res, 200, { code: l.code, id: p.id });
    }
    if (u.pathname === "/api/act") {
      const l = L.get(String(b.code).toUpperCase()), p = l && l.P.get(b.id);
      if (!p) return send(res, 404, { error: "Lobby nicht gefunden." });
      act(l, p, b); return send(res, 200, {});
    }
    res.writeHead(404); res.end();
  } catch (e) { if (!res.headersSent) send(res, 400, { error: "Ungültige Anfrage." }); }
}).listen(PORT, () => console.log("Napoleon-Quiz läuft auf Port " + PORT));

setInterval(() => { for (const l of L.values()) for (const p of l.P.values()) if (p.res) p.res.write(": ping\n\n"); }, 15000);
setInterval(() => { for (const l of L.values()) if (!online(l).length && Date.now() - l.last > 600000) { clearTimeout(l.t); L.delete(l.code); } }, 60000);
