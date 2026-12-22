{
  const D = window.MorseData, E = window.MorseEngine, TEXTS = window.MorseTexts;
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const COOKIE = 'moewenfunk';

  // ---------- Speichern: Cookie, sonst localStorage (z. B. bei file://) ----------
  const store = {
    where: 'none',
    cookie() {
      try { return document.cookie.split('; ').find((x) => x.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) ?? null; } catch { return null; }
    },
    setCookie(value, age) {
      try { document.cookie = `${COOKIE}=${value}; max-age=${age}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; } catch { /* gesperrt */ }
    },
    local(fn) { try { return fn(localStorage); } catch { return null; } },
    load() {
      return E.decode(this.cookie() ?? '') ?? E.decode(this.local((l) => l.getItem(COOKIE)) ?? '');
    },
    save(s) {
      const text = E.encode(s);
      this.setCookie(text, 31536000);
      if (this.cookie() === text) {
        this.where = 'cookie';
        this.local((l) => l.removeItem(COOKIE));
      } else {
        this.where = this.local((l) => (l.setItem(COOKIE, text), l.getItem(COOKIE) === text)) ? 'local' : 'none';
      }
    },
    clear() {
      this.setCookie('', 0);
      this.local((l) => l.removeItem(COOKIE));
    },
  };
  const browserLang = () => ((navigator.language || '').toLowerCase().startsWith('de') ? 'de' : 'en');
  let S = store.load() ?? E.fresh(browserLang());

  // ---------- Texte und Zahlen ----------
  const t = (key, vars = {}) => TEXTS[S.lang][key].replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  const unit = (key, n) => TEXTS[S.lang].unit[key].replace('{n}', num(n));
  const num = (n, opt) => new Intl.NumberFormat(S.lang, opt).format(n);
  const secs = (ms) => unitText(num(ms / 1000, { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const unitText = (n) => TEXTS[S.lang].unit.s.replace('{n}', n);
  const percent = (x) => num(x, { style: 'percent', maximumFractionDigits: 1 });
  function duration(sec) {
    const s = Math.round(sec), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    if (d) return [d === 1 ? TEXTS[S.lang].unit.d1 : unit('d', d), h && unit('h', h)].filter(Boolean).join(' ');
    if (h) return [unit('h', h), m && unit('m', m)].filter(Boolean).join(' ');
    if (m) return [unit('m', m), m < 10 && s % 60 && unit('s', s % 60)].filter(Boolean).join(' ');
    return unit('s', s);
  }
  const code = (seq) => `<span class="code">${[...seq].map((x) => `<i class="${x === '-' ? 'l' : ''}"></i>`).join('')}</span>`;
  const hintHtml = (c) => {
    const h = D.HINT[S.lang][c];
    if (!h) return `<p>${t('digitRule')}</p>`;
    // Silben direkt aneinander, lange betont. Englische Hilfen sind Wortgruppen.
    const parts = h.split('|').map((x, i) => (D.CODE[c][i] === '-' ? `<b>${x}</b>` : x));
    return `<p class="hint">${parts.join('·')}</p><p class="small">${t('rhythm')}</p>`;
  };

  // ---------- Ton ----------
  let ctx = null, voice = null;
  function wake() {
    if (!S.sound) return;
    if (!ctx) {
      // iPhone: auch bei stumm geschaltetem Klingelton spielen, wie ein Video.
      try { navigator.audioSession.type = 'playback'; } catch { /* kennt der Browser nicht */ }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function tone(freq) {
    if (!ctx || !S.sound) return null;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    return { osc, gain };
  }
  // Weiche Flanken verhindern Knacken.
  const ramp = (g, at, to) => g.gain.setTargetAtTime(to, at, 0.003);
  function hush() {
    if (voice) { ramp(voice.gain, ctx.currentTime, 0); voice.osc.stop(ctx.currentTime + 0.05); voice = null; }
  }
  function beep(sec) {
    const v = tone(620);
    if (!v) return;
    ramp(v.gain, ctx.currentTime, 0.25);
    ramp(v.gain, ctx.currentTime + sec, 0);
    v.osc.stop(ctx.currentTime + sec + 0.05);
  }
  // Zeichen im Logbuch anhören.
  function play(c) {
    hush();
    voice = tone(620);
    if (!voice) return;
    const dit = 1.2 / E.tempo(S, Date.now());
    let at = ctx.currentTime + 0.05;
    for (const x of D.CODE[c]) {
      const len = x === '-' ? 3 * dit : dit;
      ramp(voice.gain, at, 0.25);
      ramp(voice.gain, at + len, 0);
      at += len + dit;
    }
    voice.osc.stop(at + 0.1);
  }
  const SOUNDS = { yum: ['triangle', [520, 660, 880], 0.09], splash: ['sine', [260, 170, 90], 0.08], harbour: ['triangle', [392, 523, 659, 784, 659], 0.2] };
  function sound(name) {
    const v = tone(1);
    if (!v) return;
    const [type, notes, step] = SOUNDS[name], n = ctx.currentTime;
    v.osc.type = type;
    notes.forEach((f, i) => v.osc.frequency.setValueAtTime(f, n + i * step));
    ramp(v.gain, n, 0.14);
    ramp(v.gain, n + notes.length * step, 0);
    v.osc.stop(n + notes.length * step + 0.1);
  }

  // ---------- Spiel ----------
  let harbourTimer = 0;
  const describe = (seq) => [...seq].map((x) => t(x === '.' ? 'short' : 'long')).join(', ');
  const game = window.MorseHop({
    E, D, svg: $('world'), key: $('key'), plate: $('plate'), S: () => S, calm, sound,
    save: () => store.save(S),
    // Ton, solange die Taste gedrückt ist.
    tone() {
      wake();
      const v = tone(620);
      if (!v) return () => {};
      ramp(v.gain, ctx.currentTime, 0.25);
      const from = performance.now(), silent = ctx.state !== 'running';
      return () => {
        ramp(v.gain, ctx.currentTime, 0);
        v.osc.stop(ctx.currentTime + 0.05);
        // Touch-Geräte erlauben Ton erst beim Loslassen: den ersten Ton dann nachholen.
        if (silent) { const len = performance.now() - from; ctx.resume().then(() => beep(len / 1000)).catch(() => {}); }
      };
    },
    caught: drawFish, harbour,
    // Unsichtbar, für Vorleseprogramme.
    spoken: (c, seq, shown) => { $('spoken').textContent = shown ? `${c}: ${describe(seq)}` : c; },
  });
  function drawFish() {
    const { done, arrived } = E.leg(S), n = arrived && $('fish').textContent ? E.CHAPTER : done;
    $('fish').textContent = num(S.fish);
    drawLeg(n);
  }
  // Weg bis zum Hafen: ein Punkt je Wort, am Ende der Leuchtturm.
  function drawLeg(done) {
    $('leg').firstElementChild.innerHTML = Array.from({ length: E.CHAPTER }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('');
    $('leg').classList.toggle('there', done === E.CHAPTER);
    $('leg').setAttribute('aria-label', t('leg', { n: num(done), max: num(E.CHAPTER) }));
  }
  // Angekommen: alles gespeichert, die Möwe schläft. Weiter geht es nur mit Absicht.
  function harbour(n, fresh, go) {
    store.save(S);
    document.body.classList.add('resting');
    $('harbour').hidden = false;
    $('harbour-title').textContent = t('harbour', { n: num(n) });
    $('harbour-new').innerHTML = fresh.map((c) => `<span><b>${c}</b>${code(D.CODE[c])}</span>`).join('');
    $('harbour-text').textContent = t('harbourText', { t: duration(E.today(S, Date.now()).sec) });
    $('harbour-go').hidden = true;
    // Knopf erst später, damit kein Schwung vom Morsen ihn auslöst.
    const b = $('harbour-go');
    b.onclick = () => { leaveHarbour(); drawLeg(0); go(); };
    clearTimeout(harbourTimer);
    harbourTimer = setTimeout(() => { b.hidden = false; if (!$('menu').open) b.focus({ preventScroll: true }); }, 1500);
  }
  function leaveHarbour() {
    clearTimeout(harbourTimer);
    document.body.classList.remove('resting');
    $('harbour').hidden = true;
    document.activeElement?.blur();
  }
  function restart() {
    leaveHarbour();
    $('fish').textContent = '';
    drawFish();
    game.start();
    store.save(S);
  }

  // Der ganze Bildschirm ist Taste, ebenso Leertaste und Enter.
  const stage = $('stage');
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    try { stage.setPointerCapture(e.pointerId); } catch { /* synthetisch */ }
    game.press();
  });
  stage.addEventListener('pointerup', () => game.release());
  stage.addEventListener('pointercancel', () => game.release(true));
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, wake, true);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  const isKey = (e) => e.code === 'Space' || (e.code === 'Enter' && e.target === $('key'));
  const elsewhere = (e) => $('menu').open || (e.target.closest?.('button') && e.target !== $('key'));
  addEventListener('keydown', (e) => {
    if (!isKey(e) || elsewhere(e)) return;
    e.preventDefault();
    if (!e.repeat) game.press();
  });
  addEventListener('keyup', (e) => { if (isKey(e) && !elsewhere(e)) { e.preventDefault(); game.release(); } });
  const rest = () => { game.rest(); hush(); };
  const go = () => { if (!$('menu').open && !document.hidden) game.go(); };
  addEventListener('blur', rest);
  addEventListener('focus', go);
  document.addEventListener('visibilitychange', () => (document.hidden ? rest() : go()));

  // ---------- Logbuch ----------
  let picked = null;
  function drawBook() {
    const now = Date.now(), o = E.order(S.lang), solid = o.filter((c) => E.isSolid(S.chars[c])).length;
    const rank = Math.min(6, solid === 0 ? 0 : 1 + Math.floor(solid / 6));
    $('numbers').innerHTML = `<div><strong>${num(E.coverage(S), { style: 'percent' })}</strong>${t('nCover')}</div>
      <div><strong>${num(solid)}</strong>${t('nSolid', { n: num(o.length) })}</div>
      <div><strong>${duration(S.sec)}</strong>${t('nTime')}</div>
      <div><strong>${TEXTS[S.lang].ranks[rank]}</strong>${t('nRank', { n: num(S.fish) })}</div>`;
    $('tiles').innerHTML = o.map((c) => {
      const k = S.chars[c];
      return `<button data-c="${c}" class="${k ? '' : 'new'}" aria-pressed="${c === picked}"><strong>${c}</strong>${code(D.CODE[c])}
        ${k ? `<span class="bar"><i style="width:${Math.round(E.strength(S, c, now) * 100)}%"></i></span><span>${k.ms ? secs(k.ms) : '–'}</span>` : ''}</button>`;
    }).join('');
    detail();
    const days = S.hist.filter((h) => h.t).slice(-7), max = Math.max(...days.map((h) => h.ms / h.t));
    const todayNo = E.today(E.fresh(), now).d;
    const name = (d) => (d === todayNo ? t('today') : new Intl.DateTimeFormat(S.lang, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d * 864e5));
    $('days').innerHTML = days.length ? days.map((h) => `<div class="day"><span>${name(h.d)}</span><i style="width:${Math.max(2, (h.ms / h.t / max) * 100)}%"></i><span>${secs(h.ms / h.t)}</span></div>`).join('') : `<p>${t('noDays')}</p>`;
  }
  function detail() {
    const c = picked;
    if (!c || !E.order(S.lang).includes(c)) { $('detail').innerHTML = ''; return; }
    const k = S.chars[c], f = D.FREQ[S.lang][c], facts = [];
    if (f) facts.push(t('freq', { p: percent(f / 100) }));
    if (!k) facts.push(t('notYet'));
    if (k?.ms) facts.push(t('time', { t: secs(k.ms) }));
    if (k?.done > 1) facts.push(t('took', { t: duration(k.done) }));
    $('detail').innerHTML = `${hintHtml(c)}<p>${facts.join(' ')}</p>`;
  }
  $('tiles').addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    wake();
    picked = b.dataset.c;
    play([picked]);
    for (const x of $('tiles').children) x.setAttribute('aria-pressed', x === b);
    detail();
  });

  // ---------- Menü und Sprache ----------
  function applyLang() {
    root.lang = S.lang;
    document.title = t('title');
    for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
    for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
    for (const l of ['de', 'en']) $('lang-' + l).setAttribute('aria-pressed', l === S.lang);
    $('sound').setAttribute('aria-pressed', !!S.sound);
    $('where').textContent = TEXTS[S.lang].where[store.where];
  }
  for (const l of ['de', 'en']) $('lang-' + l).onclick = (e) => {
    e.currentTarget.blur(); // sonst drückt die Leertaste diesen Knopf
    if (S.lang === l) return;
    S.lang = l;
    applyLang();
    restart();
  };
  $('open-menu').onclick = () => { rest(); $('sure').hidden = true; applyLang(); drawBook(); $('menu').showModal(); $('menu').scrollTop = 0; };
  $('close-menu').onclick = () => $('menu').close();
  $('menu').addEventListener('close', () => { hush(); document.activeElement?.blur(); go(); });
  $('sound').onclick = (e) => {
    e.currentTarget.blur(); // sonst drückt die Leertaste diesen Knopf
    hush();
    S.sound = S.sound ? 0 : 1;
    store.save(S);
    applyLang();
    wake();
    if (S.sound) sound('yum'); // hörbare Bestätigung
  };
  $('reset').onclick = () => { $('sure').hidden = false; $('reset-no').focus(); };
  $('reset-no').onclick = () => { $('sure').hidden = true; };
  $('reset-yes').onclick = () => {
    store.clear();
    S = E.fresh(S.lang);
    picked = null;
    applyLang();
    restart();
    $('menu').close();
  };

  applyLang();
  restart();
}
