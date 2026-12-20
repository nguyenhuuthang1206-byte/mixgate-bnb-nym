import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(process.cwd());
const DIST = path.join(ROOT, 'dist');
const MEDIA = path.join(ROOT, 'media');
fs.mkdirSync(MEDIA, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
};

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/`;

const chromePaths = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const chrome = chromePaths.find((p) => fs.existsSync(p));
const cdpPort = 9338;
const userData = path.join(ROOT, '.qa_profile');
const proc = spawn(
  chrome,
  [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userData}`,
    '--no-first-run',
    '--disable-gpu',
    '--window-size=1440,900',
    url,
  ],
  { stdio: 'ignore' }
);

let wsUrl = null;
for (let i = 0; i < 40; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${cdpPort}/json`);
    const list = await r.json();
    const page = list.find((t) => t.type === 'page');
    if (page?.webSocketDebuggerUrl) {
      wsUrl = page.webSocketDebuggerUrl;
      break;
    }
  } catch {}
  await new Promise((r) => setTimeout(r, 250));
}
if (!wsUrl) throw new Error('Could not connect to Chrome CDP');

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));

let msgId = 0;
const pending = new Map();
const consoleErrors = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data.toString());
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(JSON.stringify(msg.params));
  }
  if (msg.method === 'Console.messageAdded' && msg.params?.message?.level === 'error') {
    consoleErrors.push(msg.params.message.text);
  }
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result || {});
    pending.delete(msg.id);
  }
});

const cdp = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++msgId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evalJs = async (expression) => {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true });
  return r?.result?.value;
};
const snap = async (filename) => {
  const res = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(MEDIA, filename), Buffer.from(res.data, 'base64'));
};

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Console.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(1400);

console.log('Desktop 1440 overflow:', await evalJs('document.documentElement.scrollWidth - window.innerWidth'));
await snap('01_desktop_wallet.png');

await evalJs("Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Leak Guard')).click()");
await sleep(400);
await evalJs("Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Simulate Direct Clearnet Leak')).click()");
await sleep(500);
console.log('Leak Guard feedback:', await evalJs("document.querySelector('.notice')?.textContent || ''"));
await snap('02_desktop_leak_guard.png');

await evalJs("Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Routing Report')).click()");
await sleep(500);
await snap('03_desktop_benchmark.png');

await evalJs("Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Private BSC RPC')).click()");
await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(500);
console.log('Mobile 390 overflow:', await evalJs('document.documentElement.scrollWidth - window.innerWidth'));
await snap('04_mobile_hero.png');

ws.close();
proc.kill();
server.close();
fs.rmSync(userData, { recursive: true, force: true });
console.log('CONSOLE_ERRORS:', consoleErrors.length);
for (const e of consoleErrors) console.log(' ', e);
