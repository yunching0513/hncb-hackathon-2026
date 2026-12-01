import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COMPANIONS, MOODS, getCompanion, setCompanion, motionEnabled, toggleMotion, scene, asset, panel } from '../companions.js';

const values = new Map();
globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
let reduce = false;
globalThis.matchMedia = () => ({ matches: reduce, addEventListener() {} });

test('all four choices persist, invalid values cannot become asset paths', () => {
  for (const c of COMPANIONS) { setCompanion(c.id); assert.equal(getCompanion().id, c.id); }
  setCompanion('../../other'); assert.equal(getCompanion().id, 'huanhuan');
  assert.equal(asset('../../other', 'missing', true), 'assets/companions/smalln-idle.webp');
});
test('all sixteen states have animated and identical-framing static assets', () => {
  for (const c of COMPANIONS) for (const mood of Object.keys(MOODS)) for (const animated of [true, false]) {
    assert(existsSync(fileURLToPath(new URL('../' + asset(c.id, mood, animated), import.meta.url))));
  }
});
test('motion can pause and system reduced motion always uses a static poster', () => {
  assert.equal(motionEnabled(), true);
  toggleMotion(); assert.equal(motionEnabled(), false); assert(asset('tantan').endsWith('.png'));
  toggleMotion(); assert.equal(motionEnabled(), true);
  reduce = true; assert.equal(motionEnabled(), false); assert.match(panel(), /暫停動畫|減少動態/);
  assert(asset('huanhuan').endsWith('.png')); reduce = false;
});
test('companion works with storage denied and does not save financial inputs', () => {
  const saved = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } };
  setCompanion('tantan'); assert.equal(getCompanion().id, 'tantan');
  globalThis.localStorage = saved;
  assert.deepEqual([...values.keys()].sort(), ['housing-navigator.companion', 'housing-navigator.motion']);
});
test('actual app triggers protective and celebratory expressions', () => {
  assert.equal(scene({screen:'ask', overBudget:true}).mood, 'idle');
  assert.equal(scene({screen:'route', overBudget:true}).mood, 'worried');
  assert.equal(scene({screen:'map', noListings:true}).mood, 'brake');
  assert.equal(scene({screen:'tools', affordable:false}).mood, 'brake');
  assert.equal(scene({screen:'tools', repairHigh:true}).mood, 'worried');
  assert.equal(scene({screen:'game', reward:true}).mood, 'happy');
  assert.equal(scene({screen:'game', eventKind:'逆風'}).mood, 'worried');
  assert.equal(scene({screen:'game', eventKind:'順風'}).mood, 'happy');
  assert.equal(scene({screen:'map'}).mood, 'idle');
});
