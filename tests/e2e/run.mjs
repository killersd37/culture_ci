// Lance tous les scénarios de bout en bout sur le build (dist/index.html).
// Usage : npm test (build + tests) ou npm run test:e2e (tests seuls). Filtre : node tests/e2e/run.mjs 03
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extname, join } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));
const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
// Taille d'écran par scénario (les autres : 1280×720)
const VIEWPORT = { '19-partage': ['412', '780', 'mobile'], '18-chez-toi-akan': ['412', '780', 'mobile'], '18-chez-toi-mande': ['412', '780', 'mobile'], '17-vie-akan': ['412', '780', 'mobile'], '17-vie-krou': ['412', '780', 'mobile'], '05-atlas-mobile': ['412', '860', 'mobile'], '07-orientation': ['740', '340', 'mobile'], '08-orientation-jeux': ['740', '340', 'mobile'], '10-suite': ['412', '780', 'mobile'], '11-savoir-faire': ['412', '780', 'mobile'], '15-ateliers-debutant': ['412', '780', 'mobile'], '15-ateliers-avance': ['412', '780', 'mobile'], '16-aventures-akan': ['412', '780', 'mobile'], '16-aventures-gour': ['412', '780', 'mobile'], '16-aventures-mande': ['412', '780', 'mobile'], '16-aventures-krou': ['412', '780', 'mobile'], '12-savoir-gour': ['412', '780', 'mobile'], '13-savoir-mande': ['412', '780', 'mobile'], '14-savoir-krou': ['412', '780', 'mobile'], '09-premiers-pas': ['412', '780', 'mobile'] };
// Messages de console qui signalent un échec
const FAIL = /\[EXCEPTION\]|SCENARIO ERROR|^ERR:| ERR: |TIMEOUT|\[error\]|\[log:error\]/m;

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
  try { const body = await readFile(join(dist, path)); res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end('404'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE_URL = `http://127.0.0.1:${server.address().port}/index.html`;

const filter = process.argv[2] || '';
const scenarios = readdirSync(join(here, 'scenarios')).filter(f => f.endsWith('.mjs') && f.includes(filter)).sort();
const outDir = join(here, 'out'); await mkdir(outDir, { recursive: true });
let failed = 0;
for (const f of scenarios) {
  const name = f.replace(/\.mjs$/, ''), t0 = Date.now();
  const out = await new Promise(resolve => {
    let buf = '';
    const p = spawn(process.execPath, [join(here, 'cdp.mjs'), join(here, 'scenarios', f), ...(VIEWPORT[name] || ['1280', '720'])],
      { env: { ...process.env, BASE_URL, SHOTS_DIR: join(here, 'shots') } });
    p.stdout.on('data', d => buf += d); p.stderr.on('data', d => buf += d);
    // Un script qui plante avant la fin compte comme un échec
    p.on('close', code => resolve(code ? buf + `\nSCENARIO ERROR arrêt anormal (code ${code})` : buf));
  });
  await writeFile(join(outDir, name + '.log'), out);
  const bad = out.split('\n').filter(l => FAIL.test(l));
  if (bad.length) failed++;
  console.log(`${bad.length ? '✗' : '✓'} ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s)${bad.length ? '\n    ' + bad.slice(0, 5).join('\n    ') : ''}`);
}
server.close();
console.log(`\n${scenarios.length - failed}/${scenarios.length} scénario(s) réussi(s). Journaux : tests/e2e/out/, captures : tests/e2e/shots/`);
process.exit(failed ? 1 : 0);
