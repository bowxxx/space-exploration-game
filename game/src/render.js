// Rendering the Hollow Deep: parallax starfields, nebula veils, banded and
// cratered worlds with atmospheres and rings, derelicts, rifts, storms, shoals,
// the home beacon and the Ledgerwing herself. All procedural, no image files.

import { mulberry32, clamp, TAU } from './rng.js';
import { WORLD_KINDS } from './world.js';

export const INK = '#e8f4ff';
export const DIM = '#9db8d6';
export const CYAN = '#5ee7ff';
export const TEAL = '#2ee6a8';
export const AMBER = '#ffc857';
export const ROSE = '#ff7a90';

function hsl(h, s, l, a = 1) { return `hsla(${h},${s}%,${l}%,${a})`; }

export function makeStarfield(seed, count, w, h) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({ x: rng() * w, y: rng() * h, r: 0.5 + rng() * 1.7, tw: rng() * TAU, warm: rng() < 0.22 });
  }
  return stars;
}

export function drawBackdrop(ctx, view, cam, nebulae, starLayers, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, '#070b22');
  grad.addColorStop(0.55, '#04060f');
  grad.addColorStop(1, '#0a0718');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);

  for (const neb of nebulae) { // slow colour veils, parallax 0.35
    const x = neb.x * 0.35 - cam.x * 0.35 + view.w / 2;
    const y = neb.y * 0.35 - cam.y * 0.35 + view.h / 2;
    if (x < -neb.r || y < -neb.r || x > view.w + neb.r || y > view.h + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, hsl(neb.hue, 85, 55, neb.alpha));
    g.addColorStop(0.6, hsl(neb.hue + 30, 80, 40, neb.alpha * 0.45));
    g.addColorStop(1, 'hsla(0,0%,0%,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, neb.r, 0, TAU); ctx.fill();
  }

  starLayers.forEach((layer, li) => {
    const par = [0.18, 0.42, 0.7][li];
    for (const s of layer) {
      let x = (s.x - cam.x * par) % view.w; if (x < 0) x += view.w;
      let y = (s.y - cam.y * par) % view.h; if (y < 0) y += view.h;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
      ctx.fillStyle = s.warm ? `rgba(255,224,178,${0.75 * tw})` : `rgba(205,232,255,${0.8 * tw})`;
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, TAU); ctx.fill();
      if (s.r > 1.8) { // four-point sparkle on the brightest
        ctx.strokeStyle = `rgba(190,230,255,${0.35 * tw})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - s.r * 4, y); ctx.lineTo(x + s.r * 4, y);
        ctx.moveTo(x, y - s.r * 4); ctx.lineTo(x, y + s.r * 4);
        ctx.stroke();
      }
    }
  });
}

export function drawStorm(ctx, storm, sx, sy, time) {
  const pulse = 0.75 + 0.25 * Math.sin(time * 1.3 + storm.phase);
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, storm.r);
  g.addColorStop(0, `rgba(255,122,144,${0.10 * pulse})`);
  g.addColorStop(0.75, `rgba(190,80,220,${0.07 * pulse})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, storm.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,140,170,${0.4 * pulse})`;
  ctx.setLineDash([10, 14]);
  ctx.lineDashOffset = -time * 26;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, storm.r * 0.97, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  const rng = mulberry32((storm.phase * 1e6) | 0);
  ctx.strokeStyle = 'rgba(255,200,220,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) { // ion arcs
    const a = rng() * TAU + time * (0.25 + rng() * 0.3);
    const rr = storm.r * (0.35 + rng() * 0.5);
    const x = sx + Math.cos(a) * rr, y = sy + Math.sin(a) * rr;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 70, y + (rng() - 0.5) * 70);
    ctx.lineTo(x + (rng() - 0.5) * 110, y + (rng() - 0.5) * 110);
    ctx.stroke();
  }
  label(ctx, 'ION STORM', sx, sy - storm.r * 0.97 - 8, ROSE, 11, 'center');
}

export function drawShoal(ctx, shoal, cam, view) {
  for (const rock of shoal.rocks) {
    const x = rock.x - cam.x + view.w / 2, y = rock.y - cam.y + view.h / 2;
    if (x < -80 || y < -80 || x > view.w + 80 || y > view.h + 80) continue;
    const rng = mulberry32(rock.seed);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    const points = 8;
    for (let i = 0; i <= points; i++) {
      const a = (i / points) * TAU;
      const rr = rock.r * (0.72 + rng() * 0.45);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(-rock.r * 0.4, -rock.r * 0.4, 2, 0, 0, rock.r * 1.3);
    g.addColorStop(0, '#8d93a8'); g.addColorStop(0.6, '#4a4f63'); g.addColorStop(1, '#232636');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(190,205,235,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(20,22,34,0.55)';
    ctx.beginPath(); ctx.arc(rock.r * 0.25, rock.r * 0.15, rock.r * 0.28, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// Planets are painted once into an offscreen sprite (surface, bands, ring,
// terminator) and blitted each frame; moons, pulses and beams stay live.
function bodySprite(body) {
  if (body._sprite) return body._sprite;
  const r = body.radius;
  const size = Math.ceil(r * 4.6);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  paintPlanet(g, body, size / 2, size / 2);
  body._sprite = c;
  return c;
}

export function drawBody(ctx, body, sx, sy, time, opts = {}) {
  const r = body.radius;
  if (body.kind === 'station') return drawStation(ctx, body, sx, sy, time);
  if (body.kind === 'rift') return drawRift(ctx, body, sx, sy, time);
  if (body.kind === 'comet') drawCometTail(ctx, body, sx, sy, time);
  const sprite = bodySprite(body);
  ctx.drawImage(sprite, sx - sprite.width / 2, sy - sprite.height / 2);
  drawMoons(ctx, body, sx, sy, time);
  if (opts.orbitRing) {
    ctx.strokeStyle = 'rgba(94,231,255,0.28)';
    ctx.setLineDash([4, 9]);
    ctx.beginPath(); ctx.arc(sx, sy, r + 46, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function paintPlanet(ctx, body, sx, sy) {
  const r = body.radius;
  const time = 0;

  // Atmosphere halo
  const halo = ctx.createRadialGradient(sx, sy, r * 0.8, sx, sy, r * 1.55);
  halo.addColorStop(0, hsl(body.hue, 90, 65, 0.34));
  halo.addColorStop(1, 'hsla(0,0%,0%,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(sx, sy, r * 1.55, 0, TAU); ctx.fill();

  if (body.kind === 'ringed') drawRing(ctx, body, sx, sy, false);

  // Sphere with offset sunlight
  const g = ctx.createRadialGradient(sx - r * 0.45, sy - r * 0.5, r * 0.1, sx, sy, r * 1.15);
  g.addColorStop(0, hsl(body.hue, 72, 72));
  g.addColorStop(0.45, hsl(body.hue, 68, 48));
  g.addColorStop(0.8, hsl(body.hue + 18, 62, 26));
  g.addColorStop(1, hsl(body.hue + 30, 58, 13));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.clip();
  paintSurface(ctx, body, sx, sy, time);
  // Terminator shadow
  const shade = ctx.createLinearGradient(sx - r, sy - r * 0.4, sx + r, sy + r * 0.5);
  shade.addColorStop(0.42, 'rgba(0,0,10,0)');
  shade.addColorStop(0.78, 'rgba(0,0,14,0.55)');
  shade.addColorStop(1, 'rgba(0,0,16,0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = hsl(body.hue, 90, 78, 0.65);
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.stroke();

  if (body.kind === 'ringed') drawRing(ctx, body, sx, sy, true);
}

function paintSurface(ctx, body, sx, sy, time) {
  const r = body.radius;
  const rng = mulberry32(body.bandSeed);
  const drift = (time * 2.2 + body.spin * 20) % (r * 2);
  if (body.kind === 'gas' || body.kind === 'ringed') {
    for (let i = 0; i < 9; i++) {
      const yOff = -r + (i / 8) * r * 2 + Math.sin(i * 2.1 + body.spin) * 4;
      ctx.fillStyle = hsl(body.hue + (rng() - 0.5) * 46, 66, 34 + rng() * 34, 0.5);
      ctx.beginPath();
      ctx.ellipse(sx, sy + yOff, r * 1.05, r * (0.07 + rng() * 0.09), 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = hsl(body.hue + 150, 85, 62, 0.75); // the great storm eye
    ctx.beginPath();
    ctx.ellipse(sx + r * 0.28, sy + r * 0.22, r * 0.3, r * 0.17, -0.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(sx + r * 0.28, sy + r * 0.22, r * 0.2, r * 0.1, -0.2, 0, TAU);
    ctx.stroke();
    return;
  }
  // Continents / seas / dunes as seeded soft blobs scrolling with rotation.
  for (let i = 0; i < 15; i++) {
    const bx = sx - r + ((rng() * r * 2 + drift) % (r * 2));
    const by = sy + (rng() - 0.5) * r * 1.55;
    const br = r * (0.14 + rng() * 0.34);
    const light = body.kind === 'ice' ? 78 : body.kind === 'volcanic' ? 22 : 38 + rng() * 26;
    ctx.fillStyle = hsl(body.hue + (rng() - 0.5) * 54, body.kind === 'desert' ? 74 : 62, light, 0.55);
    ctx.beginPath();
    ctx.ellipse(bx, by, br, br * (0.45 + rng() * 0.4), rng() * TAU, 0, TAU);
    ctx.fill();
  }
  if (body.kind === 'volcanic') { // lava seams
    ctx.strokeStyle = 'rgba(255,140,40,0.9)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      let x = sx + (rng() - 0.5) * r * 1.5, y = sy + (rng() - 0.5) * r * 1.5;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) { x += (rng() - 0.5) * r * 0.55; y += (rng() - 0.5) * r * 0.55; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
  if (body.kind === 'crystal') { // glittering facets
    for (let i = 0; i < 26; i++) {
      const x = sx + (rng() - 0.5) * r * 1.7, y = sy + (rng() - 0.5) * r * 1.7;
      ctx.fillStyle = `rgba(240,220,255,${0.35 + rng() * 0.6})`;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rng() * TAU);
      ctx.fillRect(-1.6, -5 - rng() * 7, 3.2, 10 + rng() * 14);
      ctx.restore();
    }
  }
  if (body.kind === 'relic') { // stone doors and causeways
    ctx.strokeStyle = 'rgba(255,220,150,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const x = sx + (rng() - 0.5) * r * 1.4, y = sy + (rng() - 0.5) * r * 1.4;
      ctx.strokeRect(x - 7, y - 13, 14, 26);
      ctx.beginPath(); ctx.moveTo(x, y + 13); ctx.lineTo(x + (rng() - 0.5) * 90, y + 44); ctx.stroke();
    }
  }
  // Polar caps and cloud wisps for the living worlds
  if (['verdant', 'ocean', 'ice'].includes(body.kind)) {
    ctx.fillStyle = 'rgba(245,252,255,0.85)';
    ctx.beginPath(); ctx.ellipse(sx, sy - r * 0.9, r * 0.52, r * 0.2, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx, sy + r * 0.93, r * 0.44, r * 0.16, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    for (let i = 0; i < 7; i++) {
      const bx = sx - r + ((rng() * r * 2 + drift * 1.6) % (r * 2));
      ctx.beginPath();
      ctx.ellipse(bx, sy + (rng() - 0.5) * r * 1.5, r * (0.24 + rng() * 0.3), r * 0.07, 0, 0, TAU);
      ctx.fill();
    }
  }
  // Craters on the dry worlds
  if (['desert', 'ice', 'relic'].includes(body.kind)) {
    for (let i = 0; i < 9; i++) {
      const x = sx + (rng() - 0.5) * r * 1.6, y = sy + (rng() - 0.5) * r * 1.6, cr = 4 + rng() * r * 0.14;
      ctx.fillStyle = 'rgba(10,10,24,0.35)';
      ctx.beginPath(); ctx.arc(x, y, cr, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(x, y, cr, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
    }
  }
}

function drawRing(ctx, body, sx, sy, front) {
  const r = body.radius;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.32);
  for (let i = 0; i < 5; i++) {
    const rr = r * (1.38 + i * 0.135);
    ctx.strokeStyle = hsl(body.hue + 12, 74, 74 - i * 8, front ? 0.8 : 0.5);
    ctx.lineWidth = r * 0.042;
    ctx.beginPath();
    ctx.ellipse(0, 0, rr, rr * 0.34, 0, front ? 0.12 : Math.PI + 0.12, front ? Math.PI - 0.12 : TAU - 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMoons(ctx, body, sx, sy, time) {
  for (let i = 0; i < body.moons; i++) {
    const orbit = body.radius * (1.85 + i * 0.62);
    const a = body.spin + time * (0.11 - i * 0.035) + i * 2.4;
    const x = sx + Math.cos(a) * orbit, y = sy + Math.sin(a) * orbit * 0.62;
    ctx.strokeStyle = 'rgba(160,200,240,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(sx, sy, orbit, orbit * 0.62, 0, 0, TAU); ctx.stroke();
    const mr = 9 + i * 4;
    const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, mr * 1.2);
    g.addColorStop(0, '#dfe9f5'); g.addColorStop(1, '#5a6884');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, mr, 0, TAU); ctx.fill();
  }
}

function drawStation(ctx, body, sx, sy, time) {
  const r = body.radius;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 2.1);
  glow.addColorStop(0, 'rgba(46,230,168,0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, r * 2.1, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(time * 0.07 + body.spin) * 0.16);
  ctx.strokeStyle = '#bfe9dd'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(46,230,168,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    ctx.strokeStyle = '#8fb8ad'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
    ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
    ctx.stroke();
    // solar wings
    ctx.save();
    ctx.translate(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = 'rgba(64,120,220,0.85)';
    ctx.fillRect(-r * 0.42, -6, r * 0.84, 12);
    ctx.strokeStyle = 'rgba(180,220,255,0.7)'; ctx.lineWidth = 1;
    for (let j = -3; j <= 3; j++) { ctx.beginPath(); ctx.moveTo(j * r * 0.12, -6); ctx.lineTo(j * r * 0.12, 6); ctx.stroke(); }
    ctx.restore();
  }
  const hub = ctx.createRadialGradient(-6, -6, 2, 0, 0, r * 0.34);
  hub.addColorStop(0, '#eafff6'); hub.addColorStop(1, '#3d7a6c');
  ctx.fillStyle = hub;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill();
  const blink = (Math.sin(time * 2.6 + body.spin) > 0.55);
  if (blink) {
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(0, -r * 0.82, 4.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawRift(ctx, body, sx, sy, time) {
  const r = body.radius;
  for (let i = 5; i >= 0; i--) {
    const rr = r * (0.45 + i * 0.24);
    ctx.strokeStyle = hsl(315 - i * 16, 92, 62, 0.16 + i * 0.09);
    ctx.lineWidth = 5 - i * 0.5;
    ctx.beginPath();
    const start = time * (0.7 - i * 0.09) + body.spin;
    ctx.arc(sx, sy, rr, start, start + Math.PI * (1.25 + i * 0.1));
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 0.72);
  core.addColorStop(0, 'rgba(255,240,255,0.95)');
  core.addColorStop(0.35, 'rgba(230,120,255,0.55)');
  core.addColorStop(1, 'rgba(60,0,90,0)');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(sx, sy, r * 0.72, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0b0218';
  ctx.beginPath(); ctx.arc(sx, sy, r * 0.2, 0, TAU); ctx.fill();
}

function drawCometTail(ctx, body, sx, sy, time) {
  const ang = Math.atan2(-body.vy, -body.vx);
  for (let i = 0; i < 3; i++) {
    const len = 300 - i * 70;
    const spread = (i - 1) * 0.09;
    const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang + spread) * len, sy + Math.sin(ang + spread) * len);
    g.addColorStop(0, 'rgba(190,245,255,0.55)');
    g.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 15 - i * 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang + spread) * len, sy + Math.sin(ang + spread) * len);
    ctx.stroke();
  }
}

export function drawHomeBeacon(ctx, sx, sy, time, ready) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 190);
  glow.addColorStop(0, ready ? `rgba(46,230,168,${0.30 * pulse})` : `rgba(255,200,87,${0.26 * pulse})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, 190, 0, TAU); ctx.fill();
  ctx.strokeStyle = ready ? TEAL : AMBER;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath(); ctx.arc(sx, sy, 118, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.stroke();
    ctx.fillStyle = ready ? TEAL : AMBER;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 44, Math.sin(a) * 44, 6, 0, TAU); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath(); ctx.arc(sx, sy, 11, 0, TAU); ctx.fill();
  label(ctx, ready ? 'HOME BEACON — DOCK TO FINISH' : 'HOME BEACON', sx, sy - 140, ready ? TEAL : AMBER, 13, 'center');
}

export function drawShip(ctx, ship, sx, sy, time) {
  // Engine trail
  for (let i = 0; i < ship.trail.length; i++) {
    const p = ship.trail[i];
    if (p.a <= 0.05) continue;
    const t = i / ship.trail.length;
    ctx.fillStyle = `rgba(94,231,255,${0.20 * t * p.a})`;
    ctx.beginPath();
    ctx.arc(sx + (p.x - ship.x), sy + (p.y - ship.y), 3 + 9 * t, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.scale(1.32, 1.32); // a silhouette you know at a glance
  if (ship.thrusting > 0.05) { // flame
    const len = 30 * ship.thrusting + Math.sin(time * 42) * 6;
    const g = ctx.createLinearGradient(-16, 0, -16 - len, 0);
    g.addColorStop(0, 'rgba(255,246,200,0.95)');
    g.addColorStop(0.4, 'rgba(94,231,255,0.85)');
    g.addColorStop(1, 'rgba(60,120,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-15, -6); ctx.lineTo(-16 - len, 0); ctx.lineTo(-15, 6);
    ctx.closePath(); ctx.fill();
  }
  // Wings with survey vanes
  ctx.fillStyle = '#2b6f8e';
  ctx.beginPath();
  ctx.moveTo(-4, -5); ctx.lineTo(-22, -26); ctx.lineTo(-10, -27); ctx.lineTo(4, -9);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 5); ctx.lineTo(-22, 26); ctx.lineTo(-10, 27); ctx.lineTo(4, 9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = CYAN;
  ctx.fillRect(-23, -28, 13, 3.4);
  ctx.fillRect(-23, 24.6, 13, 3.4);
  // Hull
  const hull = ctx.createLinearGradient(0, -12, 0, 12);
  hull.addColorStop(0, '#f4fbff');
  hull.addColorStop(0.5, '#b9d9ea');
  hull.addColorStop(1, '#5f87a3');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(14, -11, -8, -10);
  ctx.lineTo(-18, -6); ctx.lineTo(-18, 6); ctx.lineTo(-8, 10);
  ctx.quadraticCurveTo(14, 11, 30, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,50,80,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Canopy and ledger stripe
  ctx.fillStyle = '#123a5e';
  ctx.beginPath(); ctx.ellipse(11, 0, 10, 5.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(160,235,255,0.9)';
  ctx.beginPath(); ctx.ellipse(14, -1.6, 5, 2.2, -0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(-14, -2, 16, 4);
  ctx.fillStyle = ship.invuln > 0 && Math.sin(time * 30) > 0 ? ROSE : TEAL;
  ctx.beginPath(); ctx.arc(-19, 0, 3.4, 0, TAU); ctx.fill();
  ctx.restore();
  label(ctx, 'LEDGERWING', sx, sy + 44, 'rgba(190,230,255,0.85)', 10.5, 'center');
}

export function drawScanBeam(ctx, ship, body, sx, sy, bx, by, progress, time) {
  const wobble = Math.sin(time * 9) * 6;
  ctx.strokeStyle = `rgba(94,231,255,${0.35 + progress * 0.5})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 9]);
  ctx.lineDashOffset = -time * 90;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo((sx + bx) / 2, (sy + by) / 2 + wobble, bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  // Resolving ring around the world
  ctx.strokeStyle = 'rgba(94,231,255,0.30)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(bx, by, body.radius + 26, 0, TAU); ctx.stroke();
  ctx.strokeStyle = CYAN;
  ctx.beginPath();
  ctx.arc(bx, by, body.radius + 26, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
  ctx.stroke();
  for (let i = 0; i < 4; i++) { // corner brackets
    const a = (i / 4) * TAU + Math.PI / 4 + time * 0.4;
    const x = bx + Math.cos(a) * (body.radius + 40), y = by + Math.sin(a) * (body.radius + 40);
    ctx.strokeStyle = CYAN; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 12, y - Math.sin(a) * 12);
    ctx.lineTo(x, y);
    ctx.lineTo(x - Math.cos(a + Math.PI / 2) * 12, y - Math.sin(a + Math.PI / 2) * 12);
    ctx.stroke();
  }
}

export function label(ctx, text, x, y, color, size = 12, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(2,6,16,0.72)';
  ctx.fillText(text, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function bodyTitle(body) {
  if (body.state === 'unknown') return 'UNCHARTED SIGNAL';
  return body.name.toUpperCase();
}

export function bodySubtitle(body) {
  const spec = WORLD_KINDS[body.kind];
  if (body.state === 'unknown') return 'hold E in range to scan';
  if (body.state === 'scanned') return `${spec.label} · press F to survey surface`;
  return `${spec.label} · catalogued ✓`;
}

export { clamp };
