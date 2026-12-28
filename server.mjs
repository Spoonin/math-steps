// Домашний сервер: раздаёт игру и хранит прогресс. Слушает только этот компьютер; в Tailscale его выводит `tailscale serve`.
// node server.mjs   Переменные: PORT (8124), DATA (~/.local/share/math-steps)
import http from 'node:http'; import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync, readdirSync, unlinkSync, copyFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises'; import { join, extname } from 'node:path'; import { homedir } from 'node:os';
const root = import.meta.dirname, data = process.env.DATA ?? join(homedir(), '.local/share/math-steps'), file = join(data, 'progress.json'), KEEP = 60;
const { validState, upgrade } = new Function(readFileSync(join(root, 'index.html'), 'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1] + ';return { validState, upgrade }')();
mkdirSync(data, { recursive: true, mode: 0o700 });
// Повреждённый файл не затираем: сервер не запустится, пока его не посмотрят.
let cur = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { rev: 0, state: null };
const write = (f, x) => { writeFileSync(f + '.tmp', JSON.stringify(x), { mode: 0o600 }); renameSync(f + '.tmp', f); };
function store(state) {
  const day = join(data, `backup-${new Date().toLocaleDateString('sv')}.json`); if (cur.state && !existsSync(day)) copyFileSync(file, day); // каким прогресс был до первой записи за день
  cur = { rev: cur.rev + 1, state }; write(file, cur);
  readdirSync(data).filter(f => /^backup-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().slice(0, -KEEP).forEach(f => unlinkSync(join(data, f)));
}
const SITE = 'https://spoonin.github.io', TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const OPEN = /^\/(index\.html|(creatures|world|game)\.js|lib\/[\w.-]+|voice\/[\w-]+\.mp3)$/;
http.createServer(async (q, r) => {
  const send = (code, body, type = 'application/json') => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); r.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  try {
    const path = new URL(q.url, 'http://x').pathname, from = q.headers.origin;
    if (path === '/api/progress') {
      const own = from && new URL(from).host === q.headers.host; if (from && !own && from !== SITE) return send(403, { error: 'origin' });
      if (from === SITE) { r.setHeader('access-control-allow-origin', SITE); r.setHeader('vary', 'origin'); }
      if (q.method === 'OPTIONS') { r.writeHead(204, { 'access-control-allow-methods': 'GET, PUT', 'access-control-allow-headers': 'content-type', 'access-control-allow-private-network': 'true', 'access-control-max-age': '86400' }); return r.end(); }
      if (q.method === 'GET') return send(200, cur);
      if (q.method !== 'PUT' || !/^application\/json/.test(q.headers['content-type'] ?? '')) return send(405, { error: 'method' });
      let n = 0; const parts = []; for await (const c of q) { if ((n += c.length) > 4e6) return send(413, { error: 'size' }); parts.push(c); }
      let b; try { b = JSON.parse(Buffer.concat(parts)); } catch { return send(400, { error: 'json' }); }
      if (!validState(upgrade(b?.state))) return send(400, { error: 'state' });
      if (b.rev !== cur.rev) return send(409, { rev: cur.rev });
      store(b.state); return send(200, { rev: cur.rev });
    }
    const f = path === '/' ? '/index.html' : path; if (q.method !== 'GET' || !OPEN.test(f) || !existsSync(root + f)) return send(404, { error: 'not found' });
    send(200, await readFile(root + f), TYPES[extname(f)] ?? 'application/octet-stream');
  } catch (e) { console.error(e); if (!r.headersSent) send(500, { error: 'server' }); else r.end(); }
}).listen(Number(process.env.PORT ?? 8124), '127.0.0.1', () => console.log('math-steps', data));
