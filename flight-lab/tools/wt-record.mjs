// Records War Thunder's own local telemetry (http://127.0.0.1:8111) while you fly. Read-only.
// Usage: node tools/wt-record.mjs a6m2      (start it, fly in a test flight, press Ctrl+C to stop)
import { appendFileSync, mkdirSync } from 'node:fs';
const name = (process.argv[2] || 'flight').replace(/[^\w-]/g, ''), base = process.env.WT_URL || 'http://127.0.0.1:8111', dir = new URL('../data/wt/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true }); const file = `${dir}${name}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jsonl`;
const get = p => fetch(base + p, { signal: AbortSignal.timeout(800) }).then(r => r.json()).catch(() => null);
let n = 0, idle = 0, t0 = performance.now(); console.log('Waiting for War Thunder. Start a test flight...');
for (;;) { const t = performance.now(), s = await get('/state');
  if (s?.valid) { const i = await get('/indicators'); appendFileSync(file, JSON.stringify({ t: +((t - t0) / 1000).toFixed(3), s, i }) + '\n'); if (++n % 100 === 0) process.stdout.write(`\r${n} samples -> ${file}   `); idle = 0; } else if (++idle % 100 === 0) process.stdout.write('\rNo flight data yet...   ');
  await new Promise(r => setTimeout(r, Math.max(5, (s ? 50 : 500) - (performance.now() - t)))); }
