// STARLEDGER — Chart the Hollow Deep.
// Pilot the survey ship Ledgerwing through a seeded sector of uncharted worlds:
// scan them, survey their surfaces, log every discovery, choose refits, and
// dock home before fuel, hull or the sol runs out. Keyboard + mouse, offline.

import { clamp, dist, mulberry32, TAU } from './rng.js';
import { SECTOR, HOME, WORLD_KINDS, generateSector, nearestBody } from './world.js';
import { UPGRADES, freshShip, applyUpgrade, stepShip, damageShip } from './ship.js';
import { SurveyAudio } from './audio.js';
import {
  makeStarfield, drawBackdrop, drawStorm, drawShoal, drawBody, drawHomeBeacon,
  drawShip, drawScanBeam, label, bodyTitle, bodySubtitle, CYAN, TEAL, AMBER, ROSE, INK, DIM,
} from './render.js';
import {
  GOAL, drawHud, drawMenu, drawBriefing, drawHelp, drawPause,
  drawUpgradeChoice, drawChart, drawEnd, menuButtons, upgradeCards,
} from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new SurveyAudio();
const params = new URLSearchParams(location.search);
const view = { w: 1280, h: 720 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const G = {
  mode: 'menu', // menu | briefing | help | play | chart | upgrade | pause | end
  seed: Number(params.get('seed')) || 20261204,
  sector: null, ship: null,
  cam: { x: HOME.x + 500, y: HOME.y - 500 },
  time: 0, solLeft: GOAL.solSeconds,
  data: 0, samples: 0, catalogued: 0, surveyed: 0,
  log: [], target: null, scan: null, survey: null,
  message: '', msgT: 0, particles: [], floaters: [], route: [],
  upgradeOffer: [], refitsGiven: 0, won: false, endReason: '', grade: '—',
  shake: 0, warnT: 0, routeT: 0, homeHinted: false, cometWarned: false,
  starLayers: [makeStarfield(11, 170, 1600, 1000), makeStarfield(23, 130, 1600, 1000), makeStarfield(37, 80, 1600, 1000)],
};
window.__starledger = G;

function announce(text) { statusEl.textContent = text; }

function logEvent(text, kind = 'info') {
  G.log.push({ text, kind });
  if (G.log.length > 40) G.log.shift();
}

function toast(text, seconds = 3.2) {
  G.message = text;
  G.msgT = seconds;
  announce(text);
}

function burst(x, y, color, count = 26, speed = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU, v = speed * (0.25 + Math.random() * 0.9);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.9, maxLife: 1.6, color, r: 1.6 + Math.random() * 2.6,
    });
  }
}

function floater(x, y, text, color) {
  G.floaters.push({ x, y, text, color, life: 2.2 });
}

function newExpedition(seed) {
  G.seed = seed;
  G.sector = generateSector(seed);
  G.ship = freshShip(HOME);
  G.cam = { x: G.ship.x + 160, y: G.ship.y - 80 };
  G.solLeft = GOAL.solSeconds;
  G.data = 0; G.samples = 0; G.catalogued = 0; G.surveyed = 0;
  G.log = []; G.scan = null; G.survey = null;
  G.particles = []; G.floaters = []; G.route = [{ x: G.ship.x, y: G.ship.y }];
  G.refitsGiven = 0; G.won = false; G.grade = '—'; G.homeHinted = false; G.cometWarned = false;
  G.target = nearestUnknown();
  logEvent('Ledgerwing away from home beacon', 'info');
  logEvent('15 uncharted signals on scope', 'info');
  toast('CHART THE HOLLOW DEEP — follow the amber arrow', 4);
}

function nearestUnknown() {
  let best = null, bestD = Infinity;
  for (const b of G.sector.bodies) {
    if (b.state !== 'unknown') continue;
    const d = dist(G.ship.x, G.ship.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

function readyToDock() {
  return G.catalogued >= GOAL.catalog && G.surveyed >= GOAL.survey;
}

// ---------- input ----------
const keys = new Set();
const mouse = { x: 0, y: 0, down: false };
let hoverId = null, hoverCard = -1;

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  audio.unlock();
  handleKey(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; updateHover(); });
canvas.addEventListener('mousedown', (e) => {
  mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY;
  audio.unlock();
  handleClick(e.clientX, e.clientY);
});
window.addEventListener('mouseup', () => { mouse.down = false; });

function updateHover() {
  hoverId = null; hoverCard = -1;
  if (G.mode === 'menu') {
    for (const b of menuButtons(view)) {
      if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) hoverId = b.id;
    }
  }
  if (G.mode === 'upgrade') {
    upgradeCards(view).forEach((c, i) => {
      if (mouse.x >= c.x && mouse.x <= c.x + c.w && mouse.y >= c.y && mouse.y <= c.y + c.h) hoverCard = i;
    });
  }
}

function startPlay() {
  audio.unlock(); audio.click();
  newExpedition(G.seed);
  G.mode = 'play';
}

function handleKey(k) {
  if (k === 'n') { toast(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.4); return; }
  switch (G.mode) {
    case 'menu':
      if (k === 'enter') startPlay();
      if (k === 'b') G.mode = 'briefing';
      if (k === 'h') G.mode = 'help';
      break;
    case 'briefing':
      if (k === 'enter') startPlay();
      if (k === 'escape') G.mode = 'menu';
      break;
    case 'help':
      if (k === 'escape' || k === 'h') G.mode = G.returnMode || 'menu';
      break;
    case 'play':
      if (k === 'p' || k === 'escape') G.mode = 'pause';
      else if (k === 'm' || k === 'tab') G.mode = 'chart';
      else if (k === 'h') { G.returnMode = 'play'; G.mode = 'help'; }
      else if (k === 'f') beginSurvey();
      break;
    case 'chart':
      if (k === 'm' || k === 'tab' || k === 'escape') G.mode = 'play';
      break;
    case 'pause':
      if (k === 'p' || k === 'escape') G.mode = 'play';
      else if (k === 'm') G.mode = 'chart';
      else if (k === 'r') startPlay();
      break;
    case 'upgrade':
      if (['1', '2', '3'].includes(k)) chooseUpgrade(Number(k) - 1);
      break;
    case 'end':
      if (k === 'enter') { G.seed = (G.seed * 31 + 17) % 999999937; startPlay(); }
      else if (k === 'r') startPlay();
      break;
  }
}

function handleClick(x, y) {
  if (G.mode === 'menu') {
    for (const b of menuButtons(view)) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.id === 'launch') startPlay();
        else if (b.id === 'briefing') G.mode = 'briefing';
        else { G.returnMode = 'menu'; G.mode = 'help'; }
        audio.click();
        return;
      }
    }
  } else if (G.mode === 'briefing') {
    startPlay();
  } else if (G.mode === 'help') {
    G.mode = G.returnMode || 'menu';
  } else if (G.mode === 'upgrade') {
    upgradeCards(view).forEach((c, i) => {
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) chooseUpgrade(i);
    });
  } else if (G.mode === 'play') {
    const wx = x + G.cam.x - view.w / 2, wy = y + G.cam.y - view.h / 2;
    const hit = nearestBody(G.sector.bodies, wx, wy, 60);
    if (hit) {
      G.target = hit.body;
      toast(`TARGET SET — ${bodyTitle(hit.body)}`, 1.8);
      audio.click();
    }
  } else if (G.mode === 'chart') {
    G.mode = 'play';
  }
}

function readThrust() {
  let ax = 0, ay = 0;
  if (keys.has('a') || keys.has('arrowleft')) ax -= 1;
  if (keys.has('d') || keys.has('arrowright')) ax += 1;
  if (keys.has('w') || keys.has('arrowup')) ay -= 1;
  if (keys.has('s') || keys.has('arrowdown')) ay += 1;
  if (mouse.down && G.mode === 'play') {
    const sx = G.ship.x - G.cam.x + view.w / 2;
    const sy = G.ship.y - G.cam.y + view.h / 2;
    const dx = mouse.x - sx, dy = mouse.y - sy;
    if (Math.hypot(dx, dy) > 26) { ax = dx / 160; ay = dy / 160; }
  }
  return {
    ax, ay,
    boost: keys.has('shift'),
    brake: keys.has(' '),
  };
}

// ---------- exploration actions ----------
function scanRange(body) {
  return body.radius + 240 * G.ship.stats.scanRange;
}

function updateScan(dt) {
  const holding = keys.has('e');
  const near = nearestBody(G.sector.bodies.filter((b) => b.state === 'unknown'),
    G.ship.x, G.ship.y, 240 * G.ship.stats.scanRange);
  if (holding && near) {
    if (!G.scan || G.scan.body !== near.body) G.scan = { body: near.body, progress: 0, ping: 0 };
    G.scan.progress += (dt / 2.7) * G.ship.stats.scanRate;
    G.scan.ping -= dt;
    if (G.scan.ping <= 0) { audio.scanPing(G.scan.progress); G.scan.ping = 0.34; }
    G.target = near.body;
    if (G.scan.progress >= 1) completeScan(near.body);
  } else if (G.scan) {
    G.scan.progress -= dt * 0.55;
    if (G.scan.progress <= 0) G.scan = null;
  }
}

function completeScan(body) {
  body.state = 'scanned';
  body.scanPulse = 1;
  G.scan = null;
  G.catalogued += 1;
  const gained = Math.round(body.dataValue * G.ship.stats.dataMul);
  G.data += gained;
  const spec = WORLD_KINDS[body.kind];
  logEvent(`Catalogued ${body.name} — ${spec.label}`, 'find');
  logEvent(`+${gained} data · ${body.trait}`, 'info');
  toast(`DISCOVERY — ${body.name.toUpperCase()}  +${gained} DATA`, 3.6);
  floater(body.x, body.y - body.radius - 34, `+${gained} DATA`, CYAN);
  burst(body.x, body.y, CYAN, 34, 240);
  audio.discovery();
  if (G.target === body) G.target = nearestUnknown() || body;
  if (G.catalogued % 3 === 0 && G.refitsGiven < 3) {
    G.refitsGiven += 1;
    const rng = mulberry32(G.seed + G.refitsGiven * 7919);
    const pool = UPGRADES.filter((u) => !G.ship.upgrades.includes(u.id));
    G.upgradeOffer = [];
    while (G.upgradeOffer.length < 3 && pool.length) {
      G.upgradeOffer.push(pool.splice((rng() * pool.length) | 0, 1)[0]);
    }
    G.mode = 'upgrade';
  }
}

function beginSurvey() {
  const near = nearestBody(G.sector.bodies.filter((b) => b.state === 'scanned'),
    G.ship.x, G.ship.y, 210);
  if (!near) {
    const scanned = G.sector.bodies.some((b) => b.state === 'scanned');
    toast(scanned ? 'TOO FAR — enter low orbit to survey' : 'SCAN A WORLD FIRST (hold E)', 2.2);
    return;
  }
  G.survey = { body: near.body, progress: 0, tick: 0 };
  G.target = near.body;
  toast(`SURVEYING ${near.body.name.toUpperCase()} — hold position`, 2.4);
}

function updateSurvey(dt) {
  if (!G.survey) return;
  const body = G.survey.body;
  const d = dist(G.ship.x, G.ship.y, body.x, body.y) - body.radius;
  const speed = Math.hypot(G.ship.vx, G.ship.vy);
  if (d > 260 || speed > 300) {
    G.survey.progress -= dt * 0.4;
    if (G.survey.progress <= 0) { G.survey = null; toast('SURVEY ABORTED — orbit lost', 2); }
    return;
  }
  G.survey.progress += dt / 3.4;
  G.survey.tick -= dt;
  if (G.survey.tick <= 0) {
    G.survey.tick = 0.42;
    audio.scanPing(0.3 + G.survey.progress * 0.7);
    burst(G.ship.x, G.ship.y, TEAL, 5, 90);
    if (body.hazard > 0 && Math.random() < 0.4 * body.hazard) {
      if (damageShip(G.ship, 3.5)) {
        G.shake = Math.max(G.shake, 5);
        floater(G.ship.x, G.ship.y - 42, 'SURFACE HAZARD −HULL', ROSE);
        audio.thud();
      }
    }
  }
  if (G.survey.progress >= 1) completeSurvey(body);
}

function completeSurvey(body) {
  body.state = 'surveyed';
  G.survey = null;
  G.surveyed += 1;
  const samples = 1 + G.ship.stats.bonusSample + (body.hazard > 0 ? 1 : 0);
  G.samples += samples;
  const gained = Math.round(60 * G.ship.stats.dataMul);
  G.data += gained;
  logEvent(`Surveyed ${body.name} — ${samples}× ${body.sample}`, 'find');
  toast(`SURVEY COMPLETE — +${samples} SAMPLE${samples > 1 ? 'S' : ''} · +${gained} DATA`, 3.4);
  floater(body.x, body.y - body.radius - 34, `+${samples} ${body.sample.toUpperCase()}`, AMBER);
  burst(body.x, body.y, AMBER, 30, 210);
  audio.surveyDone();
  if (readyToDock()) toast('LEDGER FULL — DOCK AT THE HOME BEACON', 4.5);
}

function chooseUpgrade(i) {
  const up = G.upgradeOffer[i];
  if (!up) return;
  applyUpgrade(G.ship, up);
  logEvent(`Refit fitted: ${up.name}`, 'info');
  toast(`REFIT — ${up.name.toUpperCase()}`, 3);
  audio.upgrade();
  G.mode = 'play';
}

// ---------- simulation ----------
function updatePlay(dt) {
  const ship = G.ship;
  G.solLeft -= dt;
  const input = readThrust();
  stepShip(ship, input, dt, G.sector.wells, SECTOR);
  audio.setThrust(ship.thrusting * 0.8);
  if (ship.thrusting > 0.2 && Math.random() < 0.75) {
    G.particles.push({
      x: ship.x - Math.cos(ship.angle) * 20, y: ship.y - Math.sin(ship.angle) * 20,
      vx: -Math.cos(ship.angle) * 130 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 130 + (Math.random() - 0.5) * 40,
      life: 0.55, maxLife: 0.55, color: CYAN, r: 2.4,
    });
  }

  updateScan(dt);
  updateSurvey(dt);
  updateHazards(dt);
  updateBodies(dt);

  // Home beacon: refuel/repair slowly, or finish when the ledger is full.
  const homeD = dist(ship.x, ship.y, HOME.x, HOME.y);
  if (homeD < 118) {
    if (readyToDock()) return endExpedition(true, 'Ledger delivered. The Hollow Deep has names now.');
    ship.fuel = clamp(ship.fuel + 7 * dt, 0, ship.maxFuel);
    ship.hull = clamp(ship.hull + 3.5 * dt, 0, ship.maxHull);
    if (!G.homeHinted) {
      G.homeHinted = true;
      logEvent('Docked at beacon — refuelling', 'info');
      toast('BEACON DOCK — refuelling and repairs', 2.6);
      audio.beacon();
    }
  } else if (homeD > 260) G.homeHinted = false;

  G.routeT -= dt;
  if (G.routeT <= 0) {
    G.routeT = 0.6;
    const last = G.route[G.route.length - 1];
    if (!last || dist(last.x, last.y, ship.x, ship.y) > 60) G.route.push({ x: ship.x, y: ship.y });
  }

  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 26 && homeD > 140) {
    return endExpedition(false, 'Tanks dry and drifting. The beacon keeps your last transmission.');
  }
  if (ship.hull <= 0) return endExpedition(false, 'Hull failure in the Hollow Deep. The ledger was recovered.');
  if (G.solLeft <= 0) return endExpedition(false, 'The sol ended. Whatever was written down is what remains.');
  if (ship.fuel > 0 && ship.fuel < 16 && G.warnT <= 0) {
    G.warnT = 9;
    toast('LOW FUEL — plot a course home', 2.6);
    audio.alarm();
  }
  G.warnT -= dt;
}

function updateHazards(dt) {
  const ship = G.ship;
  for (const storm of G.sector.storms) {
    if (dist(ship.x, ship.y, storm.x, storm.y) < storm.r) {
      ship.hull = clamp(ship.hull - 3.4 * dt, 0, ship.maxHull);
      G.shake = Math.max(G.shake, 2.6);
      if (G.warnT <= 0) {
        G.warnT = 7;
        toast('ION STORM — hull draining, get clear', 2.6);
        logEvent('Ion storm chewing the hull', 'warn');
        audio.alarm();
      }
      if (Math.random() < 0.3) burst(ship.x, ship.y, ROSE, 2, 120);
    }
  }
  for (const shoal of G.sector.shoals) {
    for (const rock of shoal.rocks) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + 15 && d > 0.01) {
        const nx = (ship.x - rock.x) / d, ny = (ship.y - rock.y) / d;
        ship.x = rock.x + nx * (rock.r + 16);
        ship.y = rock.y + ny * (rock.r + 16);
        const impact = Math.abs(ship.vx * nx + ship.vy * ny);
        ship.vx = nx * Math.max(70, impact * 0.55);
        ship.vy = ny * Math.max(70, impact * 0.55);
        if (impact > 85 && damageShip(ship, 9)) {
          G.shake = Math.max(G.shake, 8);
          floater(ship.x, ship.y - 44, 'ASTEROID IMPACT −9 HULL', ROSE);
          logEvent('Asteroid impact on the shoals', 'warn');
          audio.thud();
          burst(ship.x, ship.y, AMBER, 18, 200);
        }
      }
    }
  }
  for (const body of G.sector.bodies) {
    if (body.kind === 'rift' || body.kind === 'station') continue;
    const d = dist(ship.x, ship.y, body.x, body.y);
    const floor = body.radius + 16;
    if (d < floor && d > 0.01) {
      const nx = (ship.x - body.x) / d, ny = (ship.y - body.y) / d;
      ship.x = body.x + nx * floor;
      ship.y = body.y + ny * floor;
      const impact = Math.abs(ship.vx * nx + ship.vy * ny);
      ship.vx += nx * (60 + impact * 0.4);
      ship.vy += ny * (60 + impact * 0.4);
      if (impact > 150 && damageShip(ship, 7)) {
        floater(ship.x, ship.y - 44, 'HARD ORBIT −7 HULL', ROSE);
        audio.thud();
        G.shake = Math.max(G.shake, 7);
      }
    }
  }
}

function updateBodies(dt) {
  for (const body of G.sector.bodies) {
    body.scanPulse = Math.max(0, body.scanPulse - dt * 0.5);
    if (body.kind === 'comet' && body.state !== 'surveyed') {
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      const well = G.sector.wells.find((w) => w.bodyId === body.id);
      if (well) { well.x = body.x; well.y = body.y; }
      if (!G.cometWarned && (body.x < 700 || body.y > SECTOR.h - 500)) {
        G.cometWarned = true;
        logEvent('The comet is leaving the sector', 'warn');
        toast('THE COMET IS LEAVING — catch it or let it go', 3);
      }
      if (body.x < 120 || body.y > SECTOR.h - 120) { // it returns on a long ellipse
        body.x = SECTOR.w - 260;
        body.y = 320;
        G.cometWarned = false;
        logEvent('A comet signal re-enters the sector', 'info');
      }
    }
  }
}

function endExpedition(won, reason) {
  G.won = won;
  G.endReason = reason;
  const score = G.data + G.samples * 90 + G.catalogued * 60 + (won ? 500 + Math.ceil(G.ship.fuel) * 4 : 0);
  G.grade = score >= 2600 ? 'S' : score >= 2000 ? 'A' : score >= 1450 ? 'B' : score >= 900 ? 'C' : 'D';
  logEvent(won ? 'Expedition complete — ledger delivered' : 'Expedition ended', won ? 'find' : 'warn');
  G.mode = 'end';
  audio.setThrust(0);
  if (won) audio.win(); else audio.lose();
  announce(reason);
}

// ---------- drawing ----------
function toScreen(x, y) {
  return [x - G.cam.x + view.w / 2, y - G.cam.y + view.h / 2];
}

function drawWorld() {
  drawBackdrop(ctx, view, G.cam, G.sector.nebulae, G.starLayers, G.time);
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  for (const storm of G.sector.storms) {
    const [x, y] = toScreen(storm.x, storm.y);
    if (x > -storm.r && y > -storm.r && x < view.w + storm.r && y < view.h + storm.r) {
      drawStorm(ctx, storm, x, y, G.time);
    }
  }
  const [hx, hy] = toScreen(HOME.x, HOME.y);
  drawHomeBeacon(ctx, hx, hy, G.time, readyToDock());
  for (const shoal of G.sector.shoals) drawShoal(ctx, shoal, G.cam, view);

  const sorted = [...G.sector.bodies].sort((a, b) => b.radius - a.radius);
  for (const body of sorted) {
    const [x, y] = toScreen(body.x, body.y);
    const margin = body.radius * 2.4 + 120;
    if (x < -margin || y < -margin || x > view.w + margin || y > view.h + margin) continue;
    drawBody(ctx, body, x, y, G.time, { orbitRing: G.target === body });
    if (body.scanPulse > 0) {
      ctx.strokeStyle = `rgba(94,231,255,${body.scanPulse * 0.7})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, body.radius + 30 + (1 - body.scanPulse) * 130, 0, TAU);
      ctx.stroke();
    }
    const known = body.state !== 'unknown';
    label(ctx, bodyTitle(body), x, y + body.radius + 46, known ? INK : DIM, known ? 15 : 12.5, 'center', 900);
    label(ctx, bodySubtitle(body), x, y + body.radius + 66, known ? CYAN : 'rgba(157,184,214,0.8)', 11.5, 'center', 700);
    if (!known) { // signal blip
      const p = 0.5 + 0.5 * Math.sin(G.time * 3 + body.id * 1.7);
      ctx.strokeStyle = `rgba(255,200,87,${0.35 + p * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, body.radius + 14 + p * 10, 0, TAU); ctx.stroke();
    }
  }

  const [sx, sy] = toScreen(G.ship.x, G.ship.y);
  if (G.scan) {
    const [bx, by] = toScreen(G.scan.body.x, G.scan.body.y);
    drawScanBeam(ctx, G.ship, G.scan.body, sx, sy, bx, by, G.scan.progress, G.time);
  }
  if (G.survey) {
    const [bx, by] = toScreen(G.survey.body.x, G.survey.body.y);
    drawScanBeam(ctx, G.ship, G.survey.body, sx, sy, bx, by, G.survey.progress, G.time);
  }
  drawShip(ctx, G.ship, sx, sy, G.time);

  for (const p of G.particles) {
    const [x, y] = toScreen(p.x, p.y);
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    const [x, y] = toScreen(f.x, f.y);
    ctx.globalAlpha = clamp(f.life, 0, 1);
    label(ctx, f.text, x, y, f.color, 16, 'center', 900);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function draw() {
  drawWorld();
  if (G.mode === 'menu') drawMenu(ctx, view, G, hoverId);
  else if (G.mode === 'briefing') drawBriefing(ctx, view, G);
  else if (G.mode === 'help') drawHelp(ctx, view);
  else if (G.mode === 'play') drawHud(ctx, view, G);
  else if (G.mode === 'chart') drawChart(ctx, view, G, G.time);
  else if (G.mode === 'pause') { drawHud(ctx, view, G); drawPause(ctx, view, G); }
  else if (G.mode === 'upgrade') { drawHud(ctx, view, G); drawUpgradeChoice(ctx, view, G, hoverCard); }
  else if (G.mode === 'end') drawEnd(ctx, view, G, G.time);
}

// ---------- main loop ----------
let last = performance.now();
let shotFrames = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  G.time += dt;
  G.msgT = Math.max(0, G.msgT - dt);
  G.shake = Math.max(0, G.shake - dt * 22);

  if (G.mode === 'play' && !params.has('shot')) {
    updatePlay(dt);
    const lookX = G.ship.x + G.ship.vx * 0.45;
    const lookY = G.ship.y + G.ship.vy * 0.45;
    G.cam.x += (lookX - G.cam.x) * Math.min(1, dt * 3.2);
    G.cam.y += (lookY - G.cam.y) * Math.min(1, dt * 3.2);
  } else if (G.mode === 'menu' || G.mode === 'briefing' || G.mode === 'help') {
    // Slow drift past the home worlds behind the title.
    G.cam.x = HOME.x + 900 + Math.sin(G.time * 0.045) * 700;
    G.cam.y = HOME.y - 800 + Math.cos(G.time * 0.037) * 420;
    G.ship.angle = -0.7 + Math.sin(G.time * 0.3) * 0.12;
    G.ship.thrusting = 0.55;
    audio.setThrust(0);
  } else {
    audio.setThrust(0);
  }

  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.985; p.vy *= 0.985;
    p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) { f.y -= 34 * dt; f.life -= dt; }
  G.floaters = G.floaters.filter((f) => f.life > 0);

  draw();
  if (params.has('shot') && ++shotFrames === 36) {
    window.__shotMode = G.mode;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (real states of the real game) ----------
function stageShot(kind) {
  newExpedition(G.seed);
  const bodies = G.sector.bodies;
  const byKind = (k) => bodies.find((b) => b.kind === k);
  const markFound = (list, surveyedCount) => {
    list.forEach((b, i) => {
      b.state = i < surveyedCount ? 'surveyed' : 'scanned';
      G.catalogued += 1;
      G.data += b.dataValue;
      if (b.state === 'surveyed') { G.surveyed += 1; G.samples += 1; }
    });
  };
  if (kind === 'cover') {
    const hero = byKind('ringed') || bodies[7];
    const others = bodies.filter((b) => b !== hero).slice(0, 4);
    markFound(others, 2);
    G.data += 180; G.samples += 3;
    G.ship.x = hero.x - 345;
    G.ship.y = hero.y + 92;
    G.ship.angle = -0.26;
    G.ship.vx = 120; G.ship.vy = -54;
    G.ship.thrusting = 1.25;
    G.ship.fuel = 67; G.ship.hull = 86;
    G.solLeft = 252;
    G.target = hero;
    G.scan = { body: hero, progress: 0.62, ping: 9 };
    G.cam = { x: hero.x - 165, y: hero.y - 6 };
    G.route = [
      { x: HOME.x, y: HOME.y },
      ...others.map((b) => ({ x: b.x, y: b.y })),
      { x: G.ship.x, y: G.ship.y },
    ];
    G.log = [
      { text: `Catalogued ${others[0].name} — ${WORLD_KINDS[others[0].kind].label}`, kind: 'find' },
      { text: `Surveyed ${others[0].name} — 1× ${others[0].sample}`, kind: 'find' },
      { text: `Catalogued ${others[2].name} — ${WORLD_KINDS[others[2].kind].label}`, kind: 'find' },
      { text: `Surveyed ${others[1].name} — 1× ${others[1].sample}`, kind: 'find' },
      { text: 'Ion storm chewing the hull', kind: 'warn' },
      { text: 'Uncharted signal resolving…', kind: 'info' },
    ];
    toast('UNCHARTED SIGNAL RESOLVING — HOLD E', 30);
    burst(G.ship.x, G.ship.y, CYAN, 16, 130);
    G.mode = 'play';
  } else if (kind === 'discovery') {
    const hero = byKind('crystal') || bodies[6];
    const others = bodies.filter((b) => b !== hero).slice(0, 5);
    markFound(others, 3);
    hero.state = 'scanned';
    G.catalogued += 1;
    G.data += hero.dataValue + 240;
    G.samples += 2;
    G.ship.x = hero.x - 320;
    G.ship.y = hero.y + 104;
    G.ship.angle = -0.32;
    G.ship.thrusting = 0.9;
    G.ship.fuel = 54; G.ship.hull = 78;
    G.solLeft = 198;
    G.target = hero;
    G.survey = { body: hero, progress: 0.78, tick: 9 };
    G.cam = { x: hero.x - 155, y: hero.y - 2 };
    G.route = [{ x: HOME.x, y: HOME.y }, ...others.map((b) => ({ x: b.x, y: b.y })), { x: G.ship.x, y: G.ship.y }];
    G.log = [
      { text: `Catalogued ${hero.name} — ${WORLD_KINDS[hero.kind].label}`, kind: 'find' },
      { text: `+${hero.dataValue} data · ${hero.trait}`, kind: 'info' },
      { text: `Surveyed ${others[0].name} — 1× ${others[0].sample}`, kind: 'find' },
      { text: `Catalogued ${others[3].name} — ${WORLD_KINDS[others[3].kind].label}`, kind: 'find' },
      { text: `Surveying ${hero.name} surface…`, kind: 'info' },
    ];
    toast(`DISCOVERY — ${hero.name.toUpperCase()}  +${hero.dataValue} DATA`, 30);
    burst(hero.x, hero.y, AMBER, 30, 220);
    G.mode = 'play';
  } else if (kind === 'chart') {
    const found = bodies.slice(0, 8);
    markFound(found, 4);
    G.data += 320; G.samples += 3;
    const at = found[found.length - 1];
    G.ship.x = at.x + 260; G.ship.y = at.y + 140;
    G.ship.fuel = 58; G.ship.hull = 82;
    G.solLeft = 176;
    G.route = [{ x: HOME.x, y: HOME.y }, ...found.map((b) => ({ x: b.x, y: b.y })), { x: G.ship.x, y: G.ship.y }];
    G.target = nearestUnknown();
    G.cam = { x: G.ship.x, y: G.ship.y };
    G.mode = 'chart';
  } else if (kind === 'end') {
    const found = bodies.slice(0, 9);
    markFound(found, 5);
    G.data += 640; G.samples += 4;
    applyUpgrade(G.ship, UPGRADES[0]);
    applyUpgrade(G.ship, UPGRADES[1]);
    G.ship.x = HOME.x + 90; G.ship.y = HOME.y - 40;
    G.ship.fuel = 41; G.ship.hull = 73;
    G.solLeft = 96;
    G.cam = { x: 4550, y: 2620 }; // quiet dark behind the report
    G.route = [{ x: HOME.x, y: HOME.y }, ...found.map((b) => ({ x: b.x, y: b.y })), { x: HOME.x, y: HOME.y }];
    endExpedition(true, 'Ledger delivered. The Hollow Deep has names now.');
  } else if (kind === 'menu') {
    G.mode = 'menu';
  }
}

newExpedition(G.seed);
G.mode = 'menu';
if (params.has('shot')) stageShot(params.get('shot'));
announce('STARLEDGER. Press Enter to launch the expedition.');
requestAnimationFrame(frame);
