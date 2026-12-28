// Banc de test minimal via Chrome DevTools Protocol (Chrome headless), sans dépendance.
// Usage : node cdp.mjs scenario.mjs [width] [height] [mobile]
// Variables : BASE_URL (page du jeu), CHROME_PATH (exécutable Chrome), SHOTS_DIR (captures).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , scenarioPath, W = '1280', H = '720', mobile = ''] = process.argv;
const OUT = process.env.SHOTS_DIR ? pathToFileURL(process.env.SHOTS_DIR + '/') : new URL('./shots/', import.meta.url); mkdirSync(OUT, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 500);
const PROFILE = join(tmpdir(), 'griots-chrome-' + port);
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${PROFILE}`,
  `--window-size=${W},${H}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Le premier démarrage de Chrome peut être lent (GitHub Actions) : jusqu'à 60 s
let page; for (let i = 0; i < 300 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch { } if (!page) await sleep(200); }
if (!page) { console.log('SCENARIO ERROR Chrome ne répond pas'); chrome.kill(); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled') logs.push(`[${m.params.type}] ` + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') logs.push('[EXCEPTION] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded' && m.params.entry.level !== 'verbose') logs.push(`[log:${m.params.entry.level}] ${m.params.entry.text} ${m.params.entry.url || ''}`); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
if (mobile) await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 2, mobile: true }), await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
const api = {
  sleep, logs, url: process.env.BASE_URL || 'http://127.0.0.1:8765/index.html',
  async go(url) { await send('Page.navigate', { url }); },
  async ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) return 'ERR: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; },
  async shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(new URL(name + '.png', OUT), Buffer.from(r.result.data, 'base64')); console.log('shot', name); },
  async key(code, key, type = 'press') { const k = { code, key, windowsVirtualKeyCode: { KeyE: 69, KeyW: 87, Escape: 27, Enter: 13, Space: 32, KeyB: 66, KeyM: 77 }[code] || 0 };
    if (type !== 'up') await send('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); if (type !== 'down') await send('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); },
  async click(x, y) { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); },
  async drag(x0, y0, x1, y1) { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left' }); for (let i = 1; i <= 8; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8, button: 'left', buttons: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left' }); },
  async size(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true, screenOrientation: w > h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } }); await sleep(450); },
  async touch(type, pts) { await send('Input.dispatchTouchEvent', { type, touchPoints: pts }); },
};
try { const sc = await import(pathToFileURL(scenarioPath).href); await sc.default(api); }
catch (e) { console.log('SCENARIO ERROR', e); }
console.log('---- console ----\n' + logs.filter(l => !/DevTools|GPU stall|Automatic fallback/.test(l)).join('\n'));
ws.close(); chrome.kill();
await sleep(800); try { rmSync(PROFILE, { recursive: true, force: true }); } catch { }
process.exit(0);
