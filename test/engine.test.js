const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../data.js');
const E = require('../engine.js');
const T0 = Date.UTC(2026, 0, 10, 12);
const DAY = 864e5;
const seeded = (x = 1) => () => ((x = (x * 16807) % 2147483647) / 2147483647);
const knows = (lang, letters, tx = 0) => {
  const s = E.fresh(lang);
  for (const c of letters) Object.assign(E.introduce(s, c, T0), { p: 0.8, n: 6, ms: 1200, tx });
  return s;
};

test('jeder Code ist eindeutig', () => {
  assert.equal(new Set(Object.values(D.CODE)).size, Object.keys(D.CODE).length);
});
test('Merkhilfen haben eine Silbe je Signal und den richtigen Rhythmus', () => {
  for (const lang of ['de', 'en']) for (const c of Object.keys(D.FREQ[lang])) {
    const got = D.HINT[lang][c].split('|').map((x) =>
      (lang === 'de' ? /[oö]/i.test(x) : x === x.toUpperCase()) ? '-' : '.').join('');
    assert.equal(got, D.CODE[c], `${lang} ${c}`);
  }
});
test('Wörter passen zum Alphabet der Sprache', () => {
  for (const lang of ['de', 'en']) {
    for (const w of D.WORDS[lang]) for (const c of E.spell(w)) assert.ok(D.FREQ[lang][c], w);
  }
  assert.deepEqual(E.spell('Spaß'), ['S', 'P', 'A', 'ß']);
});
test('Reihenfolge folgt der Sprache', () => {
  assert.notDeepEqual(E.order('de'), E.order('en'));
  for (const lang of ['de', 'en']) assert.equal(E.order(lang).slice(0, 4).join(''), 'SOEN'); // SOS kennt fast jeder
  assert.ok(E.order('de').includes('Ü') && !E.order('en').includes('Ü'));
  assert.ok(E.order('en').indexOf('H') < E.order('de').indexOf('H'));
  assert.equal(new Set(E.order('de')).size, 40);
  assert.equal(new Set(E.order('en')).size, 36);
});
test('schnelle Antworten festigen mehr, Fehler schwächen, Pausen lassen verblassen', () => {
  const a = E.fresh(), b = E.fresh();
  E.answer(a, 'E', { ok: true, ms: 900, now: T0 });
  E.answer(b, 'E', { ok: true, ms: 6000, now: T0 });
  assert.ok(a.chars.E.p > b.chars.E.p);
  assert.ok(E.strength(a, 'E', T0 + DAY) < a.chars.E.p);
  const p = a.chars.E.p;
  E.answer(a, 'E', { ok: false, guess: 'T', now: T0 });
  assert.ok(a.chars.E.p < p);
  assert.equal(a.conf.ET, 1);
});
test('neuer Buchstabe erst, wenn die alten sitzen', () => {
  const s = E.fresh();
  const [x, y, z] = E.order('de');
  E.introduce(s, x, T0); assert.equal(E.nextNew(s, T0), null);
  s.chars[x].n = 1; s.chars[x].p = 0.7; assert.equal(E.nextNew(s, T0), y);
  E.introduce(s, y, T0); assert.equal(E.nextNew(s, T0), null);
  for (let i = 0; i < 6; i++) { E.answer(s, x, { ok: true, ms: 800, now: T0 }); E.answer(s, y, { ok: true, ms: 800, now: T0 }); }
  assert.equal(E.nextNew(s, T0), z);
  assert.equal(E.nextNew(s, T0 + 30 * DAY), null);
});
test('Sprachwechsel behält gemeinsames Wissen', () => {
  const s = E.fresh('de');
  E.answer(s, 'E', { ok: true, ms: 800, now: T0 }); E.answer(s, 'Ü', { ok: true, ms: 800, now: T0 });
  s.lang = 'en';
  assert.deepEqual(E.active(s), ['E']);
});
test('voller Spielstand passt in ein Cookie und kommt unverändert zurück', () => {
  const s = E.fresh('de');
  Object.assign(s, { xp: 9999999, best: 999, sec: 9999999, shifts: 9999, far: 999999, fish: 7 });
  for (const c of E.ALL) s.chars[c] = { p: 0.987, ms: 14990, n: 99999, ok: 99999, box: 7, at: T0, from: 9999999, done: 99999, tx: 9 };
  for (let i = 0; i < 20; i++) s.conf[E.ALL[i] + E.ALL[i + 1]] = 9;
  for (let i = 0; i < 14; i++) s.hist.push({ d: 20000 + i, n: 9999, ok: 9999, ms: 99999990, t: 9999, sec: 86400 });
  const text = E.encode(s);
  assert.ok(text.length < 3800, `${text.length} Zeichen`);
  assert.equal(encodeURIComponent(text), text);
  assert.deepEqual(E.decode(text), s);
});
test('beschädigter Spielstand wird verworfen statt abzustürzen', () => {
  const ok = E.encode(E.fresh('en'));
  for (const bad of ['', 'x', '2!de', '1!de.0', '1!xx.0.0.0.0.0.0.0.0!!!', ok.replace('0', '%'), '1!de.0.1.50.0.0.0.0.0!zz.1!!']) assert.equal(E.decode(bad), null, bad);
  assert.deepEqual(E.decode(ok), E.fresh('en'));
});
test('erste Wörter gibt es schon mit den ersten fünf Buchstaben', () => {
  for (const lang of ['de', 'en']) {
    const n = E.words(knows(lang, E.order(lang).slice(0, 5)), T0).length;
    assert.ok(n >= 6, `${lang}: ${n}`);
  }
});
test('S und O gelten als gekonnt: sofort E, dann N, dann erst weiter', () => {
  for (const lang of ['de', 'en']) {
    const s = E.fresh(lang);
    E.learnSos(s, T0);
    assert.ok(E.words(s, T0).includes('SOS'));
    assert.equal(E.nextNew(s, T0), 'E'); // S und O müssen nicht erst geübt werden
    E.introduce(s, 'E', T0);
    assert.equal(E.nextNew(s, T0), null); // E soll erst sitzen
    for (let i = 0; i < 3; i++) E.answer(s, 'E', { ok: true, ms: 1200, choices: 3, now: T0 });
    assert.equal(E.nextNew(s, T0), 'N');
    assert.ok(E.unlocks(s, 'N').length >= 4, lang);
    E.introduce(s, 'N', T0);
    assert.equal(E.nextNew(s, T0), null); // auch N soll erst sitzen
  }
});
test('wer S oder O doch nicht kann, übt sie nach', () => {
  const s = E.fresh('de');
  E.learnSos(s, T0);
  E.answer(s, 'O', { ok: false, guess: 'S', now: T0 });
  assert.equal(E.nextNew(s, T0), null);
});
test('jeder der ersten Buchstaben schaltet neue Wörter frei', () => {
  for (const lang of ['de', 'en']) {
    const s = knows(lang, 'SO');
    for (const c of E.order(lang).slice(2, 10)) {
      const w = E.unlocks(s, c);
      assert.ok(w.length > 0, `${lang} ${c}`);
      assert.ok(w.every((x) => E.spell(x).includes(c)));
      E.introduce(s, c, T0).p = 0.8;
    }
  }
});
test('Spielstand von vor der Bestweite bleibt lesbar', () => {
  assert.deepEqual(E.decode('1!de.0.1.50.1.a.b.c.d!!!'), { ...E.fresh('de'), placed: 1, xp: 10, best: 11, sec: 12, shifts: 13 });
});
test('erstes Wort ist SOS, dann bringt jedes neue Zeichen gleich ein kurzes Wort mit', () => {
  for (const lang of ['de', 'en']) {
    const s = E.fresh(lang);
    assert.equal(E.nextWord(s, T0), 'SOS');
    assert.ok(!E.hidden(s, 'S', T0)); // beim ersten Mal sind die Pfähle zu sehen
    const w = E.nextWord(s, T0, 'SOS');
    assert.ok(E.spell(w).includes('E') && w.length <= 4, w);
  }
});
test('Wörter enthalten nur eingeführte Zeichen und wiederholen sich nicht direkt', () => {
  const s = knows('de', E.order('de').slice(0, 9)), rng = seeded(5), seen = new Set();
  let last = null;
  for (let i = 0; i < 200; i++) {
    const w = E.nextWord(s, T0, last, rng);
    assert.ok(E.spell(w).every((c) => s.chars[c]), w);
    if (w.length > 1) assert.notEqual(w, last);
    seen.add(last = w);
  }
  assert.ok(seen.size >= 10);
});
test('Pfähle verschwinden nach zwei Treffern und kommen nach einem Fehler zurück', () => {
  const s = E.fresh('de');
  E.introduce(s, 'E', T0);
  for (let i = 0; i < 2; i++) { E.answer(s, 'E', { ok: true, choices: 3, now: T0 }); E.sent(s, 'E', true, T0); }
  assert.ok(E.hidden(s, 'E', T0));
  E.sent(s, 'E', false, T0);
  assert.ok(!E.hidden(s, 'E', T0));
});
test('simulierter Neuling lernt beim Hüpfen stetig dazu, Könner noch schneller', () => {
  const run = (skill) => {
    const s = E.fresh('de'), rng = seeded(3);
    let now = T0, last = null;
    for (let i = 0; i < 120; i++) {
      last = E.nextWord(s, now, last, rng);
      for (const c of E.spell(last)) {
        now += 4000;
        const hid = E.hidden(s, c, now), ok = !hid || rng() < skill;
        if (hid || ok) E.answer(s, c, { ok, ms: hid ? 1500 : null, choices: hid ? 99 : 3, now });
        E.sent(s, c, ok, now);
      }
    }
    return E.active(s).length;
  };
  const novice = run(0.75), pro = run(1);
  assert.ok(novice >= 10 && pro > novice, `${novice} ${pro}`);
});
test('Wörter mit schwachen Zeichen kommen häufiger dran', () => {
  const s = knows('de', 'SOEN'), rng = seeded(8);
  s.chars.N.p = 0.6;
  s.chars.O.p = 0.95;
  const count = { N: 0, O: 0 };
  for (let i = 0; i < 400; i++) for (const c of new Set(E.spell(E.nextWord(s, T0, null, rng)))) if (c in count) count[c]++;
  assert.ok(count.N > count.O, JSON.stringify(count));
});
test('vor dem Hafen kommt kein neues Zeichen mehr, danach wieder', () => {
  const s = knows('de', 'SOEN'), before = E.active(s).length;
  for (let fish = E.CHAPTER - 2; fish < E.CHAPTER; fish++) {
    s.fish = fish;
    E.nextWord(s, T0);
    assert.equal(E.active(s).length, before);
  }
  s.fish = E.CHAPTER;
  E.nextWord(s, T0);
  assert.equal(E.active(s).length, before + 1);
});
test('Etappe: zählt bis zum Hafen und beginnt dann neu', () => {
  const at = (fish) => E.leg({ ...E.fresh('de'), fish });
  assert.deepEqual(at(0), { harbour: 0, done: 0, arrived: false });
  assert.deepEqual(at(9), { harbour: 0, done: 9, arrived: false });
  assert.deepEqual(at(10), { harbour: 1, done: 0, arrived: true });
  assert.deepEqual(at(23), { harbour: 2, done: 3, arrived: false });
});
