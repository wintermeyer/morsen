// Die Möwe hüpft über Pfähle. Kurzer Druck: kleiner Hüpfer. Langer Druck: weiter Sprung.
// Die Abstände der Pfähle sind der Morsecode.
window.MorseHop = function ({ E, D, svg, key, plate, S, calm, tone, sound, save, caught, spoken, harbour }) {
  const STEP = { '.': 90, '-': 170 };
  const $ = (q) => svg.querySelector(q);
  const wave = (w, h) => `M-200 0${`q${w / 2}-${h} ${w} 0`.repeat(Math.ceil(3600 / w))}V900H-200z`;
  const GULL = `<g class="gull-art" transform="scale(.8) translate(-178 -262)"><path d="M170 262v-14M186 262v-14" stroke="#f08a24" stroke-width="5"/>
    <path d="M118 226q26-34 66-26 34 6 28 34-14 24-46 20-30-4-48-28z" fill="#fff"/><path class="wing" d="M112 222q34-22 72-8-6 28-34 28-22-4-38-20z" fill="#9fb4bd"/><path d="M112 222l-14 2 16 8z" fill="#27404a"/>
    <circle cx="204" cy="182" r="25" fill="#fff"/><path d="M184 196q6 22 28 24l6-20z" fill="#fff"/><path d="M225 176q24 0 30 10-14 4-30 4z" fill="#ffb31f"/><path d="M224 189q18 2 26 1-10 9-24 6z" fill="#e88a10"/>
    <g class="awake"><circle cx="211" cy="176" r="4.5" fill="#0c2b33"/><path d="M203 167l15 3" stroke="#0c2b33" stroke-width="3"/></g><path class="asleep" d="M203 176q8 7 16 0" stroke="#0c2b33" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M181 166q22-20 44-4l3-7q-24-22-50 2z" fill="#0f3e6b"/><path d="M222 160q12 0 16 6l-14 1z" fill="#0c2b33"/></g>`;
  const FISH = '<g class="fish"><path d="M22-12l22-14q-4 14 0 30z" fill="#e0621a"/><path d="M-34-10q28-32 62 0-34 30-62 0z" fill="#ff8a3c"/><path d="M-6-25q8 15 0 29" stroke="#fff8ec" stroke-width="5" fill="none"/><circle cx="-20" cy="-13" r="3.5" fill="#0c2b33"/></g>';
  const cloud = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0q4-30 34-28 14-28 44-16 28-8 34 20 28 0 26 24z"/>`;
  svg.innerHTML = `<rect id="h-sky" x="-20" y="0" width="4000" fill="url(#sky)"/>
    <g class="stars">${[[90, 90], [210, 40], [330, 130], [480, 60], [620, 110], [760, 45], [900, 120], [1080, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('')}</g>
    <g id="h-sky2" class="cloud">${[0, 1, 2, 3].map((i) => cloud(120 + i * 700, 150, 0.9) + cloud(500 + i * 700, 95, 0.6)).join('')}</g>
    <g id="h-far" class="far">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${i * 700 - 100} 20q90-60 200-44 80-30 170 10 90 0 150 34z"/>`).join('')}</g>
    <g id="h-back"><path class="back" d="${wave(120, 16)}"/></g>
    <rect id="h-night" x="-20" y="0" width="4000" height="3000"/>
    <g id="h-world"><g id="h-posts"></g><g id="h-arc"></g><g id="h-gull"><g class="pose">${GULL}</g><g class="zzz"><text x="34" y="-92">z</text><text x="54" y="-116">z</text><text x="80" y="-146">Z</text></g></g></g>
    <g id="h-front"><path class="front" d="${wave(150, 18)}"/></g><g id="h-marks"></g>`;
  const world = $('#h-world'), posts = $('#h-posts'), marks = $('#h-marks'), arc = $('#h-arc'), gull = $('#h-gull'), pose = gull.firstElementChild;
  let W = 700, H = 900, path = 500, cam = -150, prev = 0;
  let word = '', chars = [], at = 0, sec = null, last = null, locked = false, down = 0, timers = [], demoTimer = 0;
  let known = null, fresh = []; // neu in dieser Etappe
  const bird = { x: 0, y: 0, hop: null };
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

  new ResizeObserver(([{ contentRect: r }]) => {
    if (!r.width) return;
    const k = Math.min(r.width / 540, r.height / 520);
    W = r.width / k; H = r.height / k;
    path = Math.min(H * 0.6, H - 150 / k - 70);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('#h-sky').setAttribute('height', path + 30);
    cam = bird.x - W * 0.2;
  }).observe(svg);

  // ---------- Strecke ----------
  const post = (x) => `<g transform="translate(${x} 0)"><g class="post"><path d="M-17 0h34v400h-34z" fill="#8a5a3b"/><path d="M6 0h11v400H6z" fill="#5f3b25"/><path d="M-21-6h42v12h-42z" fill="#b57c52"/></g></g>`;
  const TOWER = '<g transform="translate(14 -4)"><circle class="beam" cy="-222" r="120" fill="url(#glow)"/><path d="M-26 4l8-206h36l8 206z" fill="#fff8ec"/><path d="M-19-172h38l2 44h-42zM-23-84h46l2 44h-50z" fill="#d8352a"/><path d="M4-202h14l8 206H4z" fill="#0c2b33" opacity=".14"/><path d="M-26-208h52v8h-52z" fill="#0c2b33"/><rect class="lamp" x="-14" y="-236" width="28" height="28"/><path d="M-19-236q19-30 38 0z" fill="#d8352a"/></g>';
  const isle = (x, fish, tower) => `<g transform="translate(${x} 0)"><g class="post isle${tower ? ' port' : ''}">${tower ? TOWER : ''}<path d="M-38 6q38-22 76 0l22 400H-60z" fill="#e8c27a"/><path d="M-38 6q38-22 76 0-6 14-20 8-10 10-20 0-12 8-20-2-10 4-16-6z" fill="#4fa564"/>${fish ? `<g transform="translate(0 -34)">${FISH}</g>` : ''}</g></g>`;
  // Baut das nächste Zeichen an die letzte Insel an.
  function build(x) {
    const c = chars[at], seq = D.CODE[c], xs = [];
    // Letztes Zeichen vor dem Hafen: Der Leuchtturm ist das Ziel.
    const port = at === chars.length - 1 && E.leg({ fish: S().fish + 1 }).arrived;
    let p = x, inner = '', signs = '';
    [...seq].forEach((m, i) => {
      const mid = p + STEP[m] / 2;
      p += STEP[m];
      xs.push(p);
      inner += i === seq.length - 1 ? isle(p, at === chars.length - 1, port) : post(p);
      signs += `<rect class="mark" x="${mid - (m === '-' ? 42 : 12)}" y="66" width="${m === '-' ? 84 : 24}" height="24" rx="12"/>`;
    });
    posts.insertAdjacentHTML('beforeend', `<g>${inner}</g>`);
    marks.insertAdjacentHTML('beforeend', `<g>${signs}</g>`);
    for (const g of [posts, marks]) while (g.children.length > 9) g.firstElementChild.remove();
    sec = { c, seq, x, xs, i: 0, posts: [...posts.lastElementChild.querySelectorAll('.post')], marks: [...marks.lastElementChild.children], open: false, missed: false, t0: performance.now(), first: 0, times: [] };
    sec.hidden = E.hidden(S(), c, Date.now());
    if (!sec.hidden) requestAnimationFrame(open);
    else wait();
    drawPlate();
    spoken(c, seq, !sec.hidden);
  }
  function open() {
    if (!sec || sec.open) return;
    sec.open = true;
    sec.posts.forEach((el, i) => { el.style.transitionDelay = `${i * 70}ms`; el.classList.add('up'); });
    sec.marks.forEach((el) => el.classList.add('up'));
    demo(S().fish ? 2500 : 700);
  }
  // Wer zögert, bekommt die Pfähle gezeigt.
  function wait() {
    clearTimeout(demoTimer);
    const s = sec;
    demoTimer = setTimeout(() => {
      if (s !== sec || down || locked) return;
      if (!s.missed) E.sent(S(), s.c, false, Date.now());
      s.missed = true;
      open();
    }, 4000);
  }
  function next() {
    last = word;
    known ??= new Set(E.active(S()));
    word = E.nextWord(S(), Date.now(), last);
    chars = E.spell(word);
    for (const c of E.active(S())) if (!known.has(c)) { known.add(c); fresh.push(c); }
    at = 0;
  }
  function drawPlate() {
    plate.innerHTML = chars.map((c, i) => `<b class="${i < at ? 'got' : i === at ? 'now' : ''}">${c}</b>`).join('');
  }

  // ---------- Taste ----------
  const base = () => (sec.i ? sec.xs[sec.i - 1] : sec.x);
  function aim(on, long = false) {
    key.classList.toggle('down', on);
    key.classList.toggle('long', on && long);
    pose.classList.toggle('duck', on);
    if (!on) { arc.innerHTML = ''; return; }
    const x = base(), d = STEP[long ? '-' : '.'];
    arc.innerHTML = `<path d="M${x} -40Q${x + d / 2} ${-60 - d * 0.75} ${x + d} -14"/><ellipse cx="${x + d}" cy="-2" rx="28" ry="10"/>`;
  }
  let longTimer = 0, stopTone = null;
  function press() {
    if (locked || down || !sec) return;
    stopDemo();
    down = performance.now();
    sec.first ||= down;
    stopTone = tone();
    aim(true);
    longTimer = setTimeout(() => aim(true, true), S().thr);
  }
  function release(cancel = false) {
    if (!down) return;
    const len = performance.now() - down;
    down = 0;
    clearTimeout(longTimer);
    stopTone?.();
    aim(false);
    if (cancel) return sec.open ? demo(2500) : wait();
    signal(len >= S().thr ? '-' : '.', len);
  }
  // Die Geisterhand macht den nächsten Hüpfer vor.
  function stopDemo() {
    clearTimeout(demoTimer);
    if (key.classList.contains('demo')) { key.classList.remove('demo'); aim(false); }
  }
  function demo(ms) {
    stopDemo();
    const step = () => {
      if (!sec?.open || locked || down) return;
      const long = sec.seq[sec.i] === '-';
      key.classList.add('demo');
      demoTimer = setTimeout(() => {
        aim(true);
        demoTimer = setTimeout(() => {
          if (long) aim(true, true);
          demoTimer = setTimeout(() => { aim(false); demoTimer = setTimeout(step, 700); }, long ? 600 : 60);
        }, long ? S().thr : 120);
      }, 250);
    };
    demoTimer = setTimeout(step, ms);
  }

  // ---------- Spielregel ----------
  function signal(m, len) {
    const s = sec, x = base();
    if (s.seq[s.i] !== m) return splash(x + STEP[m]);
    s.times.push(len);
    s.posts[s.i].style.transitionDelay = '0ms';
    s.posts[s.i].classList.add('up');
    s.marks[s.i].classList.add('up', 'done');
    hop(s.xs[s.i], 0, m === '-' ? 330 : 230, m === '-' ? 120 : 65);
    s.i++;
    if (s.i < s.seq.length) return s.open ? demo(S().fish ? 2500 : 900) : wait();
    solved();
  }
  function solved() {
    const s = sec, st = S(), now = Date.now();
    // Grenze zwischen kurz und lang an die Hand anpassen.
    const short = s.times.filter((_, i) => s.seq[i] === '.'), long = s.times.filter((_, i) => s.seq[i] === '-');
    if (short.length && long.length) st.thr = Math.round(Math.min(320, Math.max(120, st.thr * 0.8 + (Math.max(...short) + Math.min(...long)) / 2 * 0.2)));
    if (!s.missed) {
      E.answer(st, s.c, { ok: true, ms: s.hidden ? s.first - s.t0 : null, choices: s.hidden ? 99 : 3, now });
      E.sent(st, s.c, true, now);
    }
    const spent = Math.min(20, (performance.now() - s.t0) / 1000);
    st.sec += spent;
    E.today(st, now).sec += spent;
    const end = s.xs.at(-1);
    at++;
    if (at === chars.length) {
      const f = s.posts.at(-1).querySelector('.fish');
      drawPlate();
      plate.classList.remove('cheer');
      void plate.offsetWidth;
      plate.classList.add('cheer');
      st.fish++;
      later(() => { f?.classList.add('eaten'); sound('yum'); caught(); }, 330);
      locked = true;
      sec = null;
      const go = () => { locked = false; svg.classList.remove('night'); next(); build(end); };
      if (E.leg(st).arrived) later(() => { svg.classList.add('night'); sound('harbour'); harbour(E.leg(st).harbour, fresh, go); fresh = []; }, 1100);
      else later(go, 1000);
    } else build(end);
    save();
  }
  // Daneben: ins Wasser, zurück auf die Insel, und jetzt zeigen sich die Pfähle.
  function splash(x) {
    const s = sec, st = S(), now = Date.now();
    locked = true;
    if (!s.missed) {
      if (s.hidden) E.answer(st, s.c, { ok: false, now });
      E.sent(st, s.c, false, now);
      save();
    }
    s.missed = true;
    hop(x, 130, 380, 90);
    later(() => {
      sound('splash');
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('transform', `translate(${x} 50)`);
      g.innerHTML = [-60, -35, -12, 12, 35, 60].map((d, i) => `<circle class="drop" style="--x:${d}px;--y:${-70 - (i % 3) * 35}px" r="${8 + (i % 3) * 3}"/>`).join('');
      marks.append(g);
      later(() => g.remove(), 800);
    }, 300);
    later(() => hop(s.x, 0, 480, 170), 850);
    later(() => {
      locked = false;
      s.i = 0; s.times = [];
      s.marks.forEach((el) => el.classList.remove('done'));
      s.open = false;
      open();
      demo(500);
    }, 1350);
  }
  function hop(x, y, dur, h) { bird.hop = { x0: bird.x, y0: bird.y, x, y, h: calm.matches ? 20 : h, dur, t: performance.now() }; }

  // ---------- Bild ----------
  function frame(now) {
    const dt = Math.min(50, now - prev);
    prev = now;
    const j = bird.hop;
    let tilt = 0;
    if (j) {
      const p = Math.min(1, (now - j.t) / j.dur);
      bird.x = j.x0 + (j.x - j.x0) * p;
      bird.y = j.y0 + (j.y - j.y0) * p * p - j.h * 4 * p * (1 - p);
      tilt = calm.matches ? 0 : (p - 0.5) * 30 * Math.sign(j.x - j.x0);
      if (p === 1) bird.hop = null;
    }
    cam += (bird.x - W * 0.2 - cam) * (1 - Math.exp(-dt / 180));
    gull.setAttribute('transform', `translate(${bird.x} ${bird.y - 5}) rotate(${tilt})`);
    world.setAttribute('transform', `translate(${-cam} ${path})`);
    marks.setAttribute('transform', `translate(${-cam} ${path})`);
    const mod = (a, n) => ((a % n) + n) % n;
    const drift = calm.matches ? 0 : now / 90;
    $('#h-front').setAttribute('transform', `translate(${-mod(cam + drift, 150)} ${path + 44})`);
    $('#h-back').setAttribute('transform', `translate(${-mod(cam * 0.7 - drift, 120)} ${path + 20})`);
    $('#h-far').setAttribute('transform', `translate(${-mod(cam * 0.15, 700)} ${path})`);
    $('#h-sky2').setAttribute('transform', `translate(${-mod(cam * 0.06 + drift * 0.3, 700)} 0)`);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    press, release,
    // Neuer Anfang: Spielstart, Sprachwechsel, Zurücksetzen.
    start() {
      release(true);
      stopDemo();
      timers.forEach(clearTimeout);
      timers = [];
      locked = false;
      posts.innerHTML = `<g>${isle(0)}</g>`;
      posts.querySelector('.post').classList.add('up');
      marks.innerHTML = arc.innerHTML = '';
      Object.assign(bird, { x: 0, y: 0, hop: null });
      cam = -W * 0.2;
      word = '';
      known = null;
      fresh = [];
      svg.classList.remove('night');
      next();
      build(0);
    },
    // Dialog offen oder Fenster weg: Bedenkzeit läuft nicht weiter.
    rest() { release(true); clearTimeout(demoTimer); stopDemo(); },
    go() { if (sec) { sec.t0 = performance.now(); if (sec.open) demo(1500); else wait(); } },
  };
};
