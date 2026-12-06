// Secret mini-game, "CAT ATTACK!": click the flying cat on the homepage to play.
// You fly the tabby and shoot cherries at robots. Arrow keys/WASD + Space, or touch and drag.

const catGame = (() => {
  // ---------------------------------------------------------------------------
  // Pixel art (also used by the homepage's flying cat).
  // ---------------------------------------------------------------------------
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
  const ROBOT_COLORS = { A: '#ff3030', M: '#6b7486', L: '#c9d1dc', E: '#ff3030', K: '#333' };
  const BIG_COLORS = { A: '#ffcc00', M: '#5a2d82', L: '#b48ad8', E: '#ffcc00', K: '#222' };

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

  // ---------------------------------------------------------------------------
  // Game state.
  // ---------------------------------------------------------------------------
  let root = null, canvas, ctx, W, H, S, sprites, raf = 0, last = 0, clock = 0;
  let state = 'title'; // title | playing | over
  let cat, cherries, robots, particles, stars, trail;
  let score, lives, high, newHigh, spawnTimer, spawned, elapsed, fireCooldown, invuln;
  const keys = new Set();
  let pointer = null; // finger or mouse position while pressed
  let audio = null;
  let muted = false;
  const handlers = {};

  function resetWorld() {
    cat = { x: W * 0.12, y: H / 2 - sprites.cat.height / 2, w: sprites.cat.width, h: sprites.cat.height };
    cherries = []; robots = []; particles = []; trail = [];
    score = 0; lives = 3; newHigh = false;
    spawnTimer = 1; spawned = 0; elapsed = 0; fireCooldown = 0; invuln = 0;
  }

  function start() {
    resetWorld();
    state = 'playing';
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume?.();
    } catch { audio = null; }
  }

  function gameOver() {
    state = 'over';
    explode(cat, Object.values(colors), 40);
    if (score > high) {
      high = score;
      newHigh = true;
      try { localStorage.setItem('catGameHigh', String(high)); } catch { /* storage off */ }
    }
  }

  // ---------------------------------------------------------------------------
  // Sound: tiny 8-bit blips made with Web Audio.
  // ---------------------------------------------------------------------------
  function tone(type, from, to, dur, vol) {
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, vol) {
    const buf = audio.createBuffer(1, Math.floor(audio.sampleRate * dur), audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = audio.createBufferSource();
    const gain = audio.createGain();
    gain.gain.value = vol;
    src.buffer = buf;
    src.connect(gain).connect(audio.destination);
    src.start();
  }

  function sound(kind) {
    if (muted || !audio) return;
    if (kind === 'pew') tone('square', 900, 450, 0.07, 0.04);
    else if (kind === 'tink') tone('square', 1400, 1100, 0.04, 0.03);
    else if (kind === 'boom') noise(0.25, 0.12);
    else if (kind === 'hurt') tone('sawtooth', 240, 70, 0.35, 0.08);
  }

  // ---------------------------------------------------------------------------
  // Update.
  // ---------------------------------------------------------------------------
  function overlap(a, b, inset = 0.18) {
    const ax = a.w * inset, ay = a.h * inset, bx = b.w * inset, by = b.h * inset;
    return a.x + ax < b.x + b.w - bx && a.x + a.w - ax > b.x + bx &&
           a.y + ay < b.y + b.h - by && a.y + a.h - ay > b.y + by;
  }

  function explode(o, palette, count = 18) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: o.x + o.w / 2, y: o.y + o.h / 2,
        vx: rand(-240, 240), vy: rand(-240, 240),
        life: rand(0.3, 0.8), color: palette[Math.floor(Math.random() * palette.length)],
        size: S * rand(1, 2.2),
      });
    }
  }

  function spawnRobot() {
    const big = ++spawned % 12 === 0;
    const spr = big ? sprites.big : sprites.robot;
    const baseY = rand(50, H - spr.height - 10);
    robots.push({
      big, spr, x: W + 10, y: baseY, baseY, w: spr.width, h: spr.height,
      speed: (110 + rand(0, 70) + elapsed * 2.2) * (big ? 0.55 : 1),
      wobble: rand(0, 40), phase: rand(0, Math.PI * 2), hp: big ? 6 : 1, hit: 0,
    });
  }

  function update(dt) {
    clock += dt;
    for (const s of stars) {
      s.x -= s.speed * dt * (state === 'playing' ? 1 : 0.4);
      if (s.x < 0) { s.x = W; s.y = Math.random() * H; }
    }
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    if (state !== 'playing') return;

    elapsed += dt;
    const speed = Math.max(260, Math.min(W, H) * 0.7);

    // Move: follow the finger/mouse while pressed, otherwise use the keys.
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

    // Shoot.
    fireCooldown -= dt;
    if ((keys.has(' ') || pointer) && fireCooldown <= 0) {
      cherries.push({ x: cat.x + cat.w - 8, y: cat.y + 5 * S, w: sprites.cherry.width, h: sprites.cherry.height });
      fireCooldown = 0.18;
      sound('pew');
    }
    for (const c of cherries) c.x += 580 * dt;
    cherries = cherries.filter((c) => c.x < W && !c.used);

    // Robots.
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnRobot();
      spawnTimer = Math.max(0.3, 1.1 - elapsed * 0.012) * rand(0.7, 1.3);
    }
    for (const r of robots) {
      r.x -= r.speed * dt;
      r.phase += dt * 2.5;
      r.y = r.baseY + Math.sin(r.phase) * r.wobble;
      r.hit -= dt;
    }

    for (const r of robots) {
      for (const c of cherries) {
        if (c.used || r.hp <= 0 || !overlap(c, r, 0.1)) continue;
        c.used = true;
        r.hp--;
        r.hit = 0.1;
        if (r.hp <= 0) {
          explode(r, Object.values(r.big ? BIG_COLORS : ROBOT_COLORS), r.big ? 40 : 18);
          score += r.big ? 50 : 10;
          sound('boom');
        } else {
          sound('tink');
        }
      }
      if (r.hp > 0 && invuln <= 0 && overlap(cat, r)) {
        r.hp = 0;
        explode(r, Object.values(ROBOT_COLORS));
        lives--;
        invuln = 1.6;
        sound('hurt');
        if (lives <= 0) gameOver();
      }
    }
    robots = robots.filter((r) => r.hp > 0 && r.x + r.w > -10);
    invuln -= dt;
  }

  // ---------------------------------------------------------------------------
  // Draw.
  // ---------------------------------------------------------------------------
  function text(str, x, y, font, color, align = 'center') {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#303';
    ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function rainbowText(str, cx, y, size) {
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

  function draw() {
    ctx.fillStyle = '#000018';
    ctx.fillRect(0, 0, W, H);
    for (const s of stars) { ctx.fillStyle = s.color; ctx.fillRect(s.x, s.y, s.size, s.size); }

    const blinkOn = Math.floor(clock * 2) % 2 === 0;
    const big = Math.min(64, W / 8);
    const body = Math.max(13, Math.min(18, W / 40));

    if (state === 'title') {
      text('★ SECRET GAME FOUND! ★', W / 2, H * 0.14, `bold ${body + 2}px "Courier New", monospace`, '#ff0');
      rainbowText('CAT ATTACK!', W / 2, H * 0.25, big);
      text('Prove you\'re not a robot... by blasting robots with cherries!', W / 2, H * 0.35,
        `italic ${body}px "Times New Roman", serif`, '#fff');
      const bob = Math.floor(clock * 3) % 2 ? -S : 0;
      const cy = H * 0.47 + bob;
      drawCatWithTrail(W / 2 - sprites.cat.width / 2, cy, Array(14).fill(cy + BODY_ROW * S));
      const touch = matchMedia('(pointer: coarse)').matches;
      text(touch ? 'Touch and drag to fly. You shoot automatically.' : 'Arrow keys or WASD to fly  ·  SPACE to shoot',
        W / 2, H * 0.66, `bold ${body}px "Courier New", monospace`, '#0ff');
      text(high ? `HIGH SCORE ${pad(high)}` : 'Don\'t let the robots touch you!', W / 2, H * 0.72,
        `bold ${body}px "Courier New", monospace`, '#f9f');
      if (blinkOn) text(touch ? 'TAP TO START' : 'PRESS SPACE TO START', W / 2, H * 0.83, `bold ${body + 4}px "Courier New", monospace`, '#fff');
      return;
    }

    for (const r of robots) {
      const jitter = r.hit > 0 ? rand(-2, 2) : 0;
      ctx.drawImage(r.spr, Math.round(r.x + jitter), Math.round(r.y));
    }
    for (const c of cherries) ctx.drawImage(sprites.cherry, Math.round(c.x), Math.round(c.y));
    if (state === 'playing' && !(invuln > 0 && Math.floor(invuln * 12) % 2)) drawCatWithTrail(cat.x, cat.y, trail);
    for (const p of particles) { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); }

    const hud = `bold ${body + 2}px "Courier New", monospace`;
    text(`SCORE ${pad(score)}`, 14, 24, hud, '#ff0', 'left');
    text('♥'.repeat(Math.max(0, lives)) + '♡'.repeat(3 - Math.max(0, lives)), 14, 50, hud, '#f36', 'left');
    if (W > 600) text(`HI ${pad(high)}`, W / 2, 24, hud, '#0ff');

    if (state === 'over') {
      rainbowText('GAME OVER', W / 2, H * 0.32, big);
      text(`Score: ${score}`, W / 2, H * 0.45, `bold ${body + 6}px "Courier New", monospace`, '#fff');
      text(newHigh ? '★ NEW HIGH SCORE! ★' : `High score: ${high}`, W / 2, H * 0.53,
        `bold ${body + 2}px "Courier New", monospace`, newHigh ? '#ff0' : '#f9f');
      const touch = matchMedia('(pointer: coarse)').matches;
      if (blinkOn) text(touch ? 'TAP TO PLAY AGAIN' : 'PRESS SPACE TO PLAY AGAIN', W / 2, H * 0.66, `bold ${body + 2}px "Courier New", monospace`, '#fff');
      text(touch ? 'Tap ✕ to exit' : 'ESC or ✕ to exit', W / 2, H * 0.73, `${body}px "Courier New", monospace`, '#aaa');
    }
  }

  // ---------------------------------------------------------------------------
  // Setup and input.
  // ---------------------------------------------------------------------------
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
      robot: sprite(ROBOT, ROBOT_COLORS, S + 1),
      big: sprite(ROBOT, BIG_COLORS, (S + 1) * 2),
    };
    stars = Array.from({ length: Math.round((W * H) / 6000) }, () => {
      const depth = Math.random();
      return { x: Math.random() * W, y: Math.random() * H, speed: 30 + depth * 140,
        size: depth > 0.8 ? 2 : 1, color: depth > 0.6 ? '#fff' : '#99a' };
    });
    if (cat) {
      cat.w = sprites.cat.width;
      cat.h = sprites.cat.height;
    }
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
      #catgame .cg-btn {
        position: absolute; top: 10px; font: bold 14px "Courier New", monospace; color: #ff0;
        background: #000080; border: 2px outset #66f; padding: 4px 10px; cursor: pointer;
      }
      #catgame .cg-close { right: 10px; }
      #catgame .cg-mute { right: 54px; }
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
      '<button class="cg-btn cg-mute" title="Sound on/off (M)">SOUND: ON</button>' +
      '<button class="cg-btn cg-close" title="Close (Esc)" aria-label="Close game">✕</button>';
    document.body.append(root);
    document.body.style.overflow = 'hidden';
    canvas = root.querySelector('canvas');
    ctx = canvas.getContext('2d');
    const muteBtn = root.querySelector('.cg-mute');

    const toggleMute = () => { muted = !muted; muteBtn.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON'; };
    const toCanvas = (e) => ({ x: e.clientX, y: e.clientY });

    handlers.keydown = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === 'Escape') { close(); return; }
      if (k === 'm') { toggleMute(); return; }
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
      if ((k === ' ' || k === 'Enter') && state !== 'playing') { start(); return; }
      keys.add(k);
    };
    handlers.keyup = (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    handlers.resize = resize;
    handlers.blur = () => keys.clear();
    window.addEventListener('keydown', handlers.keydown);
    window.addEventListener('keyup', handlers.keyup);
    window.addEventListener('resize', handlers.resize);
    window.addEventListener('blur', handlers.blur);

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      if (state !== 'playing') { start(); return; }
      pointer = toCanvas(e);
    });
    canvas.addEventListener('pointermove', (e) => { if (pointer) pointer = toCanvas(e); });
    const release = () => { pointer = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    root.querySelector('.cg-close').addEventListener('click', close);
    muteBtn.addEventListener('click', toggleMute);

    resize();
    try { high = parseInt(localStorage.getItem('catGameHigh'), 10) || 0; } catch { high = 0; }
    resetWorld();
    state = 'title';
    canvas.focus();
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function close() {
    if (!root) return;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', handlers.keydown);
    window.removeEventListener('keyup', handlers.keyup);
    window.removeEventListener('resize', handlers.resize);
    window.removeEventListener('blur', handlers.blur);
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
