/* Метка партнёра и ссылки на анкету. Чистые функции – их проверяет tests/ref.test.mjs. */

export const DOORS = ['masters', 'studios', 'venues', 'events'];
const REF_RE = /^[a-z0-9]{1,24}$/;

/* Код метки из строки запроса: латиница и цифры, регистр не важен. Мусор – null. */
export function parseRef(search) {
  const raw = new URLSearchParams(search || '').get('ref');
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  return REF_RE.test(v) ? v : null;
}

export function normDoor(door) {
  return DOORS.includes(door) ? door : null;
}

/* Клиент закрепляется за партнёром, чья метка пришла первой: сохранённая метка важнее новой. */
export function pickRef(stored, current) {
  return stored && REF_RE.test(stored) ? stored : current || null;
}

/* Стартовый параметр бота: b_<дверь>_<метка>. Telegram пропускает A-Z a-z 0-9 _ - и до 64 знаков. */
export function startParam(door, ref) {
  return `b_${normDoor(door) || 'any'}_${ref || 'none'}`;
}

export function briefLinks({ tgBot, vkGroup }, door, ref) {
  const d = normDoor(door);
  const web = new URLSearchParams();
  if (d) web.set('door', d);
  if (ref) web.set('ref', ref);
  const vk = new URLSearchParams();
  if (ref) vk.set('ref', ref);
  if (d) vk.set('ref_source', d);
  const q = (p) => (p.toString() ? '?' + p.toString() : '');
  return {
    tg: tgBot ? `https://t.me/${tgBot}?start=${startParam(d, ref)}` : null,
    vk: vkGroup ? `https://vk.me/${vkGroup}${q(vk)}` : null,
    web: `brief${q(web)}`
  };
}
