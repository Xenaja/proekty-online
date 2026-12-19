// Дымовой тест страницы в настоящем Chrome (DevTools Protocol), без зависимостей.
// Нужен сервер: python -m http.server 8766 --bind 127.0.0.1
// Запуск: node tools/smoke.mjs [адрес] [папка для скриншотов]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8766/';
const SHOTS = process.argv[3] || null;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
const profile = mkdtempSync(join(tmpdir(), 'smoke-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {}
}
if (!target) { console.error('Chrome не поднялся'); chrome.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const waiting = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'eval error');
  return r.result.result.value;
};
const shot = async (name) => {
  if (!SHOTS) return;
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name), Buffer.from(r.result.data, 'base64'));
};

let pass = 0, fail = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got)} (ждали ${JSON.stringify(want)})`}`);
};

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');

const open = async (width, path = '', height = 800) => {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: width < 700 });
  await send('Page.navigate', { url: BASE + path });
  await sleep(1800);
};

for (const w of [360, 375, 768, 1024, 1440]) {
  await open(w);
  check(`${w}: нет горизонтального скролла`, await js('return document.documentElement.scrollWidth <= innerWidth'), true);
}

await open(375);
check('один h1', await js('return document.querySelectorAll("h1").length'), 1);
check('кнопка анкеты на первом экране (375×667)', await js('return document.querySelector(".hero [data-brief]").getBoundingClientRect().bottom < 667'), true);
check('двери ведут на якоря', await js('return [...document.querySelectorAll(".door[data-door]")].map(a => a.getAttribute("href"))'), ['#masters', '#studios', '#venues', '#events']);
await js('document.querySelector(".door--other").click()');
await sleep(300);
check('«другая задача» открывает окно без двери', await js('const d=document.getElementById("briefSheet"); const r=[d.open, document.querySelector("[data-channel=web]").getAttribute("href")]; d.close(); return r'), [true, 'brief']);
check('тач-цели не меньше 44px', await js('return [...document.querySelectorAll("a.btn, .burger, .door, .nav__link")].filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).map(e => e.textContent.trim())'), []);

// метка: первая закрепляется, дверь из адреса подставляется в анкету
await js('localStorage.clear()');
await open(375, '?ref=Anna#venues');
check('метка сохранена', await js('return localStorage.getItem("xn_ref")'), 'anna');
await js('document.querySelector(".hero [data-brief]").click()');
await sleep(300);
check('окно канала открылось', await js('return document.getElementById("briefSheet").open'), true);
check('анкета на сайте несёт метку и дверь', await js('return document.querySelector("[data-channel=web]").getAttribute("href")'), 'brief?door=venues&ref=anna');
await shot('sheet-375.png');
await js('document.querySelector("[data-close]").click()');
check('окно закрылось', await js('return document.getElementById("briefSheet").open'), false);

await open(375, '?ref=olga');
check('вторая метка не перебивает первую', await js('return localStorage.getItem("xn_ref")'), 'anna');

// режим сегмента: по ?door= виден только свой блок, подпись берётся из него, анкета знает дверь
await open(1440, '?ref=anna&door=venues');
check('сегмент: виден только блок площадок', await js('return [...document.querySelectorAll("[data-door-section], #doors")].filter(e => e.offsetParent).map(e => e.id)'), ['venues']);
check('сегмент: подпись над заголовком', await js('return document.querySelector(".hero .eyebrow").textContent'), 'Для глэмпингов, ретрит-центров и бань');
check('сегмент: «Все направления» с меткой', await js('const a=document.querySelector(".nav__all a"); return [!!a.offsetParent, a.getAttribute("href")]'), [true, './?ref=anna']);
await js('document.querySelector(".hero [data-brief]").click()');
await sleep(300);
check('сегмент: анкета несёт дверь', await js('const r=document.querySelector("[data-channel=web]").getAttribute("href"); document.getElementById("briefSheet").close(); return r'), 'brief?door=venues&ref=anna');
await open(1440);
check('без сегмента: все четыре блока', await js('return [...document.querySelectorAll("[data-door-section]")].filter(e => e.offsetParent).length'), 4);
await open(375);

// меню
await js('document.querySelector(".burger").click()');
await sleep(250);
check('меню открылось', await js('return [document.getElementById("nav").dataset.open, document.body.hasAttribute("data-menu-open")]'), ['true', true]);
await shot('menu-375.png');
await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))');
check('Esc закрывает меню', await js('return document.getElementById("nav").dataset.open'), 'false');

check('нет ошибок в консоли', errors.filter((e) => !/favicon|og\.jpg|privacy|brief/.test(e)), []);
ws.close(); chrome.kill(); console.log(`\n${pass} ок, ${fail} ошибок`); process.exit(fail ? 1 : 0);
