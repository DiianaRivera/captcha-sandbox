// Secret mini-game, "CAT ATTACK!": click the flying cat on the homepage to play.
// Fly the tabby and shoot cherries at robots. Levels get harder, every 5th level has a boss,
// and destroyed robots drop boosters. Includes an original chiptune soundtrack made with Web Audio.

const catGame = (() => {
  // ===========================================================================
  // Pixel art. The cat is also used by the homepage's flying cat.
  // ===========================================================================
  // Grey-brown tabby surfing a floppy disk: dark stripes, green eyes, pink nose, white muzzle and paws.
  const art = [
    '...................O.......O..',
    '..................OEO.....OEO.',
    '..................OOODODODOOO.',
    '..................OOOODODOOOO.',
    '..DD..............OOGKOOOGKOO.',
    '..OO..............OOOOWPWOOOO.',
    '...DD.............OOOWWWWWOOO.',
    '...OO..............OOOWWWOOO..',
    '....DD..OOOOOOOOOOOOOOOOOOO...',
    '.....OOODOODOODOODOOOOOOOO....',
    '.......OODOODOODOODOOOOOOO....',
    '.......LLLLLLLLLLLLLLLLLLL....',
    '.......OO..OO.......OO..OO....',
    '.......WW..WW.......WW..WW....',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
    'BSSSSSSSSSBBBBBBBBBBYYYYYYYYB.',
    'BSSSKSSSSSBBBBBBBBBBYYYYYYYYB.',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
  ];
  const colors = {
    O: '#7d6b57', D: '#3b3027', L: '#a99780', W: '#f1ece2', G: '#a7bd86', K: '#111',
    P: '#d98c84', E: '#d7a196', B: '#24c', S: '#ccd', Y: '#fff',
  };
  const BODY_ROW = 8; // the rainbow trail lines up with the cat's body, rows 8-13

  const CHERRY = [
    '......GG.',
    '.....GG..',
    '....G.G..',
    '...G...G.',
    '.RRR..RRR',
    'RRWRRRRWR',
    'RRRRRRRRR',
    '.DDD..DDD',
  ];
  const CHERRY_COLORS = { G: '#2a9d2a', R: '#e0102f', W: '#ffb3c1', D: '#9a0a20' };

  const ROBOT = [
    '.....AA.....',
    '.....MM.....',
    '.MMMMMMMMMM.',
    '.MLLLLLLLLM.',
    '.MLEELLEELM.',
    '.MLEELLEELM.',
    '.MLLLLLLLLM.',
    '.MLKKKKKKLM.',
    '.MMMMMMMMMM.',
    '...MM..MM...',
    '..MMM..MMM..',
  ];
  const SHOOTER = [
    '......AA....',
    '......MM....',
    '..MMMMMMMMM.',
    '..MLLLLLLLM.',
    '..MLEELEELM.',
    'KKMLLLLLLLM.',
    'KKMLKKKKKLM.',
    '..MLLLLLLLM.',
    '..MMMMMMMMM.',
    '...MMM.MMM..',
    '..MMMM.MMMM.',
  ];
  const DART = [
    '....MMMMM.',
    '..MMLLLLMM',
    'MMLEELLLLM',
    'MMLEELLLLM',
    '..MMLLLLMM',
    '....MMMMM.',
  ];
  const BOSS = [
    '........AAAA........',
    '.........MM.........',
    '..MMMMMMMMMMMMMMMM..',
    '.MMLLLLLLLLLLLLLLMM.',
    '.MLLLLLLLLLLLLLLLLM.',
    '.MLLEEEELLLLEEEELLM.',
    '.MLLEKKELLLLEKKELLM.',
    '.MLLEEEELLLLEEEELLM.',
    '.MLLLLLLLLLLLLLLLLM.',
    '.MLLKKKKKKKKKKKKLLM.',
    '.MLLKLKLKLKLKLKKLLM.',
    '.MLLKKKKKKKKKKKKLLM.',
    '.MMLLLLLLLLLLLLLLMM.',
    '..MMMMMMMMMMMMMMMM..',
    'MMMM..MMMMMMMM..MMMM',
    'MMMM............MMMM',
  ];
  const BOSS_COLORS = { A: '#f0f', M: '#41106b', L: '#8b3fd1', E: '#ff0', K: '#110022' };

  // Enemy types. "scale" multiplies the base pixel size; levels unlock new types.
  const ENEMIES = {
    basic: { rows: ROBOT, pal: { A: '#ff3030', M: '#6b7486', L: '#c9d1dc', E: '#ff3030', K: '#333' },
      scale: 1, hp: 1, speed: 130, wobble: [0, 40], freq: 2.5, points: 10, drop: 0.08 },
    zigzag: { rows: ROBOT, pal: { A: '#3f3', M: '#2f7a3a', L: '#a6e3a1', E: '#ff0', K: '#133' },
      scale: 1, hp: 1, speed: 140, wobble: [60, 100], freq: 4.5, points: 15, drop: 0.1 },
    shooter: { rows: SHOOTER, pal: { A: '#f90', M: '#8a4b12', L: '#f2b36b', E: '#fff', K: '#222' },
      scale: 1, hp: 2, speed: 95, wobble: [0, 25], freq: 2, points: 25, drop: 0.18, fires: true },
    dart: { rows: DART, pal: { M: '#a07a00', L: '#ffd84a', E: '#f00' },
      scale: 1, hp: 1, speed: 300, wobble: [0, 0], freq: 0, points: 20, drop: 0.1 },
    big: { rows: ROBOT, pal: { A: '#ffcc00', M: '#5a2d82', L: '#b48ad8', E: '#ffcc00', K: '#222' },
      scale: 2, hp: 6, speed: 75, wobble: [0, 30], freq: 1.5, points: 50, drop: 1 },
  };

  const LEVEL_NEWS = {
    2: 'NEW: ZIGZAG BOTS!',
    3: 'NEW: SHOOTER BOTS! Dodge their lasers',
    4: 'NEW: SPEEDY DART BOTS!',
  };

  // Boosters dropped by destroyed robots.
  const POWER = {
    multi: { color: '#f90', letter: 'M', name: 'MULTI SHOT', weight: 30 },
    shield: { color: '#0cf', letter: 'S', name: 'SHIELD', weight: 25 },
    rapid: { color: '#ff0', letter: 'R', name: 'RAPID FIRE', weight: 25 },
    bomb: { color: '#f33', letter: 'B', name: 'BOMB', weight: 12 },
    life: { color: '#f6c', letter: '♥', name: 'EXTRA LIFE', weight: 8 },
  };
  const BOOST_TIME = 10; // seconds for multi shot and rapid fire
  const MAX_LIVES = 5;

  const RAINBOW = ['#f00', '#f90', '#ff0', '#3f3', '#09f', '#63f'];

  function sprite(rows, palette, scale) {
    const c = document.createElement('canvas');
    c.width = rows[0].length * scale;
    c.height = rows.length * scale;
    const g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (palette[ch]) { g.fillStyle = palette[ch]; g.fillRect(x * scale, y * scale, scale, scale); }
    }));
    return c;
  }

  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const pad = (n) => String(n).padStart(6, '0');
  const pick = (weighted) => {
    let r = Math.random() * weighted.reduce((s, [, w]) => s + w, 0);
    for (const [v, w] of weighted) { r -= w; if (r <= 0) return v; }
    return weighted[0][0];
  };
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage off */ } },
  };

  // ===========================================================================
  // Game state.
  // ===========================================================================
  let root = null, canvas, ctx, W, H, S, sprites, raf = 0, last = 0, clock = 0;
  let state = 'title'; // title | playing | over
  let cat, cherries, enemies, bolts, powerups, particles, floaters, stars, trail;
  let score, lives, high, newHigh, level, kills, levelTarget, spawnTimer, spawned, fireCooldown, invuln;
  let boss, bossIncoming, shield, boosts, banner, shake, flash;
  const keys = new Set();
  let pointer = null; // finger or mouse position while pressed
  const handlers = {};

  function resetWorld() {
    cat = { x: W * 0.12, y: H / 2 - sprites.cat.height / 2, w: sprites.cat.width, h: sprites.cat.height };
    cherries = []; enemies = []; bolts = []; powerups = []; particles = []; floaters = []; trail = [];
    score = 0; lives = 3; newHigh = false;
    level = 1; kills = 0; levelTarget = 10;
    spawnTimer = 1; spawned = 0; fireCooldown = 0; invuln = 0;
    boss = null; bossIncoming = 0; shield = false; boosts = { multi: 0, rapid: 0 };
    banner = { t: 0 }; shake = 0; flash = 0;
  }

  function start() {
    resetWorld();
    state = 'playing';
    showBanner('LEVEL 1', 'Shoot the robots! Grab the boosters!');
    music.restart();
  }

  function gameOver() {
    state = 'over';
    explode(cat, Object.values(colors), 40);
    shake = 12;
    music.stop();
    sfx('gameover');
    if (score > high) {
      high = score;
      newHigh = true;
      store.set('catGameHigh', String(high));
    }
  }

  function showBanner(title, sub, color) {
    banner = { title, sub, color, t: 2.5 };
  }

  // ===========================================================================
  // Audio: original chiptune soundtrack and 8-bit sound effects.
  // ===========================================================================
  let audio = null, musicGain, sfxGain, noiseBuf;
  let musicOn = store.get('catGameMusic') !== 'off';
  let sfxOn = store.get('catGameSfx') !== 'off';

  function initAudio() {
    if (audio) return;
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
    } catch { audio = null; return; }
    musicGain = audio.createGain();
    sfxGain = audio.createGain();
    musicGain.gain.value = musicOn ? 0.55 : 0;
    sfxGain.gain.value = sfxOn ? 1 : 0;
    musicGain.connect(audio.destination);
    sfxGain.connect(audio.destination);
    noiseBuf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  const noteFreq = (n) => {
    const m = /^([A-G])(#?)(\d)$/.exec(n);
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * 2 ** (((+m[3] + 1) * 12 + semis - 69) / 12);
  };

  function voice(type, freq, t, dur, vol, dest, toFreq) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseHit(t, dur, vol, dest, highpass) {
    const src = audio.createBufferSource();
    const gain = audio.createGain();
    src.buffer = noiseBuf;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = src;
    if (highpass) {
      const f = audio.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = highpass;
      node = node.connect(f);
    }
    node.connect(gain).connect(dest);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  // The soundtrack: 8 bars of eighth notes in A minor (Am F C G). Bars 5-8 are the
  // high-energy section, which loops on its own during boss fights.
  const LEAD = [
    'A4', 'C5', 'E5', 'C5', 'A4', 'E5', 'D5', 'C5',
    'F4', 'A4', 'C5', 'A4', 'F5', 'E5', 'C5', 'A4',
    'E4', 'G4', 'C5', 'E5', 'D5', 'C5', 'G4', 'E4',
    'D5', 'B4', 'G4', 'B4', 'D5', 'G5', 'F5', 'D5',
    'E5', null, 'E5', 'A5', 'G5', 'E5', 'C5', 'D5',
    'F5', null, 'F5', 'A5', 'G5', 'F5', 'C5', 'A4',
    'G5', 'E5', 'C5', 'E5', 'G5', 'C6', 'B5', 'G5',
    'A5', 'G5', 'F5', 'D5', 'B4', 'D5', 'G5', null,
  ];
  const BASS = ['A2', 'F2', 'C3', 'G2', 'A2', 'F2', 'C3', 'G2'];
  const OCTAVE_UP = [false, false, true, false, false, true, false, true];

  const music = {
    timer: null, step: 0, next: 0,
    restart() {
      if (!audio) return;
      this.stop();
      this.step = 0;
      this.next = audio.currentTime + 0.05;
      this.timer = setInterval(() => this.schedule(), 25);
    },
    stop() { clearInterval(this.timer); this.timer = null; },
    schedule() {
      const bpm = Math.min(172, 128 + ((level || 1) - 1) * 4 + (boss ? 10 : 0));
      const step = 60 / bpm / 2;
      while (this.next < audio.currentTime + 0.12) {
        this.play(this.step, this.next, step);
        this.next += step;
        this.step = (this.step + 1) % LEAD.length;
        if (boss && this.step < 32) this.step = 32; // boss: loop the intense half
      }
    },
    play(i, t, d) {
      const bar = Math.floor(i / 8), s = i % 8;
      if (LEAD[i]) voice('square', noteFreq(LEAD[i]), t, d * 0.9, 0.05, musicGain);
      const root = noteFreq(BASS[bar]) * (OCTAVE_UP[s] ? 2 : 1);
      voice('triangle', root, t, d * 0.95, 0.16, musicGain);
      if (s === 0 || s === 4) voice('sine', 150, t, 0.12, 0.35, musicGain, 40);
      if (s === 2 || s === 6) noiseHit(t, 0.1, 0.12, musicGain, 1500);
      if (s % 2) noiseHit(t, 0.03, 0.05, musicGain, 7000);
    },
  };

  function arpeggio(notes, gap, type, vol) {
    const t = audio.currentTime;
    notes.forEach((n, i) => voice(type, noteFreq(n), t + i * gap, gap * 1.4, vol, sfxGain));
  }

  function sfx(kind) {
    if (!audio || !sfxOn) return;
    const t = audio.currentTime;
    if (kind === 'pew') voice('square', 900, t, 0.07, 0.035, sfxGain, 450);
    else if (kind === 'tink') voice('square', 1400, t, 0.04, 0.03, sfxGain, 1100);
    else if (kind === 'boom') noiseHit(t, 0.25, 0.14, sfxGain);
    else if (kind === 'bigboom') { noiseHit(t, 0.7, 0.25, sfxGain); voice('sine', 120, t, 0.6, 0.3, sfxGain, 30); }
    else if (kind === 'hurt') voice('sawtooth', 240, t, 0.35, 0.08, sfxGain, 70);
    else if (kind === 'shieldhit') voice('triangle', 900, t, 0.25, 0.12, sfxGain, 250);
    else if (kind === 'power') arpeggio(['A5', 'C#6', 'E6', 'A6'], 0.05, 'square', 0.05);
    else if (kind === 'levelup') arpeggio(['C5', 'E5', 'G5', 'C6', 'G5', 'C6'], 0.08, 'square', 0.06);
    else if (kind === 'gameover') arpeggio(['E5', 'D5', 'C5', 'B4', 'A4'], 0.18, 'triangle', 0.15);
    else if (kind === 'siren') {
      for (let i = 0; i < 6; i++) voice('sawtooth', i % 2 ? 440 : 660, t + i * 0.25, 0.24, 0.06, sfxGain);
    }
  }

  // ===========================================================================
  // Gameplay.
  // ===========================================================================
  const center = (o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });

  function overlap(a, b, inset = 0.18) {
    const ax = a.w * inset, ay = a.h * inset, bx = b.w * inset, by = b.h * inset;
    return a.x + ax < b.x + b.w - bx && a.x + a.w - ax > b.x + bx &&
           a.y + ay < b.y + b.h - by && a.y + a.h - ay > b.y + by;
  }

  function explode(o, palette, count = 18, power = 240) {
    const c = center(o);
    for (let i = 0; i < count; i++) {
      particles.push({
        x: c.x, y: c.y, vx: rand(-power, power), vy: rand(-power, power),
        life: rand(0.3, 0.8), color: palette[Math.floor(Math.random() * palette.length)],
        size: S * rand(1, 2.2),
      });
    }
  }

  function floatText(str, x, y, color) {
    floaters.push({ str, x, y, color, t: 1.2 });
  }

  function speedMul() { return 1 + (level - 1) * 0.08; }

  function pickEnemy() {
    if (level >= 2 && spawned % 12 === 0) return 'big';
    const pool = [['basic', 6]];
    if (level >= 2) pool.push(['zigzag', 3 + level * 0.3]);
    if (level >= 3) pool.push(['shooter', 2 + level * 0.3]);
    if (level >= 4) pool.push(['dart', 2 + level * 0.3]);
    return pick(pool);
  }

  function spawnEnemy() {
    spawned++;
    const type = pickEnemy();
    const def = ENEMIES[type];
    const spr = sprites[type];
    const baseY = rand(50, H - spr.height - 10);
    enemies.push({
      type, def, spr, x: W + 10, y: baseY, baseY, w: spr.width, h: spr.height,
      speed: def.speed * speedMul() * rand(0.85, 1.2),
      wobble: rand(...def.wobble), freq: def.freq, phase: rand(0, Math.PI * 2),
      hp: def.hp, hit: 0, fireTimer: rand(0.8, 2),
    });
  }

  function spawnBoss() {
    const n = level / 5;
    const spr = sprites.boss;
    boss = {
      n, spr, x: W + 20, y: H / 2 - spr.height / 2, w: spr.width, h: spr.height,
      hp: 40 + 30 * (n - 1), maxHp: 40 + 30 * (n - 1), phase: 0, fireTimer: 1.6, hit: 0,
      targetX: W - spr.width - (W < 600 ? 10 : 40),
    };
  }

  function levelUp() {
    level++;
    kills = 0;
    levelTarget = 6 + level * 4;
    if (level % 5 === 0) {
      bossIncoming = 3;
      showBanner('WARNING!', 'A GIANT ROBOT APPROACHES', '#f33');
      sfx('siren');
    } else {
      showBanner(`LEVEL ${level}`, LEVEL_NEWS[level] || 'Faster robots incoming!');
      sfx('levelup');
    }
  }

  function dropPowerup(o) {
    const pool = Object.entries(POWER)
      .filter(([type]) => type !== 'life' || lives < MAX_LIVES)
      .map(([type, p]) => [type, p.weight]);
    const c = center(o);
    const r = S * 5;
    powerups.push({ type: pick(pool), x: c.x - r, y: c.y - r, w: r * 2, h: r * 2, phase: rand(0, 6) });
  }

  function aimBolt(from, speed, angleOffset = 0) {
    const a = center(from), b = center(cat);
    const angle = Math.atan2(b.y - a.y, b.x - a.x) + angleOffset;
    const size = S * 3; // big enough to see coming
    bolts.push({ x: a.x - size / 2, y: a.y - size / 2, w: size, h: size, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
  }

  function hurtCat() {
    if (shield) {
      shield = false;
      invuln = 0.7;
      shake = 4;
      explode(cat, ['#0cf', '#fff', '#9ff'], 16, 160);
      floatText('SHIELD BROKEN!', cat.x, cat.y - 10, '#0cf');
      sfx('shieldhit');
      return;
    }
    lives--;
    invuln = 1.6;
    shake = 8;
    sfx('hurt');
    if (lives <= 0) gameOver();
  }

  function damageEnemy(e, dmg) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    e.hit = 0.1;
    if (e.hp > 0) { sfx('tink'); return; }
    explode(e, Object.values(e.def.pal), e.type === 'big' ? 40 : 18);
    score += e.def.points;
    kills++;
    if (Math.random() < e.def.drop) dropPowerup(e);
    sfx('boom');
  }

  function damageBoss(dmg) {
    if (!boss || boss.x > W - boss.w * 0.5) return; // can't be hurt until it arrives
    boss.hp -= dmg;
    boss.hit = 0.1;
    if (boss.hp > 0) { sfx('tink'); return; }
    const reward = 500 * boss.n;
    score += reward;
    explode(boss, Object.values(BOSS_COLORS), 90, 420);
    dropPowerup({ ...boss, y: boss.y - 40 });
    dropPowerup({ ...boss, y: boss.y + 40 });
    shake = 16;
    flash = 0.3;
    sfx('bigboom');
    boss = null;
    bolts = [];
    levelUp();
    showBanner('BOSS DEFEATED!', `+${reward} points · Level ${level} next!`);
  }

  function collect(p) {
    const info = POWER[p.type];
    if (p.type === 'multi') boosts.multi = BOOST_TIME;
    else if (p.type === 'rapid') boosts.rapid = BOOST_TIME;
    else if (p.type === 'shield') shield = true;
    else if (p.type === 'life') lives = Math.min(MAX_LIVES, lives + 1);
    else if (p.type === 'bomb') {
      flash = 0.35;
      shake = 10;
      enemies.forEach((e) => damageEnemy(e, 99));
      bolts = [];
      damageBoss(15);
      sfx('bigboom');
    }
    floatText(info.name + '!', p.x, p.y, info.color);
    sfx('power');
  }

  function update(dt) {
    clock += dt;
    for (const s of stars) {
      s.x -= s.speed * dt * (state === 'playing' ? 1 + (level - 1) * 0.05 : 0.4);
      if (s.x < 0) { s.x = W; s.y = Math.random() * H; }
    }
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floaters) { f.y -= 40 * dt; f.t -= dt; }
    floaters = floaters.filter((f) => f.t > 0);
    shake = Math.max(0, shake - dt * 30);
    flash = Math.max(0, flash - dt);
    banner.t -= dt;
    if (state !== 'playing') return;

    // Move: follow the finger/mouse while pressed, otherwise use the keys.
    const speed = Math.max(260, Math.min(W, H) * 0.7);
    if (pointer) {
      const dx = pointer.x - (cat.x + cat.w / 2);
      const dy = pointer.y - (cat.y + cat.h / 2);
      const dist = Math.hypot(dx, dy);
      const step = Math.min(dist, speed * 1.3 * dt);
      if (dist > 1) { cat.x += (dx / dist) * step; cat.y += (dy / dist) * step; }
    } else {
      let vx = 0, vy = 0;
      if (keys.has('ArrowLeft') || keys.has('a')) vx -= 1;
      if (keys.has('ArrowRight') || keys.has('d')) vx += 1;
      if (keys.has('ArrowUp') || keys.has('w')) vy -= 1;
      if (keys.has('ArrowDown') || keys.has('s')) vy += 1;
      const len = Math.hypot(vx, vy) || 1;
      cat.x += (vx / len) * speed * dt;
      cat.y += (vy / len) * speed * dt;
    }
    cat.x = Math.max(0, Math.min(W * 0.7 - cat.w, cat.x));
    cat.y = Math.max(40, Math.min(H - cat.h, cat.y));
    trail.unshift(cat.y + BODY_ROW * S);
    trail.length = Math.min(trail.length, 28);

    // Boosters wear off.
    boosts.multi = Math.max(0, boosts.multi - dt);
    boosts.rapid = Math.max(0, boosts.rapid - dt);

    // Shoot.
    fireCooldown -= dt;
    if ((keys.has(' ') || pointer) && fireCooldown <= 0) {
      const spreads = boosts.multi > 0 ? [-170, 0, 170] : [0];
      for (const vy of spreads) {
        cherries.push({ x: cat.x + cat.w - 8, y: cat.y + 5 * S, w: sprites.cherry.width, h: sprites.cherry.height, vx: 600, vy });
      }
      fireCooldown = boosts.rapid > 0 ? 0.08 : 0.18;
      sfx('pew');
    }
    for (const c of cherries) { c.x += c.vx * dt; c.y += c.vy * dt; }
    cherries = cherries.filter((c) => !c.used && c.x < W && c.y > -c.h && c.y < H);

    // Spawn robots, or bring in the boss.
    if (bossIncoming > 0) {
      bossIncoming -= dt;
      if (bossIncoming <= 0) spawnBoss();
    } else if (!boss) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        spawnTimer = Math.max(0.28, 1.15 - (level - 1) * 0.08) * rand(0.7, 1.3);
      }
    }

    // Robots.
    for (const e of enemies) {
      e.x -= e.speed * dt;
      e.phase += e.freq * dt;
      e.y = Math.max(40, Math.min(H - e.h, e.baseY + Math.sin(e.phase) * e.wobble));
      e.hit -= dt;
      if (e.def.fires && e.x < W - e.w - 20 && e.x > cat.x + cat.w) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          aimBolt(e, 230 + level * 6);
          e.fireTimer = rand(1.4, 2.4) * Math.max(0.5, 1 - level * 0.04);
        }
      }
    }

    // Boss: glides in, bobs up and down, fires spreads of lasers.
    if (boss) {
      boss.x = Math.max(boss.targetX, boss.x - 120 * dt);
      boss.phase += dt * (1 + boss.n * 0.2);
      boss.y = H / 2 - boss.h / 2 + Math.sin(boss.phase) * (H / 2 - boss.h / 2 - 50);
      boss.hit -= dt;
      boss.fireTimer -= dt;
      if (boss.fireTimer <= 0 && boss.x <= boss.targetX + 1) {
        const n = Math.min(7, 1 + boss.n * 2);
        for (let i = 0; i < n; i++) aimBolt(boss, 220 + boss.n * 20, (i - (n - 1) / 2) * 0.22);
        boss.fireTimer = Math.max(0.7, 1.5 - boss.n * 0.15);
      }
    }

    for (const b of bolts) { b.x += b.vx * dt; b.y += b.vy * dt; }
    bolts = bolts.filter((b) => !b.used && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

    for (const p of powerups) { p.x -= 90 * dt; p.phase += dt * 4; }
    powerups = powerups.filter((p) => !p.used && p.x + p.w > -10);

    // Collisions.
    for (const c of cherries) {
      if (c.used) continue;
      for (const e of enemies) {
        if (e.hp > 0 && overlap(c, e, 0.1)) { c.used = true; damageEnemy(e, 1); break; }
      }
      if (!c.used && boss && overlap(c, boss, 0.12)) { c.used = true; damageBoss(1); }
    }
    for (const p of powerups) {
      if (overlap(cat, p, 0)) { p.used = true; collect(p); }
    }
    if (invuln <= 0) {
      for (const e of enemies) {
        if (e.hp > 0 && overlap(cat, e)) {
          e.hp = 0;
          explode(e, Object.values(e.def.pal));
          hurtCat();
          break;
        }
      }
    }
    if (invuln <= 0) {
      for (const b of bolts) {
        if (overlap(cat, b, 0.1)) { b.used = true; hurtCat(); break; }
      }
    }
    if (invuln <= 0 && boss && overlap(cat, boss)) hurtCat();
    enemies = enemies.filter((e) => e.hp > 0 && e.x + e.w > -10);
    invuln -= dt;

    if (state === 'playing' && !boss && bossIncoming <= 0 && kills >= levelTarget) levelUp();
  }

  // ===========================================================================
  // Drawing.
  // ===========================================================================
  function text(str, x, y, font, color, align = 'center', alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#303';
    ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.globalAlpha = 1;
  }

  function rainbowText(str, cx, y, size, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${size}px "Comic Sans MS", "Comic Sans", cursive`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let x = cx - ctx.measureText(str).width / 2;
    [...str].forEach((ch, i) => {
      ctx.fillStyle = '#303';
      ctx.fillText(ch, x + 3, y + 3);
      ctx.fillStyle = RAINBOW[i % RAINBOW.length];
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width;
    });
    ctx.globalAlpha = 1;
  }

  function powerIcon(type, cx, cy, r) {
    const p = POWER[type];
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.lineWidth = Math.max(2, r / 5);
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.font = `bold ${Math.round(r * 1.2)}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.letter, cx, cy + 1);
  }

  function drawCatWithTrail(x, y, ys) {
    const segW = S * 3;
    ys.forEach((ty, i) => {
      const wave = (Math.floor(clock * 6) + i) % 2 ? S : 0;
      RAINBOW.forEach((c, b) => {
        ctx.fillStyle = c;
        ctx.fillRect(Math.round(x + S * 6 - (i + 1) * segW), Math.round(ty + b * S + wave), segW, S);
      });
    });
    ctx.drawImage(sprites.cat, Math.round(x), Math.round(y));
  }

  function drawTitle(body, big, blinkOn, touch) {
    text('★ SECRET GAME FOUND! ★', W / 2, H * 0.1, `bold ${body + 2}px "Courier New", monospace`, '#ff0');
    rainbowText('CAT ATTACK!', W / 2, H * 0.19, big);
    text('Prove you\'re not a robot... by blasting robots with cherries!', W / 2, H * 0.28,
      `italic ${body}px "Times New Roman", serif`, '#fff');
    const bob = Math.floor(clock * 3) % 2 ? -S : 0;
    const cy = H * 0.36 + bob;
    drawCatWithTrail(W / 2 - sprites.cat.width / 2, cy, Array(14).fill(cy + BODY_ROW * S));

    // Booster legend, in one or two rows depending on screen width.
    text('BOOSTERS', W / 2, H * 0.53, `bold ${body}px "Courier New", monospace`, '#ff0');
    const items = Object.keys(POWER);
    const rows = W < 700 ? [items.slice(0, 3), items.slice(3)] : [items];
    const r = Math.round(body * 0.7);
    rows.forEach((row, ri) => {
      const itemW = Math.min(150, W / 3.1);
      let x = W / 2 - (row.length * itemW) / 2;
      const y = H * 0.59 + ri * (r * 3);
      for (const type of row) {
        powerIcon(type, x + r + 4, y, r);
        text(POWER[type].name, x + r * 2 + 10, y, `${Math.max(11, body - 3)}px "Courier New", monospace`, '#fff', 'left');
        x += itemW;
      }
    });

    text(touch ? 'Touch and drag to fly. You shoot automatically.' : 'Arrow keys or WASD to fly  ·  SPACE to shoot',
      W / 2, H * 0.72, `bold ${body}px "Courier New", monospace`, '#0ff');
    text(high ? `HIGH SCORE ${pad(high)}` : 'Beat the boss on level 5!', W / 2, H * 0.78,
      `bold ${body}px "Courier New", monospace`, '#f9f');
    if (blinkOn) text(touch ? 'TAP TO START' : 'PRESS SPACE TO START', W / 2, H * 0.87, `bold ${body + 4}px "Courier New", monospace`, '#fff');
  }

  function draw() {
    const touch = matchMedia('(pointer: coarse)').matches;
    const blinkOn = Math.floor(clock * 2) % 2 === 0;
    const big = Math.min(64, W / 8);
    const body = Math.max(13, Math.min(18, W / 40));

    ctx.fillStyle = '#000018';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));
    for (const s of stars) { ctx.fillStyle = s.color; ctx.fillRect(s.x, s.y, s.size, s.size); }

    if (state === 'title') {
      drawTitle(body, big, blinkOn, touch);
      ctx.restore();
      return;
    }

    for (const p of powerups) {
      const r = p.w / 2 + Math.sin(p.phase) * S * 0.6;
      powerIcon(p.type, p.x + p.w / 2, p.y + p.h / 2 + Math.sin(p.phase * 0.7) * 4, r);
    }
    for (const e of enemies) {
      const jitter = e.hit > 0 ? rand(-2, 2) : 0;
      ctx.drawImage(e.spr, Math.round(e.x + jitter), Math.round(e.y));
    }
    if (boss) ctx.drawImage(boss.spr, Math.round(boss.x + (boss.hit > 0 ? rand(-3, 3) : 0)), Math.round(boss.y));
    for (const c of cherries) ctx.drawImage(sprites.cherry, Math.round(c.x), Math.round(c.y));
    for (const b of bolts) {
      ctx.fillStyle = '#ff0';
      ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
      ctx.fillStyle = '#f30';
      ctx.fillRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    }
    if (state === 'playing' && !(invuln > 0 && Math.floor(invuln * 12) % 2)) {
      drawCatWithTrail(cat.x, cat.y, trail);
      if (shield) {
        const c = center(cat);
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(cat.w, cat.h) * 0.62, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 220, 255, ${0.55 + Math.sin(clock * 8) * 0.25})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(0, 200, 255, 0.12)';
        ctx.fill();
      }
    }
    for (const p of particles) { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); }
    for (const f of floaters) text(f.str, f.x, f.y, `bold ${body}px "Courier New", monospace`, f.color, 'left', Math.min(1, f.t * 2));
    ctx.restore();

    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.8, flash * 2.5)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // HUD.
    const hud = `bold ${body + 2}px "Courier New", monospace`;
    text(`SCORE ${pad(score)}`, 14, 24, hud, '#ff0', 'left');
    text('♥'.repeat(Math.max(0, lives)), 14, 50, hud, '#f36', 'left');
    let by = 78;
    for (const type of ['multi', 'rapid']) {
      if (boosts[type] <= 0) continue;
      powerIcon(type, 24, by, 9);
      ctx.fillStyle = '#333';
      ctx.fillRect(38, by - 4, 70, 8);
      ctx.fillStyle = POWER[type].color;
      ctx.fillRect(38, by - 4, 70 * (boosts[type] / BOOST_TIME), 8);
      by += 24;
    }
    if (shield) { powerIcon('shield', 24, by, 9); text('ON', 38, by, `bold ${body - 2}px "Courier New", monospace`, '#0cf', 'left'); }

    const lvlX = W > 600 ? W / 2 : W - 110;
    text(`LEVEL ${level}`, lvlX, W > 600 ? 24 : 62, hud, '#3f3', W > 600 ? 'center' : 'left');
    if (W > 600) text(`HI ${pad(high)}`, W / 2, 48, `bold ${body}px "Courier New", monospace`, '#0ff');
    if (boss) {
      const bw = Math.min(360, W * 0.6), bx = W / 2 - bw / 2, y = W > 600 ? 70 : 88;
      ctx.fillStyle = '#300';
      ctx.fillRect(bx, y, bw, 10);
      ctx.fillStyle = '#f0f';
      ctx.fillRect(bx, y, bw * Math.max(0, boss.hp / boss.maxHp), 10);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, y, bw, 10);
      text('GIANT ROBOT', W / 2, y + 22, `bold ${body - 2}px "Courier New", monospace`, '#f9f');
    }

    if (banner.t > 0 && state === 'playing') {
      const a = Math.min(1, banner.t * 2);
      if (banner.color) text(banner.title, W / 2, H * 0.36, `bold ${big}px "Comic Sans MS", cursive`, banner.color, 'center', a);
      else rainbowText(banner.title, W / 2, H * 0.36, big, a);
      text(banner.sub, W / 2, H * 0.36 + big * 0.9, `bold ${body + 2}px "Courier New", monospace`, '#fff', 'center', a);
    }

    if (state === 'over') {
      rainbowText('GAME OVER', W / 2, H * 0.3, big);
      text(`Score: ${score}  ·  Level ${level}`, W / 2, H * 0.43, `bold ${body + 6}px "Courier New", monospace`, '#fff');
      text(newHigh ? '★ NEW HIGH SCORE! ★' : `High score: ${high}`, W / 2, H * 0.51,
        `bold ${body + 2}px "Courier New", monospace`, newHigh ? '#ff0' : '#f9f');
      if (blinkOn) text(touch ? 'TAP TO PLAY AGAIN' : 'PRESS SPACE TO PLAY AGAIN', W / 2, H * 0.64, `bold ${body + 2}px "Courier New", monospace`, '#fff');
      text(touch ? 'Tap ✕ to exit' : 'ESC or ✕ to exit', W / 2, H * 0.71, `${body}px "Courier New", monospace`, '#aaa');
    }
  }

  // ===========================================================================
  // Setup and input.
  // ===========================================================================
  function resize() {
    W = innerWidth;
    H = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    S = W < 600 ? 2 : 3;
    sprites = {
      cat: sprite(art, colors, S),
      cherry: sprite(CHERRY, CHERRY_COLORS, S),
      boss: sprite(BOSS, BOSS_COLORS, (S + 1) * 2),
    };
    for (const [type, def] of Object.entries(ENEMIES)) sprites[type] = sprite(def.rows, def.pal, (S + 1) * def.scale);
    stars = Array.from({ length: Math.round((W * H) / 6000) }, () => {
      const depth = Math.random();
      return { x: Math.random() * W, y: Math.random() * H, speed: 30 + depth * 140,
        size: depth > 0.8 ? 2 : 1, color: depth > 0.6 ? '#fff' : '#99a' };
    });
    if (cat) { cat.w = sprites.cat.width; cat.h = sprites.cat.height; }
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (!document.hidden) update(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function addCSS() {
    if (document.getElementById('catgame-css')) return;
    const css = document.createElement('style');
    css.id = 'catgame-css';
    css.textContent = `
      #catgame { position: fixed; inset: 0; z-index: 1000; background: #000018; touch-action: none; }
      #catgame canvas { display: block; width: 100%; height: 100%; outline: none; cursor: crosshair; }
      #catgame .cg-bar { position: absolute; top: 10px; right: 10px; display: flex; gap: 6px; }
      #catgame .cg-btn {
        font: bold 13px "Courier New", monospace; color: #ff0; background: #000080;
        border: 2px outset #66f; padding: 4px 8px; cursor: pointer;
      }
      @media (max-width: 600px) { #catgame .cg-bar { top: auto; bottom: 10px; } }
    `;
    document.head.append(css);
  }

  function open() {
    if (root) return;
    addCSS();
    root = document.createElement('div');
    root.id = 'catgame';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Cat Attack, a secret game');
    root.innerHTML =
      '<canvas tabindex="0"></canvas>' +
      '<div class="cg-bar">' +
      '<button class="cg-btn cg-music" title="Music on/off (M)"></button>' +
      '<button class="cg-btn cg-sfx" title="Sound effects on/off (N)"></button>' +
      '<button class="cg-btn cg-close" title="Close (Esc)" aria-label="Close game">✕</button>' +
      '</div>';
    document.body.append(root);
    document.body.style.overflow = 'hidden';
    canvas = root.querySelector('canvas');
    ctx = canvas.getContext('2d');

    const musicBtn = root.querySelector('.cg-music');
    const sfxBtn = root.querySelector('.cg-sfx');
    const label = () => {
      musicBtn.textContent = `MUSIC: ${musicOn ? 'ON' : 'OFF'}`;
      sfxBtn.textContent = `SFX: ${sfxOn ? 'ON' : 'OFF'}`;
    };
    const toggleMusic = () => {
      musicOn = !musicOn;
      store.set('catGameMusic', musicOn ? 'on' : 'off');
      if (musicGain) musicGain.gain.value = musicOn ? 0.55 : 0;
      label();
    };
    const toggleSfx = () => {
      sfxOn = !sfxOn;
      store.set('catGameSfx', sfxOn ? 'on' : 'off');
      if (sfxGain) sfxGain.gain.value = sfxOn ? 1 : 0;
      label();
    };
    label();

    // Browsers may start sound paused until the player interacts; any key or tap resumes it.
    const wakeAudio = () => {
      if (audio && audio.state === 'suspended' && !document.hidden) {
        audio.resume();
        music.next = audio.currentTime + 0.05;
      }
    };

    handlers.keydown = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      wakeAudio();
      if (k === 'Escape') { close(); return; }
      if (k === 'm') { toggleMusic(); return; }
      if (k === 'n') { toggleSfx(); return; }
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
      if ((k === ' ' || k === 'Enter') && state !== 'playing') { start(); return; }
      keys.add(k);
    };
    handlers.keyup = (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    handlers.resize = resize;
    handlers.blur = () => keys.clear();
    handlers.visibility = () => {
      if (!audio) return;
      if (document.hidden) audio.suspend();
      else { audio.resume(); music.next = audio.currentTime + 0.05; }
    };
    window.addEventListener('keydown', handlers.keydown);
    window.addEventListener('keyup', handlers.keyup);
    window.addEventListener('resize', handlers.resize);
    window.addEventListener('blur', handlers.blur);
    document.addEventListener('visibilitychange', handlers.visibility);

    canvas.addEventListener('pointerdown', (e) => {
      wakeAudio();
      canvas.setPointerCapture(e.pointerId);
      if (state !== 'playing') { start(); return; }
      pointer = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', (e) => { if (pointer) pointer = { x: e.clientX, y: e.clientY }; });
    const release = () => { pointer = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    root.querySelector('.cg-close').addEventListener('click', close);
    musicBtn.addEventListener('click', toggleMusic);
    sfxBtn.addEventListener('click', toggleSfx);

    resize();
    high = parseInt(store.get('catGameHigh'), 10) || 0;
    resetWorld();
    state = 'title';
    initAudio(); // opening the game is a click, so browsers allow sound to start now
    music.restart();
    canvas.focus();
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function close() {
    if (!root) return;
    cancelAnimationFrame(raf);
    music.stop();
    window.removeEventListener('keydown', handlers.keydown);
    window.removeEventListener('keyup', handlers.keyup);
    window.removeEventListener('resize', handlers.resize);
    window.removeEventListener('blur', handlers.blur);
    document.removeEventListener('visibilitychange', handlers.visibility);
    keys.clear();
    pointer = null;
    root.remove();
    root = null;
    document.body.style.overflow = '';
    audio?.close?.();
    audio = null;
  }

  return { art, colors, open, close };
})();
