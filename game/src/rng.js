// Deterministic randomness: every expedition sector is grown from one seed, so a
// route can be replayed, compared and screenshot-staged byte for byte.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const TAU = Math.PI * 2;

export function angleLerp(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

// Original survey names: syllables a cartographer might pencil into a ledger.
const NAME_HEADS = ['Vel', 'Thren', 'Ossa', 'Kael', 'Mir', 'Sova', 'Ilya', 'Dun', 'Ash', 'Orin', 'Tess', 'Vay', 'Nym', 'Cald', 'Rhu', 'Esk'];
const NAME_TAILS = ['ara', 'une', 'ath', 'ora', 'is', 'ek', 'ova', 'ryn', 'essa', 'um', 'ara Minor', 'is Prime', 'oth', 'ine'];
const SITE_WORDS = ['Listening Post', 'Drift Chapel', 'Salt Archive', 'Quiet Foundry', 'Lantern Hulk', 'Seed Vault'];

export function worldName(rng, used) {
  for (let tries = 0; tries < 60; tries++) {
    const name = NAME_HEADS[(rng() * NAME_HEADS.length) | 0] + NAME_TAILS[(rng() * NAME_TAILS.length) | 0];
    if (!used.has(name)) { used.add(name); return name; }
  }
  const fallback = 'Ledger-' + ((rng() * 900 + 100) | 0);
  used.add(fallback);
  return fallback;
}

export function siteName(rng, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = 'The ' + SITE_WORDS[(rng() * SITE_WORDS.length) | 0];
    if (!used.has(name)) { used.add(name); return name; }
  }
  return 'Unmarked Hulk';
}
