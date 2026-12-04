// The Hollow Deep: one seeded sector of uncharted worlds, derelict sites,
// asteroid shoals, ion storms and gravity wells around a single home beacon.
// Distance is the difficulty dial — far worlds pay more data and cost more fuel.

import { mulberry32, worldName, siteName, dist, TAU } from './rng.js';

export const SECTOR = { w: 5600, h: 3800 };
export const HOME = { x: 700, y: 3000 };

export const WORLD_KINDS = {
  verdant:  { label: 'Verdant world',   hue: 145, data: 120, sample: 'spore glass',    trait: 'Canopy seas breathe in slow green tides.' },
  ocean:    { label: 'Ocean world',     hue: 205, data: 130, sample: 'brine pearl',    trait: 'One moonless ocean, lit by plankton weather.' },
  desert:   { label: 'Dune world',      hue: 38,  data: 105, sample: 'singing sand',   trait: 'Dunes hum a fifth below the wind.' },
  ice:      { label: 'Ice world',       hue: 190, data: 115, sample: 'blue core ice',  trait: 'Cracks glow where the deep sea presses up.' },
  volcanic: { label: 'Forge world',     hue: 14,  data: 170, sample: 'obsidian heart', trait: 'Rivers of glass still remember being fire.' },
  crystal:  { label: 'Crystal world',   hue: 275, data: 190, sample: 'prism shard',    trait: 'Forests of crystal ring when the sun rises.' },
  ringed:   { label: 'Ringed giant',    hue: 28,  data: 210, sample: 'ring frost',     trait: 'A bright ring of shattered shepherd moons.' },
  gas:      { label: 'Storm giant',     hue: 255, data: 160, sample: 'storm amber',    trait: 'A violet cyclone older than the beacon.' },
  relic:    { label: 'Relic world',     hue: 48,  data: 240, sample: 'ledger stone',   trait: 'Stone doors face a sky that no longer answers.' },
  station:  { label: 'Derelict site',   hue: 170, data: 150, sample: 'star chart',     trait: 'Someone charted this dark before you.' },
  rift:     { label: 'Anomaly rift',    hue: 315, data: 260, sample: 'echo filament',  trait: 'Your own scan returns half a second early.' },
  comet:    { label: 'Wandering comet', hue: 185, data: 140, sample: 'comet snow',     trait: 'It is leaving. Catch it or wave goodbye.' },
};

const KIND_PLAN = [
  'verdant', 'desert', 'ocean', 'ice', 'station', 'volcanic', 'crystal',
  'ringed', 'gas', 'relic', 'rift', 'verdant', 'ice', 'ocean', 'comet',
];

export function generateSector(seed) {
  const rng = mulberry32(seed * 2654435761 + 97);
  const used = new Set();
  const bodies = [];
  // Stratified chart: one world per cell of a jittered 5x3 grid so the whole
  // sector rewards travel, then kinds are dealt nearest-first from home —
  // gentle worlds close in, the rift and relic deep in the far dark.
  const cells = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      cells.push({
        x: 780 + col * 1080 + (rng() - 0.5) * 460,
        y: 560 + row * 1280 + (rng() - 0.5) * 460,
      });
    }
  }
  cells.sort((a, b) => dist(a.x, a.y, HOME.x, HOME.y) - dist(b.x, b.y, HOME.x, HOME.y));
  for (let i = 0; i < KIND_PLAN.length; i++) {
    const kind = KIND_PLAN[i];
    const x = Math.max(340, Math.min(SECTOR.w - 340, cells[i].x));
    const y = Math.max(320, Math.min(SECTOR.h - 320, cells[i].y));
    const spec = WORLD_KINDS[kind];
    const far = dist(x, y, HOME.x, HOME.y);
    const radius = kind === 'ringed' || kind === 'gas' ? 92 + rng() * 34
      : kind === 'station' || kind === 'rift' ? 44 + rng() * 14
      : kind === 'comet' ? 34
      : 56 + rng() * 42;
    bodies.push({
      id: bodies.length,
      kind,
      name: kind === 'station' ? siteName(rng, used) : worldName(rng, used),
      x, y, radius,
      hue: spec.hue + (rng() - 0.5) * 22,
      spin: rng() * TAU,
      bandSeed: (rng() * 1e9) | 0,
      moons: kind === 'ringed' || kind === 'gas' ? 2 : rng() < 0.45 ? 1 : 0,
      dataValue: Math.round(spec.data * (0.75 + far / 4200)),
      sample: spec.sample,
      trait: spec.trait,
      hazard: kind === 'volcanic' || kind === 'rift' ? 2 : kind === 'gas' || kind === 'crystal' ? 1 : 0,
      state: 'unknown', // unknown -> scanned -> surveyed
      scanPulse: 0,
      vx: kind === 'comet' ? -26 - rng() * 14 : 0,
      vy: kind === 'comet' ? 10 + rng() * 8 : 0,
    });
  }

  const shoals = [];
  for (let i = 0; i < 5; i++) {
    const cx = 1200 + rng() * 4000, cy = 500 + rng() * 2900;
    const rocks = [];
    for (let j = 0; j < 30; j++) {
      rocks.push({
        x: cx + (rng() - 0.5) * 620, y: cy + (rng() - 0.5) * 420,
        r: 7 + rng() * 19, rot: rng() * TAU, spin: (rng() - 0.5) * 0.4,
        seed: (rng() * 1e9) | 0,
      });
    }
    shoals.push({ x: cx, y: cy, rocks });
  }

  const storms = [];
  for (let i = 0; i < 3; i++) {
    storms.push({
      x: 1600 + rng() * 3400, y: 600 + rng() * 2600,
      r: 330 + rng() * 220, phase: rng() * TAU,
    });
  }

  const wells = bodies
    .filter((b) => b.kind === 'ringed' || b.kind === 'gas' || b.kind === 'rift')
    .map((b) => ({ x: b.x, y: b.y, r: b.radius * 4.6, pull: b.kind === 'rift' ? 150 : 105, bodyId: b.id }));

  const nebulae = [];
  for (let i = 0; i < 16; i++) {
    nebulae.push({
      x: rng() * SECTOR.w, y: rng() * SECTOR.h,
      r: 420 + rng() * 780, hue: [222, 262, 190, 315, 160][(rng() * 5) | 0],
      alpha: 0.028 + rng() * 0.055, seed: (rng() * 1e9) | 0,
    });
  }

  return { seed, bodies, shoals, storms, wells, nebulae };
}

export function nearestBody(bodies, x, y, maxRange) {
  let best = null, bestD = maxRange;
  for (const b of bodies) {
    const d = dist(x, y, b.x, b.y) - b.radius;
    if (d < bestD) { bestD = d; best = b; }
  }
  return best ? { body: best, surfaceDist: Math.max(0, bestD) } : null;
}
