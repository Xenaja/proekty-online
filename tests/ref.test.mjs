// node tests/ref.test.mjs
import assert from 'node:assert/strict';
import { parseRef, pickRef, startParam, briefLinks } from '../js/ref.js';

assert.equal(parseRef('?ref=Anna'), 'anna');
assert.equal(parseRef('?ref=anna2026'), 'anna2026');
assert.equal(parseRef('?ref=an-na'), null, 'дефис ломает разбор стартового параметра');
assert.equal(parseRef('?ref=<script>'), null);
assert.equal(parseRef('?ref=' + 'a'.repeat(25)), null);
assert.equal(parseRef(''), null);

assert.equal(pickRef('anna', 'olga'), 'anna', 'первая метка закрепляется');
assert.equal(pickRef(null, 'olga'), 'olga');
assert.equal(pickRef('битая', 'olga'), 'olga');
assert.equal(pickRef(null, null), null);

assert.equal(startParam('venues', 'anna'), 'b_venues_anna');
assert.equal(startParam(null, null), 'b_any_none');
assert.equal(startParam('hack', 'anna'), 'b_any_anna');
assert.ok(/^[A-Za-z0-9_-]{1,64}$/.test(startParam('studios', 'a'.repeat(24))), 'Telegram: до 64 знаков');

const cfg = { tgBot: 'xn_brief_bot', vkGroup: 'xenaja' };
assert.deepEqual(briefLinks(cfg, 'events', 'anna'), {
  tg: 'https://t.me/xn_brief_bot?start=b_events_anna',
  vk: 'https://vk.me/xenaja?ref=anna&ref_source=events',
  web: 'brief?door=events&ref=anna'
});
assert.deepEqual(briefLinks({}, null, null), { tg: null, vk: null, web: 'brief' });

console.log('ref: ок');
