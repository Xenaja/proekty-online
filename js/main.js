import { parseRef, pickRef, normDoor, briefLinks } from './ref.js';

const SITE = window.SITE || {};
const KEY = 'xn_ref';

/* ── метка партнёра: первая пришедшая закрепляется на устройстве ── */
const store = {
  get() { try { return localStorage.getItem(KEY); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, v); } catch { /* приватный режим – живём с меткой из адреса */ } }
};
const urlRef = parseRef(location.search);
const ref = pickRef(store.get(), urlRef);
if (ref && !store.get()) store.set(ref);

/* ── Яндекс Метрика: грузится, только если задан номер счётчика (P-03) ── */
function goal(name, params) {
  if (SITE.ymId && typeof window.ym === 'function') window.ym(SITE.ymId, 'reachGoal', name, params);
}
if (SITE.ymId) {
  (function (m, e, t, r, i) {
    m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
    m[i].l = 1 * new Date();
    const k = e.createElement(t); k.async = 1; k.src = r; e.head.appendChild(k);
  })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
  window.ym(SITE.ymId, 'init', {
    clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: true,
    params: ref ? { ref } : undefined
  });
}

/* ── шапка ── */
const header = document.querySelector('.header');
const onScroll = () => header.toggleAttribute('data-scrolled', scrollY > 16);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ── меню на телефоне ── */
const burger = document.querySelector('.burger');
const nav = document.getElementById('nav');
const setMenu = (open) => {
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
  nav.dataset.open = String(open);
  document.body.toggleAttribute('data-menu-open', open);
};
burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', (e) => { if (e.target.closest('a, button')) setMenu(false); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { setMenu(false); burger.focus(); }
});
matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

/* ── двери: клик = цель в Метрике ── */
document.querySelectorAll('.door[data-door]').forEach((a) => {
  a.addEventListener('click', () => goal('door_click', { door: a.dataset.door, ref }));
});

/* Дверь для анкеты: у кнопки своя, иначе – блок из адреса или последний блок двери, который человек видел */
const seg = normDoor(document.documentElement.dataset.seg);
let seenDoor = seg || normDoor(location.hash.slice(1));

/* Режим сегмента: подпись над заголовком берём из блока двери («Для глэмпингов, ретрит-центров и бань»),
   ссылка «Все направления» сохраняет метку партнёра в адресе */
if (seg) {
  const forText = document.querySelector(`#${seg} .sec-for`)?.textContent.trim().replace(/\.$/, '');
  const eyebrow = document.querySelector('.hero .eyebrow');
  if (forText && eyebrow) eyebrow.textContent = forText;
  const all = document.querySelector('.nav__all a');
  if (all && ref) all.href = `./?ref=${ref}`;
}
addEventListener('hashchange', () => { seenDoor = normDoor(location.hash.slice(1)) || seenDoor; });
const doorSections = document.querySelectorAll('[data-door-section]');
if (doorSections.length) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) seenDoor = e.target.dataset.doorSection; });
  }, { rootMargin: '-40% 0px -50% 0px' });
  doorSections.forEach((s) => io.observe(s));
}

/* ── окно выбора канала ── */
const sheet = document.getElementById('briefSheet');
const channelLinks = document.querySelectorAll('[data-channel]'); // окно и финальный блок
let sheetDoor = null;

function fillLinks(door) {
  const links = briefLinks(SITE, door, ref);
  channelLinks.forEach((a) => {
    const href = links[a.dataset.channel];
    if (href) {
      a.href = href;
    } else {
      // бот ещё не подключён: в dev видна рамка «ждём», ссылка ведёт на анкету на сайте
      a.href = links.web;
    }
  });
}

document.querySelectorAll('[data-brief]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    if (typeof sheet.showModal !== 'function') return; // старый браузер – обычный переход на анкету
    e.preventDefault();
    sheetDoor = normDoor(btn.dataset.door) || seenDoor;
    fillLinks(sheetDoor);
    goal('brief_open', { door: sheetDoor || 'any', ref });
    sheet.showModal();
  });
});
channelLinks.forEach((a) => {
  a.addEventListener('click', () => {
    const inSheet = sheet.contains(a);
    const door = inSheet ? sheetDoor : seenDoor;
    if (!inSheet) { // финальный блок: дверь – последний блок, который человек видел
      const links = briefLinks(SITE, door, ref);
      a.href = links[a.dataset.channel] || links.web;
    }
    goal('brief_click', { channel: a.dataset.channel, door: door || 'any', ref });
  });
});
sheet.addEventListener('click', (e) => {
  if (e.target === sheet || e.target.closest('[data-close]')) sheet.close();
});

/* Ссылки на анкету без JS-окна тоже несут метку */
fillLinks(seenDoor);
document.querySelectorAll('a[data-brief]').forEach((a) => {
  a.href = briefLinks(SITE, a.dataset.door || seenDoor, ref).web;
});

/* ── нижняя кнопка: прячется, пока видна кнопка первого экрана ── */
const sticky = document.querySelector('.sticky-cta');
const heroCta = document.querySelector('.hero [data-brief]');
if (sticky && heroCta) {
  new IntersectionObserver(([e]) => sticky.toggleAttribute('data-hidden', e.isIntersecting || e.boundingClientRect.top > 0))
    .observe(heroCta);
}
