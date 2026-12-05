// Runs the simulated CAPTCHAs entirely in the browser, so the site works on static hosting
// such as GitHub Pages. Answers are kept and checked here: fine for user testing, not secure.

const captcha = (() => {
  const TTL_MS = 5 * 60 * 1000; // a challenge works once and expires after 5 minutes
  const pending = new Map();

  const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const randFloat = (lo, hi) => lo + Math.random() * (hi - lo);
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function store(entry) {
    const id = newId();
    pending.set(id, { ...entry, expires: Date.now() + TTL_MS });
    return id;
  }

  function take(id) {
    const entry = pending.get(id);
    pending.delete(id); // single use
    return entry && entry.expires >= Date.now() ? entry : null;
  }

  // -------------------------------------------------------------------------
  // reCAPTCHA v1: two distorted words, or eight spoken digits.
  // -------------------------------------------------------------------------
  const WORDS = (
    'morning harbor velvet canyon pillar ribbon lantern meadow copper falcon ' +
    'garden thunder silver orchard marble window feather crystal shadow river ' +
    'planet hollow summit timber anchor beacon cobalt drift ember fable glacier ' +
    'hazel island jungle kettle ledger mosaic nectar oyster parcel quarry raven ' +
    'saddle tundra umber vessel walnut yonder zephyr basket candle desert engine'
  ).split(' ');

  // Black on white, like the original: the first word warped along a wave,
  // the second like a word scanned from an old book.
  function renderV1Svg(text) {
    const [first, second] = text.split(' ');
    const height = 64;
    const parts = [];

    let x = 8;
    const phase = randFloat(0, Math.PI * 2);
    const letters = [];
    [...first].forEach((ch, i) => {
      const size = randInt(38, 46);
      const y = (46 + Math.sin(i * 0.8 + phase) * 6).toFixed(1);
      const rot = randFloat(-18, 18).toFixed(1);
      letters.push(`<text x="${x}" y="${y}" font-size="${size}" font-style="italic" transform="rotate(${rot} ${x} ${y})">${ch}</text>`);
      x += Math.floor(size * 0.5) + randInt(-2, 1);
    });
    const endFirst = x;
    const sy = randInt(30, 42);
    letters.push(`<path d="M4 ${sy} Q${Math.round(endFirst / 2)} ${sy + randInt(-14, 14)} ${endFirst + 4} ${sy + randInt(-6, 6)}" stroke="#000" stroke-width="2.6" fill="none"/>`);
    parts.push(`<g filter="url(#warp)" font-family="Times New Roman, Times, serif">${letters.join('')}</g>`);

    x = endFirst + randInt(18, 26);
    const size2 = randInt(34, 40);
    const width2 = Math.round(second.length * size2 * 0.6);
    const tilt = randFloat(-4, 4).toFixed(1);
    const y2 = randInt(44, 52);
    parts.push(`<g filter="url(#scan)"><text x="${x}" y="${y2}" font-size="${size2}" font-weight="bold" ` +
      `font-family="Georgia, Times New Roman, serif" textLength="${width2}" lengthAdjust="spacingAndGlyphs" ` +
      `transform="rotate(${tilt} ${x} ${y2})">${second}</text></g>`);
    for (let i = 0; i < 40; i++) {
      parts.push(`<rect x="${randInt(x - 6, x + width2 + 6)}" y="${randInt(14, height - 8)}" ` +
        `width="${randFloat(0.6, 1.8).toFixed(1)}" height="${randFloat(0.6, 1.8).toFixed(1)}" fill="#000" opacity="${randFloat(0.3, 0.9).toFixed(2)}"/>`);
    }
    const width = x + width2 + 10;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
      `<defs><filter id="warp"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.07" numOctaves="2" seed="${randInt(1, 9999)}"/>` +
      `<feDisplacementMap in="SourceGraphic" scale="9"/></filter>` +
      `<filter id="scan"><feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="1" seed="${randInt(1, 9999)}"/>` +
      `<feDisplacementMap in="SourceGraphic" scale="3.5"/></filter></defs>` +
      `<rect width="100%" height="100%" fill="#fff"/>${parts.join('')}</svg>`;
  }

  function newV1(mode) {
    if (mode === 'audio') {
      const digits = Array.from({ length: 8 }, () => randInt(0, 9)).join('');
      return { id: store({ answer: digits, mode: 'audio' }), mode: 'audio', digits };
    }
    const a = randInt(0, WORDS.length - 1);
    let b = randInt(0, WORDS.length - 2);
    if (b >= a) b++;
    const words = `${WORDS[a]} ${WORDS[b]}`;
    return {
      id: store({ answer: words, mode: 'text' }),
      mode: 'text',
      image: 'data:image/svg+xml;base64,' + btoa(renderV1Svg(words)),
    };
  }

  function verifyV1(id, answer) {
    const entry = take(id);
    if (!entry) return { success: false, error: 'challenge-expired-or-used' };
    const given = entry.mode === 'audio'
      ? String(answer).replace(/\D/g, '')
      : String(answer).toLowerCase().split(/\s+/).filter(Boolean).join(' ');
    return given === entry.answer ? { success: true } : { success: false, error: 'incorrect-captcha-sol' };
  }

  // -------------------------------------------------------------------------
  // reCAPTCHA v2: pick every photo that shows the target.
  // -------------------------------------------------------------------------
  const GRID_SIZE = 9;
  let photosPromise = null;

  // Photos are listed in captcha-images/credits.json (made by `npm run fetch-images`).
  function loadPhotos() {
    photosPromise ??= fetch('captcha-images/credits.json')
      .then((r) => { if (!r.ok) throw new Error('Could not load the photos.'); return r.json(); })
      .then((credits) => {
        const library = new Map();
        for (const c of credits) {
          if (!library.has(c.category)) library.set(c.category, []);
          library.get(c.category).push('captcha-images/' + c.file);
        }
        for (const [category, photos] of library) if (photos.length < 4) library.delete(category);
        if (library.size < 2) throw new Error('Not enough photos.');
        return library;
      });
    return photosPromise;
  }

  async function newImages() {
    const photos = await loadPhotos();
    const categories = [...photos.keys()];
    const target = categories[randInt(0, categories.length - 1)];
    const matches = shuffle([...photos.get(target)]).slice(0, randInt(2, 4)).map((src) => ({ src, hit: true }));
    const decoys = shuffle(categories.filter((c) => c !== target).flatMap((c) => photos.get(c)))
      .slice(0, GRID_SIZE - matches.length)
      .map((src) => ({ src, hit: false }));
    const tiles = shuffle([...matches, ...decoys]);
    const answer = tiles.flatMap((t, i) => (t.hit ? [i] : []));
    return { id: store({ answer }), prompt: target, tiles: tiles.map((t) => t.src) };
  }

  function verifyImages(id, selected) {
    const entry = take(id);
    if (!entry) return { success: false, error: 'challenge-expired-or-used' };
    const picks = [...new Set(selected.map(Number))].sort((a, b) => a - b);
    const ok = picks.length === entry.answer.length && picks.every((n, i) => n === entry.answer[i]);
    return ok ? { success: true } : { success: false, error: 'incorrect-selection' };
  }

  // -------------------------------------------------------------------------
  // Homepage visit counter (this browser only: static hosting can't keep a shared count).
  // -------------------------------------------------------------------------
  function countVisit() {
    try {
      const n = (parseInt(localStorage.getItem('captchaSandboxVisits'), 10) || 0) + 1;
      localStorage.setItem('captchaSandboxVisits', String(n));
      return n;
    } catch {
      return 1;
    }
  }

  return { newV1, verifyV1, newImages, verifyImages, countVisit };
})();
