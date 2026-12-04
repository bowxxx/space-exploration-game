// The Ledgerwing: a small survey ship with real drift. Thrust is cheap to start
// and expensive to stop, so every route is a fuel decision, not a teleport.

import { clamp, TAU } from './rng.js';

export const UPGRADES = [
  { id: 'tanks',   name: 'Long Tanks',      icon: 'FUEL',  text: '+45 max fuel, refilled now. Reach the far dark and still come home.' },
  { id: 'scanner', name: 'Deep Scanner',    icon: 'SCAN',  text: 'Scans resolve 60% faster and from 40% further away.' },
  { id: 'plating', name: 'Ablative Plating', icon: 'HULL', text: '+40 max hull, repaired now. Storms and shoals bite less.' },
  { id: 'drive',   name: 'Ion Drive Tuning', icon: 'DRIVE', text: 'Stronger thrust and boost for 30% less fuel.' },
  { id: 'scoop',   name: 'Sample Scoop',    icon: 'SCOOP', text: 'Every surface survey returns one extra sample.' },
  { id: 'lens',    name: 'Ledger Lens',     icon: 'DATA',  text: 'All future discoveries pay 35% more data.' },
];

export function freshShip(home) {
  return {
    x: home.x + 150, y: home.y - 60, vx: 0, vy: 0, angle: -0.7,
    fuel: 100, maxFuel: 100, hull: 100, maxHull: 100,
    thrusting: 0, boosting: false, braking: false,
    trail: [], invuln: 0, upgrades: [],
    stats: { thrust: 300, boostMul: 1.9, fuelRate: 1, scanRate: 1, scanRange: 1, dataMul: 1, bonusSample: 0 },
  };
}

export function applyUpgrade(ship, upgrade) {
  ship.upgrades.push(upgrade.id);
  const s = ship.stats;
  if (upgrade.id === 'tanks') { ship.maxFuel += 45; ship.fuel = ship.maxFuel; }
  if (upgrade.id === 'scanner') { s.scanRate *= 1.6; s.scanRange *= 1.4; }
  if (upgrade.id === 'plating') { ship.maxHull += 40; ship.hull = ship.maxHull; }
  if (upgrade.id === 'drive') { s.thrust *= 1.3; s.fuelRate *= 0.7; }
  if (upgrade.id === 'scoop') { s.bonusSample += 1; }
  if (upgrade.id === 'lens') { s.dataMul *= 1.35; }
}

// input: {ax, ay} desired thrust direction (not normalized), boost, brake flags.
export function stepShip(ship, input, dt, wells, bounds) {
  const s = ship.stats;
  const mag = Math.hypot(input.ax, input.ay);
  ship.boosting = !!(input.boost && mag > 0.1 && ship.fuel > 0);
  ship.braking = !!(input.brake && (Math.abs(ship.vx) > 4 || Math.abs(ship.vy) > 4));
  let burn = 0;
  if (mag > 0.1 && ship.fuel > 0) {
    const power = s.thrust * (ship.boosting ? s.boostMul : 1);
    ship.vx += (input.ax / mag) * Math.min(1, mag) * power * dt;
    ship.vy += (input.ay / mag) * Math.min(1, mag) * power * dt;
    burn = (ship.boosting ? 3.4 : 1.15) * s.fuelRate;
    ship.thrusting = ship.boosting ? 1.6 : 1;
    ship.angle = turnToward(ship.angle, Math.atan2(input.ay, input.ax), dt * 7);
  } else {
    ship.thrusting = Math.max(0, ship.thrusting - dt * 5);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 24) ship.angle = turnToward(ship.angle, Math.atan2(ship.vy, ship.vx), dt * 2.2);
  }
  if (ship.braking && ship.fuel > 0) {
    const damp = Math.pow(0.12, dt);
    ship.vx *= damp; ship.vy *= damp;
    burn += 0.8 * s.fuelRate;
  }
  ship.fuel = clamp(ship.fuel - burn * dt, 0, ship.maxFuel);

  for (const well of wells) { // gravity: free speed if you dare to slingshot
    const dx = well.x - ship.x, dy = well.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 60 && d < well.r) {
      const pull = well.pull * (1 - d / well.r) * dt;
      ship.vx += (dx / d) * pull;
      ship.vy += (dy / d) * pull;
    }
  }

  const drag = Math.pow(0.985, dt * 60); // whisper of drag so drift stays readable
  ship.vx *= drag; ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 620) { ship.vx *= 620 / speed; ship.vy *= 620 / speed; }
  ship.x = clamp(ship.x + ship.vx * dt, 60, bounds.w - 60);
  ship.y = clamp(ship.y + ship.vy * dt, 60, bounds.h - 60);
  ship.invuln = Math.max(0, ship.invuln - dt);

  ship.trail.push({ x: ship.x, y: ship.y, a: ship.thrusting });
  if (ship.trail.length > 42) ship.trail.shift();
  return burn;
}

function turnToward(a, b, maxStep) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + clamp(d, -maxStep, maxStep);
}

export function damageShip(ship, amount) {
  if (ship.invuln > 0) return false;
  ship.hull = clamp(ship.hull - amount, 0, ship.maxHull);
  ship.invuln = 0.7;
  return true;
}
