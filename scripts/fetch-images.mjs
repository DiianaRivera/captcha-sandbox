#!/usr/bin/env node
// Downloads openly licensed photos from Wikimedia Commons for the v2 image challenge.
// Keeps only CC0, public domain, CC BY and CC BY-SA images, and records author + license
// for each one in static/captcha-images/credits.json (shown on the /credits page).
//
// Usage: npm run fetch-images            (tops each category up to PER_CATEGORY photos)
//        npm run fetch-images -- --force (re-downloads everything)
//
// To drop a bad photo, add its Commons title to static/captcha-images/rejected.json and run again:
// the photo is deleted and replaced, and that title is never downloaded again.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'static', 'captcha-images');
const PER_CATEGORY = 16;
const THUMB_WIDTH = 330; // one of Wikimedia's standard thumbnail sizes
const USER_AGENT = 'CAPTCHASandbox/1.0 (local educational project; Node fetch)';
const FORCE = process.argv.includes('--force');

// Several queries per category: Commons search is broad, so we mix phrasings.
const CATEGORIES = {
  bicycles: ['bicycle parked street', 'bicycles city', 'bike rack'],
  buses: ['city bus -terminal -station -subway -map -sign', 'transit bus route -terminal -station',
    'articulated bus', 'double decker bus street -station', 'bus at bus stop -station -terminal'],
  // Generic "car" searches return car parks and train cars; model names return actual cars.
  cars: ['Toyota Corolla parked', 'Honda Civic parked', 'Volkswagen Golf parked', 'Ford Focus parked',
    'Hyundai parked street', 'Nissan parked street', 'Kia parked street'],
  crosswalks: ['zebra crossing', 'pedestrian crossing street', 'crosswalk'],
  'fire hydrants': ['fire hydrant street', 'fire hydrant sidewalk', 'hydrant'],
  motorcycles: ['motorcycle parked', 'motorcycle street', 'motorbike'],
  'traffic lights': ['traffic light', 'traffic signal intersection', 'traffic lights street'],
  bridges: ['bridge river', 'road bridge', 'footbridge'],
  boats: ['boat harbor', 'fishing boat', 'boats marina'],
};

const LICENSE_OK = /^(cc0|public domain|pd|cc[ -]by(-sa)?[ -]?\d)/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stripHtml = (s = '') => s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const slug = (s) => s.replace(/\s+/g, '-');

async function getJson(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (res.ok) return res.json();
    if (res.status === 429) { await sleep(3000 * attempt); continue; }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Rate limited: ${url}`);
}

async function search(query) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '40',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime|size',
    iiurlwidth: String(THUMB_WIDTH),
    origin: '*',
  });
  const data = await getJson('https://commons.wikimedia.org/w/api.php?' + params);
  return Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index);
}

function usable(page) {
  const info = page.imageinfo?.[0];
  if (!info || info.mime !== 'image/jpeg') return null;
  if (info.width < 640 || info.height < 480) return null;
  const ratio = info.width / info.height;
  if (ratio < 0.6 || ratio > 2.2) return null; // skip panoramas and tall strips
  const meta = info.extmetadata || {};
  const license = meta.LicenseShortName?.value || '';
  if (!LICENSE_OK.test(license)) return null;
  if (meta.Restrictions?.value) return null;
  return {
    title: page.title.replace(/^File:/, ''),
    author: stripHtml(meta.Artist?.value) || 'Unknown',
    license,
    licenseUrl: meta.LicenseUrl?.value || '',
    source: info.descriptionurl,
    thumb: info.thumburl,
  };
}

async function download(url, dest) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (res.ok) {
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      return;
    }
    if (res.status === 429) { await sleep(3000 * attempt); continue; }
    throw new Error(`HTTP ${res.status}`);
  }
  throw new Error('rate limited');
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const creditsFile = path.join(OUT, 'credits.json');
  const rejectedFile = path.join(OUT, 'rejected.json');
  let credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : [];
  const rejected = new Set(fs.existsSync(rejectedFile) ? JSON.parse(fs.readFileSync(rejectedFile, 'utf8')) : []);

  for (const [category, queries] of Object.entries(CATEGORIES)) {
    const dir = path.join(OUT, slug(category));
    fs.mkdirSync(dir, { recursive: true });
    let mine = credits.filter((c) => c.category === category);
    for (const c of mine) {
      if (FORCE || rejected.has(c.title)) fs.rmSync(path.join(OUT, c.file), { force: true });
    }
    mine = FORCE ? [] : mine.filter((c) => !rejected.has(c.title));

    const need = PER_CATEGORY - mine.length;
    if (need <= 0) {
      console.log(`${category}: ${mine.length} photos, nothing to do`);
      credits = credits.filter((c) => c.category !== category).concat(mine);
      continue;
    }

    const picked = [];
    const seen = new Set([...rejected, ...mine.map((c) => c.title)]);
    for (const q of queries) {
      if (picked.length >= need) break;
      for (const page of await search(q)) {
        if (picked.length >= need) break;
        if (seen.has(page.title.replace(/^File:/, ''))) continue;
        seen.add(page.title.replace(/^File:/, ''));
        const item = usable(page);
        if (item) picked.push(item);
      }
      await sleep(500);
    }

    let next = Math.max(0, ...mine.map((c) => parseInt(path.basename(c.file), 10) || 0)) + 1;
    const added = [];
    for (const item of picked) {
      const file = `${slug(category)}/${String(next).padStart(2, '0')}.jpg`;
      try {
        await download(item.thumb, path.join(OUT, file));
        const { thumb, ...rest } = item;
        added.push({ file, category, ...rest });
        next++;
      } catch (err) {
        console.warn(`  skip ${item.title}: ${err.message}`);
      }
      await sleep(250);
    }
    credits = credits.filter((c) => c.category !== category).concat(mine, added);
    console.log(`${category}: kept ${mine.length}, added ${added.length}` +
      (added.length ? ` (${added.map((a) => path.basename(a.file, '.jpg')).join(', ')})` : ''));
  }

  fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 2));
  console.log(`\nSaved ${credits.length} photos to ${path.relative(ROOT, OUT)}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
