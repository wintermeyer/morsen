// Lernlogik ohne DOM: Gedächtnismodell, Aufgabenwahl, Einstufung, Spielstand-Codierung.
(function (root) {
  const D = typeof module !== 'undefined' && module.exports ? require('./data.js') : root.MorseData;
  const { CODE, FREQ, WORDS } = D;
  const ALL = Object.keys(CODE).sort(); // feste Reihenfolge: Index steht im Cookie
  const DIGITS = [...'1234567890'];
  const FAST = 1800; // ms: Antwort kommt ohne Nachdenken
  const SOLID = 3000; // ms: langsamer gilt nicht als sicher
  const MIN = 60000;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // ---------- Reihenfolge ----------
  function distance(a, b) {
    const row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const t = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = t;
      }
    }
    return row[b.length];
  }
  const similarity = (a, b) => 1 - distance(CODE[a], CODE[b]) / Math.max(CODE[a].length, CODE[b].length);

  // Häufige Buchstaben zuerst, aber nie zwei leicht verwechselbare direkt nacheinander.
  const orders = {};
  function order(lang) {
    if (orders[lang]) return orders[lang];
    const rest = Object.keys(FREQ[lang]).sort((a, b) => FREQ[lang][b] - FREQ[lang][a]);
    // SOS kennt fast jeder. Mit E und N dazu gibt es sofort viele Wörter.
    const out = ['S', 'O', 'E', 'N'];
    for (const c of out) rest.splice(rest.indexOf(c), 1);
    while (rest.length) {
      const last = out.at(-1);
      const score = (c) => FREQ[lang][c] * (last ? 1 - 0.6 * similarity(c, last) : 1);
      const best = rest.slice(0, 4).reduce((a, b) => (score(b) > score(a) ? b : a));
      out.push(best);
      rest.splice(rest.indexOf(best), 1);
    }
    return (orders[lang] = [...out, ...DIGITS]);
  }

  // ---------- Spielstand ----------
  const fresh = (lang = 'de') => ({
    lang, wpm: 0, sound: 1, thr: 180, placed: 0, xp: 0, best: 0, sec: 0, shifts: 0, far: 0, fish: 0,
    chars: {}, conf: {}, hist: [],
  });
  const newChar = (s, now) => ({ p: 0, ms: 0, n: 0, ok: 0, box: 0, at: now, from: Math.round(s.sec), done: 0, tx: 0 });
  const introduce = (s, c, now) => (s.chars[c] ??= newChar(s, now));
  const active = (s, lang = s.lang) => order(lang).filter((c) => s.chars[c]);

  // Vergessenskurve: Halbwertszeit 1 Tag, verdoppelt sich mit jeder sicheren Wiederholung.
  function strength(s, c, now) {
    const k = s.chars[c];
    if (!k) return 0;
    return k.p * 2 ** (-Math.max(0, now - k.at) / (24 * 60 * MIN * 2 ** k.box));
  }
  const isSolid = (k) => !!k && k.p >= 0.8 && k.ms > 0 && k.ms <= SOLID;

  // Anteil der Buchstaben eines normalen Textes, die sicher sitzen.
  function coverage(s, lang = s.lang) {
    let sum = 0, all = 0;
    for (const [c, f] of Object.entries(FREQ[lang])) {
      all += f;
      if (isSolid(s.chars[c])) sum += f;
    }
    return sum / all;
  }

  const day = (now) => {
    const d = new Date(now);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  };
  function today(s, now) {
    const d = day(now);
    let h = s.hist.at(-1);
    if (!h || h.d !== d) {
      h = { d, n: 0, ok: 0, ms: 0, t: 0, sec: 0 };
      s.hist.push(h);
      if (s.hist.length > 14) s.hist.shift();
    }
    return h;
  }

  // Ergebnis einer Abfrage. ms = Bedenkzeit (null: nicht gemessen).
  function answer(s, c, { ok, ms = null, guess = null, choices = 99, now }) {
    const k = introduce(s, c, now);
    const was = strength(s, c, now);
    const wasSolid = isSolid(k);
    const h = today(s, now);
    k.n++;
    h.n++;
    if (ok) {
      const speed = ms === null ? 0.18 : ms <= FAST ? 0.32 : ms <= SOLID ? 0.24 : 0.15;
      k.p = was + (1 - was) * speed * (choices <= 4 ? 0.85 : 1);
      k.ok++;
      h.ok++;
      if (ms !== null) {
        const m = clamp(ms, 150, 15000);
        k.ms = k.ms ? k.ms * 0.7 + m * 0.3 : m;
        h.ms += m;
        h.t++;
      }
      // Nur Abstand festigt: höchstens eine Stufe je halbe Halbwertszeit.
      if (k.p >= 0.75 && (k.box === 0 || now - k.at > 12 * 60 * MIN)) k.box = Math.min(7, k.box + 1);
      for (const key of Object.keys(s.conf)) {
        if (key[0] === c && !(s.conf[key] = s.conf[key] >> 1)) delete s.conf[key];
      }
    } else {
      k.p = was * 0.55;
      k.box = Math.max(0, k.box - 1);
      if (guess && guess !== c && CODE[guess]) {
        const key = c + guess;
        s.conf[key] = Math.min(9, (s.conf[key] || 0) + 1);
        const keys = Object.keys(s.conf);
        if (keys.length > 20) delete s.conf[keys.reduce((a, b) => (s.conf[b] < s.conf[a] ? b : a))];
      }
    }
    k.at = now;
    const mastered = !wasSolid && isSolid(k) && !k.done;
    if (mastered) k.done = Math.max(1, Math.round(s.sec) - k.from);
    return { mastered };
  }
  // Selbst funken wird getrennt gezählt: hören können heißt nicht geben können.
  function sent(s, c, ok, now) {
    const k = introduce(s, c, now);
    k.tx = clamp(k.tx + (ok ? 1 : -2), 0, 9);
  }

  // ---------- Aufgabenwahl ----------
  // Neuer Buchstabe erst, wenn höchstens einer noch wackelt. Ganz am Anfang einer nach dem anderen.
  function nextNew(s, now) {
    const weak = active(s).filter((c) => strength(s, c, now) < 0.6 || !s.chars[c].n);
    if (weak.length > (active(s).length <= 4 ? 0 : 1)) return null;
    return order(s.lang).find((c) => !s.chars[c]) ?? null;
  }
  // S und O gelten als gekonnt. Stimmt das nicht, holt der erste Fehler sie in die Übung zurück.
  function learnSos(s, now) {
    for (const c of 'SO') Object.assign(introduce(s, c, now), { p: 0.75, n: 1, ok: 1, box: 1 });
  }
  function weight(s, c, now) {
    const k = s.chars[c];
    const conf = Object.entries(s.conf).reduce((a, [key, n]) => a + (key[0] === c ? n : 0), 0);
    return 0.15 + 2 * (1 - strength(s, c, now)) + (k.ms > 2500 ? 0.5 : 0) + (k.n ? 0 : 1)
      + ((FREQ[s.lang][c] || 1) / 16) * 0.6 + Math.min(conf, 3) * 0.3;
  }
  function pickBy(list, weigh, rng) {
    const w = list.map(weigh);
    let r = rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) if ((r -= w[i]) < 0) return list[i];
    return list.at(-1);
  }
  const spell = (w) => [...w].map((c) => (c === 'ß' ? c : c.toUpperCase()));
  function words(s, now) {
    const can = new Set(active(s).filter((c) => strength(s, c, now) >= 0.45));
    return [...new Set(WORDS[s.lang])].filter((w) => spell(w).every((c) => can.has(c)));
  }
  // Wörter, die mit dem neuen Buchstaben c möglich werden, kurze zuerst.
  function unlocks(s, c) {
    const can = new Set([...active(s), c]);
    return [...new Set(WORDS[s.lang])]
      .filter((w) => { const x = spell(w); return x.includes(c) && x.every((y) => can.has(y)); })
      .sort((a, b) => a.length - b.length);
  }
  // Kann der Spieler das Zeichen auswendig? Dann bleiben die Pfähle unter Wasser.
  const hidden = (s, c, now) => s.chars[c].tx >= 2 && strength(s, c, now) >= 0.25;
  // Nach je zehn Wörtern kommt ein Hafen: ein guter Moment zum Aufhören.
  const CHAPTER = 10;
  const leg = (s) => ({ harbour: Math.floor(s.fish / CHAPTER), done: s.fish % CHAPTER, arrived: s.fish > 0 && s.fish % CHAPTER === 0 });
  // Nächstes Wort: SOS, dann ein kurzes mit dem neuen Zeichen, sonst eins mit wackligen Zeichen.
  function nextWord(s, now, last = null, rng = Math.random) {
    if (!active(s).length) { learnSos(s, now); return 'SOS'; }
    // Die letzten beiden Wörter vor dem Hafen bringen nichts Neues, damit die Etappe mit Können endet.
    const c = leg(s).done < CHAPTER - 2 ? nextNew(s, now) : null;
    if (c) {
      introduce(s, c, now);
      const easy = unlocks(s, c).filter((w) => w !== last && w.length <= 4).slice(0, 4);
      return easy.length ? easy[Math.floor(rng() * easy.length)] : c;
    }
    const target = pickBy(active(s), (x) => weight(s, x, now), rng);
    const list = unlocks(s, target).filter((w) => w !== last && (w.length <= 5 || spell(w).every((x) => s.chars[x].tx >= 4)));
    return list.length ? pickBy(list, (w) => spell(w).reduce((a, x) => a + weight(s, x, now), 0) / w.length, rng) : target;
  }

  // Zeichentempo von Anfang an zügig, damit man Klänge lernt statt Punkte zu zählen.
  function tempo(s, now) {
    if (s.wpm) return s.wpm;
    const a = active(s);
    const avg = a.length ? a.reduce((x, c) => x + strength(s, c, now), 0) / a.length : 0;
    return Math.round(14 + 6 * avg + 5 * Math.min(1, a.length / 30));
  }
  // ---------- Cookie-Format ----------
  // Ein Cookie fasst rund 4 KB, deshalb Zahlen zur Basis 36 statt JSON.
  const b = (n) => Math.max(0, Math.round(n)).toString(36);
  const u = (x) => {
    if (!/^[0-9a-z]+$/.test(x ?? '')) throw new Error('bad number');
    return parseInt(x, 36);
  };
  function encode(s) {
    const head = [s.lang, b(s.wpm), b(s.sound), b(s.thr), b(s.placed), b(s.xp), b(s.best), b(s.sec), b(s.shifts), b(s.far), b(s.fish)].join('.');
    const chars = Object.entries(s.chars).map(([c, k]) =>
      [ALL.indexOf(c), k.p * 1000, k.ms / 10, k.n, k.ok, k.box, k.at / MIN, k.from, k.done, k.tx].map(b).join('.')).join('_');
    const conf = Object.entries(s.conf).map(([key, n]) => [ALL.indexOf(key[0]), ALL.indexOf(key[1]), n].map(b).join('.')).join('_');
    const hist = s.hist.map((h) => [h.d, h.n, h.ok, h.ms / 10, h.t, h.sec].map(b).join('.')).join('_');
    return ['1', head, chars, conf, hist].join('!');
  }
  // Liefert null bei fehlendem oder beschädigtem Stand.
  function decode(text) {
    try {
      const [v, head, chars, conf, hist] = text.split('!');
      if (v !== '1') return null;
      const [lang, ...n] = head.split('.');
      if (!FREQ[lang]) return null;
      const s = fresh(lang);
      [s.wpm, s.sound, s.thr, s.placed, s.xp, s.best, s.sec, s.shifts, s.far = 0, s.fish = 0] = n.map(u);
      if (n.length < 8) return null; // ältere Stände haben weniger Felder
      const rows = (x) => (x ? x.split('_').map((r) => r.split('.').map(u)) : []);
      for (const [i, p, ms, cnt, ok, box, at, from, done, tx] of rows(chars)) {
        if (!ALL[i] || tx === undefined) return null;
        s.chars[ALL[i]] = { p: Math.min(1, p / 1000), ms: ms * 10, n: cnt, ok, box, at: at * MIN, from, done, tx };
      }
      for (const [i, j, cnt] of rows(conf)) if (ALL[i] && ALL[j]) s.conf[ALL[i] + ALL[j]] = cnt;
      s.hist = rows(hist).map(([d, cnt, ok, ms, t, sec]) => ({ d, n: cnt, ok, ms: ms * 10, t, sec }));
      return s;
    } catch {
      return null;
    }
  }

  const api = {
    ALL, FAST, SOLID, order, similarity, fresh, introduce, active, strength, isSolid, coverage, today, answer, sent,
    nextNew, learnSos, spell, words, unlocks, hidden, CHAPTER, leg, nextWord, tempo, encode, decode,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MorseEngine = api;
})(typeof window === 'undefined' ? globalThis : window);
