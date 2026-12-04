// Interface that fits the fiction: a survey ledger HUD — resource gauges,
// objective tracker, discovery log, minimap, target card, sector chart with
// codex, upgrade refit cards, briefing and expedition report screens.

import { clamp } from './rng.js';
import { SECTOR, HOME, WORLD_KINDS } from './world.js';
import { INK, DIM, CYAN, TEAL, AMBER, ROSE, label, drawBody } from './render.js';

export const GOAL = { catalog: 8, survey: 4, solSeconds: 420 };

const REFIT_NAMES = {
  tanks: 'Long Tanks', scanner: 'Deep Scanner', plating: 'Ablative Plating',
  drive: 'Ion Drive', scoop: 'Sample Scoop', lens: 'Ledger Lens',
};

export function panel(ctx, x, y, w, h, title = null) {
  ctx.fillStyle = 'rgba(6,14,30,0.78)';
  ctx.strokeStyle = 'rgba(94,231,255,0.45)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(94,231,255,0.10)';
  roundRect(ctx, x, y, w, 26, 12);
  ctx.fill();
  if (title) label(ctx, title, x + 14, y + 14, CYAN, 12.5, 'left', 800);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function gauge(ctx, x, y, w, name, value, max, color) {
  label(ctx, name, x, y, DIM, 11, 'left', 800);
  label(ctx, `${Math.ceil(value)} / ${max}`, x + w, y, INK, 12.5, 'right', 800);
  ctx.fillStyle = 'rgba(120,160,210,0.22)';
  roundRect(ctx, x, y + 9, w, 10, 5); ctx.fill();
  const frac = clamp(value / max, 0, 1);
  ctx.fillStyle = frac < 0.22 ? ROSE : color;
  if (frac > 0) { roundRect(ctx, x, y + 9, Math.max(10, w * frac), 10, 5); ctx.fill(); }
  ctx.strokeStyle = 'rgba(200,230,255,0.35)';
  roundRect(ctx, x, y + 9, w, 10, 5); ctx.stroke();
}

export function formatSol(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHud(ctx, view, G) {
  const ship = G.ship;
  // Resource ledger, top-left
  panel(ctx, 16, 14, 268, 168, 'SURVEY LEDGER');
  gauge(ctx, 32, 56, 236, 'FUEL', ship.fuel, ship.maxFuel, AMBER);
  gauge(ctx, 32, 92, 236, 'HULL', ship.hull, ship.maxHull, TEAL);
  label(ctx, 'DATA', 32, 140, DIM, 11, 'left', 800);
  label(ctx, `${G.data}`, 108, 140, CYAN, 21, 'left', 900);
  label(ctx, 'SAMPLES', 168, 140, DIM, 11, 'left', 800);
  label(ctx, `${G.samples}`, 252, 140, AMBER, 21, 'left', 900);
  label(ctx, 'SOL LEFT', 32, 166, DIM, 11, 'left', 800);
  label(ctx, formatSol(G.solLeft), 108, 166, G.solLeft < 60 ? ROSE : INK, 17, 'left', 900);
  label(ctx, `SEED ${G.seed}`, 252, 166, DIM, 10.5, 'right', 700);

  // Objective tracker, top-centre
  const ready = G.catalogued >= GOAL.catalog && G.surveyed >= GOAL.survey;
  const objW = 470, objX = (view.w - objW) / 2;
  panel(ctx, objX, 14, objW, 58, null);
  label(ctx, ready ? 'OBJECTIVE COMPLETE — DOCK AT THE HOME BEACON' : 'OBJECTIVE', objX + objW / 2, 32, ready ? TEAL : AMBER, 13, 'center', 900);
  label(ctx,
    `Catalog worlds  ${G.catalogued}/${GOAL.catalog}      Survey surfaces  ${G.surveyed}/${GOAL.survey}      Samples  ${G.samples}`,
    objX + objW / 2, 56, INK, 14.5, 'center', 800);

  drawDiscoveryLog(ctx, view, G);
  drawMinimap(ctx, view, G);
  if (G.target) drawTargetCard(ctx, view, G);
  drawCompass(ctx, view, G);

  label(ctx, 'WASD thrust · SHIFT boost · SPACE brake · E scan · F survey · M chart · P pause · H help',
    view.w / 2, view.h - 16, 'rgba(180,210,240,0.75)', 12, 'center', 700);

  if (G.message && G.msgT > 0) {
    const a = clamp(G.msgT, 0, 1);
    ctx.globalAlpha = a;
    const w = Math.max(360, G.message.length * 9.4);
    panel(ctx, (view.w - w) / 2, 88, w, 44, null);
    label(ctx, G.message, view.w / 2, 110, AMBER, 16, 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (G.scan) {
    label(ctx, `SCANNING ${G.scan.body.state === 'unknown' ? 'UNCHARTED SIGNAL' : G.scan.body.name.toUpperCase()} — ${Math.round(G.scan.progress * 100)}%`,
      view.w / 2, view.h - 118, CYAN, 16, 'center', 900);
  }
  if (G.survey) {
    label(ctx, `SURVEYING SURFACE — ${Math.round(G.survey.progress * 100)}%  (hold position)`,
      view.w / 2, view.h - 118, TEAL, 16, 'center', 900);
  }
}

function drawDiscoveryLog(ctx, view, G) {
  const w = 322, x = view.w - w - 16, y = 14, h = 196;
  panel(ctx, x, y, w, h, 'DISCOVERY LOG');
  label(ctx, `${G.catalogued} catalogued`, x + w - 14, y + 14, DIM, 11, 'right', 700);
  const entries = G.log.slice(-6);
  entries.forEach((entry, i) => {
    const ey = y + 48 + i * 24;
    ctx.fillStyle = entry.kind === 'find' ? TEAL : entry.kind === 'warn' ? ROSE : AMBER;
    ctx.beginPath(); ctx.arc(x + 18, ey, 4, 0, Math.PI * 2); ctx.fill();
    label(ctx, fitText(ctx, entry.text, w - 48, 12.5), x + 32, ey, INK, 12.5, 'left', 700);
  });
  if (!entries.length) label(ctx, 'Nothing logged yet. The dark is waiting.', x + 18, y + 52, DIM, 12.5);
}

function drawMinimap(ctx, view, G) {
  const w = 238, h = 168, x = view.w - w - 16, y = view.h - h - 40;
  panel(ctx, x, y, w, h, 'SECTOR MAP');
  const mx = x + 12, my = y + 34, mw = w - 24, mh = h - 46;
  ctx.fillStyle = 'rgba(10,20,44,0.9)';
  roundRect(ctx, mx, my, mw, mh, 8); ctx.fill();
  const px = (wx) => mx + (wx / SECTOR.w) * mw;
  const py = (wy) => my + (wy / SECTOR.h) * mh;
  for (const storm of G.sector.storms) {
    ctx.fillStyle = 'rgba(255,122,144,0.20)';
    ctx.beginPath(); ctx.arc(px(storm.x), py(storm.y), (storm.r / SECTOR.w) * mw, 0, Math.PI * 2); ctx.fill();
  }
  // Route sailed so far
  if (G.route.length > 1) {
    ctx.strokeStyle = 'rgba(94,231,255,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    G.route.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p.x), py(p.y)); else ctx.lineTo(px(p.x), py(p.y)); });
    ctx.stroke();
  }
  for (const b of G.sector.bodies) {
    const known = b.state !== 'unknown';
    ctx.fillStyle = known ? `hsl(${b.hue},85%,68%)` : 'rgba(160,190,225,0.75)';
    ctx.beginPath(); ctx.arc(px(b.x), py(b.y), known ? 4.4 : 3, 0, Math.PI * 2); ctx.fill();
    if (b.state === 'surveyed') {
      ctx.strokeStyle = TEAL; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px(b.x), py(b.y), 7, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(px(HOME.x), py(HOME.y), 5.5, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'HOME', px(HOME.x) + 9, py(HOME.y), AMBER, 9.5, 'left', 800);
  // Ship arrow
  ctx.save();
  ctx.translate(px(G.ship.x), py(G.ship.y));
  ctx.rotate(G.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTargetCard(ctx, view, G) {
  const b = G.target;
  const spec = WORLD_KINDS[b.kind];
  const x = 16, y = view.h - 196, w = 330, h = 156;
  panel(ctx, x, y, w, h, b.state === 'unknown' ? 'UNCHARTED SIGNAL' : b.name.toUpperCase());
  const d = Math.max(0, Math.round(Math.hypot(b.x - G.ship.x, b.y - G.ship.y) - b.radius));
  const lines = b.state === 'unknown'
    ? [[`Signal strength`, `${clamp(100 - d / 14, 4, 99) | 0}%`], ['Class', 'unknown — scan to resolve'], ['Range', `${d} m`]]
    : [[spec.label, b.state === 'surveyed' ? 'catalogued ✓' : 'scanned'],
       ['Data value', `${b.dataValue}`],
       ['Sample', b.sample],
       ['Range', `${d} m`]];
  lines.forEach(([k, v], i) => {
    label(ctx, k, x + 16, y + 48 + i * 22, DIM, 12, 'left', 700);
    label(ctx, v, x + w - 16, y + 48 + i * 22, INK, 12.5, 'right', 800);
  });
  const prompt = b.state === 'unknown' ? 'Hold E to scan this world'
    : b.state === 'scanned' ? 'Press F to survey the surface'
    : 'Fully catalogued — choose the next world';
  label(ctx, prompt, x + 16, y + h - 18, b.state === 'surveyed' ? TEAL : AMBER, 13, 'left', 900);
}

function drawCompass(ctx, view, G) {
  // Edge arrow toward the selected target, or home when the ledger is full.
  const ready = G.catalogued >= GOAL.catalog && G.surveyed >= GOAL.survey;
  const goal = ready ? HOME : (G.target || HOME);
  const dx = goal.x - G.ship.x, dy = goal.y - G.ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 420) return;
  const a = Math.atan2(dy, dx);
  const cx = view.w / 2, cy = view.h / 2;
  const rx = view.w / 2 - 70, ry = view.h / 2 - 70;
  const t = Math.min(rx / Math.max(0.001, Math.abs(Math.cos(a))), ry / Math.max(0.001, Math.abs(Math.sin(a))));
  const x = cx + Math.cos(a) * t, y = cy + Math.sin(a) * t;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = ready ? TEAL : AMBER;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -10); ctx.lineTo(-4, 0); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, `${ready ? 'HOME' : 'TARGET'} ${Math.round(d)}m`, x, y + 26, ready ? TEAL : AMBER, 11.5, 'center', 900);
}

export function menuButtons(view) {
  const cx = view.w / 2;
  return [
    { id: 'launch', text: '▶  LAUNCH EXPEDITION', x: cx - 190, y: view.h * 0.62, w: 380, h: 56 },
    { id: 'briefing', text: 'MISSION BRIEFING', x: cx - 190, y: view.h * 0.62 + 70, w: 380, h: 48 },
    { id: 'help', text: 'HOW TO FLY', x: cx - 190, y: view.h * 0.62 + 130, w: 380, h: 48 },
  ];
}

export function drawMenu(ctx, view, G, hoverId) {
  ctx.fillStyle = 'rgba(3,6,18,0.42)';
  ctx.fillRect(0, 0, view.w, view.h);
  label(ctx, 'S T A R L E D G E R', view.w / 2, view.h * 0.24, INK, 74, 'center', 900);
  label(ctx, 'CHART THE HOLLOW DEEP', view.w / 2, view.h * 0.24 + 58, CYAN, 24, 'center', 800);
  label(ctx, 'One survey ship. Fifteen uncharted worlds. One sol of light to write them all down.',
    view.w / 2, view.h * 0.24 + 98, DIM, 16.5, 'center', 600);
  for (const btn of menuButtons(view)) {
    const hot = hoverId === btn.id;
    ctx.fillStyle = hot ? 'rgba(46,230,168,0.30)' : 'rgba(8,20,42,0.85)';
    ctx.strokeStyle = hot ? TEAL : 'rgba(94,231,255,0.6)';
    ctx.lineWidth = 2;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill(); ctx.stroke();
    label(ctx, btn.text, btn.x + btn.w / 2, btn.y + btn.h / 2, hot ? '#eafff6' : INK, 19, 'center', 900);
  }
  label(ctx, `Sector seed ${G.seed} · catalog ${GOAL.catalog} worlds · survey ${GOAL.survey} surfaces · dock home before the sol ends`,
    view.w / 2, view.h - 34, DIM, 13.5, 'center', 700);
}

export function drawBriefing(ctx, view, G) {
  shade(ctx, view);
  const w = 760, h = 540, x = (view.w - w) / 2, y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 'MISSION BRIEFING — EXPEDITION LEDGER');
  const rows = [
    ['THE JOB', `Catalog ${GOAL.catalog} worlds and survey ${GOAL.survey} surfaces in the Hollow Deep, then dock at the home beacon.`],
    ['THE CLOCK', `You have one sol (${formatSol(GOAL.solSeconds)}). Fuel is finite: thrust is cheap, stopping is not. Drift is free.`],
    ['SCAN', 'Fly close to an uncharted signal and hold E. The scan resolves its name, class and data value.'],
    ['SURVEY', 'After scanning, press F in low orbit to survey the surface for samples. Hazards may bite.'],
    ['DANGER', 'Ion storms drain hull, asteroid shoals crack it, gravity wells slingshot you for free.'],
    ['REFITS', 'Every 3 catalogued worlds, the beacon drone offers a refit. Choose the route you mean to fly.'],
    ['DEPTH PAYS', 'Far worlds hold richer data. The comet will not wait. The rift pays best and pulls hardest.'],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, x + 30, y + 76 + i * 56, AMBER, 14, 'left', 900);
    wrapText(ctx, v, x + 150, y + 76 + i * 56, w - 185, 15.5, INK);
  });
  label(ctx, 'ENTER / CLICK — launch expedition        ESC — back', view.w / 2, y + h - 30, TEAL, 15, 'center', 900);
}

export function drawHelp(ctx, view) {
  shade(ctx, view);
  const w = 680, h = 500, x = (view.w - w) / 2, y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 'HOW TO FLY THE LEDGERWING');
  const rows = [
    ['W A S D / ←↑↓→', 'Thrust (the ship keeps drifting)'],
    ['Mouse hold', 'Thrust toward the pointer'],
    ['SHIFT', 'Boost — fast, thirsty'],
    ['SPACE', 'Brake thrusters'],
    ['E (hold)', 'Scan a nearby world'],
    ['F', 'Survey a scanned surface'],
    ['Click a world', 'Set it as navigation target'],
    ['M / TAB', 'Sector chart + discovery codex'],
    ['P / ESC', 'Pause'], ['H', 'This help'], ['N', 'Mute sound'],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, x + 36, y + 70 + i * 36, CYAN, 15, 'left', 900);
    label(ctx, v, x + 280, y + 70 + i * 36, INK, 15, 'left', 600);
  });
  label(ctx, 'ESC / H — back to the dark', view.w / 2, y + h - 28, TEAL, 15, 'center', 900);
}

export function drawPause(ctx, view, G) {
  shade(ctx, view);
  label(ctx, 'PAUSED', view.w / 2, view.h * 0.36, INK, 52, 'center', 900);
  label(ctx, `Data ${G.data} · Samples ${G.samples} · Catalogued ${G.catalogued}/${GOAL.catalog} · Surveyed ${G.surveyed}/${GOAL.survey}`,
    view.w / 2, view.h * 0.36 + 52, DIM, 16, 'center', 700);
  label(ctx, 'P / ESC — resume      R — restart expedition      M — chart', view.w / 2, view.h * 0.36 + 96, TEAL, 16, 'center', 900);
}

export function upgradeCards(view) {
  const w = 300, h = 250, gap = 28;
  const total = w * 3 + gap * 2;
  const x0 = (view.w - total) / 2, y = view.h * 0.34;
  return [0, 1, 2].map((i) => ({ x: x0 + i * (w + gap), y, w, h }));
}

export function drawUpgradeChoice(ctx, view, G, hoverIdx) {
  shade(ctx, view);
  label(ctx, 'BEACON DRONE REFIT', view.w / 2, view.h * 0.2, AMBER, 38, 'center', 900);
  label(ctx, 'Three catalogued worlds earn one refit. Pick the route you mean to fly next.',
    view.w / 2, view.h * 0.2 + 42, DIM, 16, 'center', 700);
  const cards = upgradeCards(view);
  G.upgradeOffer.forEach((up, i) => {
    const c = cards[i];
    const hot = hoverIdx === i;
    ctx.fillStyle = hot ? 'rgba(46,230,168,0.20)' : 'rgba(8,20,42,0.92)';
    ctx.strokeStyle = hot ? TEAL : 'rgba(94,231,255,0.55)';
    ctx.lineWidth = hot ? 3 : 1.6;
    roundRect(ctx, c.x, c.y, c.w, c.h, 16);
    ctx.fill(); ctx.stroke();
    label(ctx, up.icon, c.x + c.w / 2, c.y + 52, CYAN, 30, 'center', 900);
    label(ctx, up.name, c.x + c.w / 2, c.y + 96, INK, 21, 'center', 900);
    wrapText(ctx, up.text, c.x + 26, c.y + 132, c.w - 52, 15, DIM, 'center');
    label(ctx, `Press ${i + 1} or click`, c.x + c.w / 2, c.y + c.h - 26, AMBER, 13.5, 'center', 800);
  });
}

export function drawChart(ctx, view, G, time) {
  ctx.fillStyle = 'rgba(3,6,18,0.88)';
  ctx.fillRect(0, 0, view.w, view.h);
  label(ctx, 'SECTOR CHART — THE HOLLOW DEEP', 40, 42, INK, 26, 'left', 900);
  label(ctx, `Data ${G.data} · Samples ${G.samples} · Fuel ${Math.ceil(G.ship.fuel)} · Sol ${formatSol(G.solLeft)}`,
    view.w - 40, 42, CYAN, 16, 'right', 800);
  const mx = 40, my = 76, mw = view.w * 0.62, mh = view.h - 150;
  panel(ctx, mx - 10, my - 10, mw + 20, mh + 20, null);
  const px = (wx) => mx + (wx / SECTOR.w) * mw;
  const py = (wy) => my + (wy / SECTOR.h) * mh;
  ctx.strokeStyle = 'rgba(94,231,255,0.12)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath(); ctx.moveTo(mx + (mw / 8) * i, my); ctx.lineTo(mx + (mw / 8) * i, my + mh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my + (mh / 6) * i); ctx.lineTo(mx + mw, my + (mh / 6) * i); ctx.stroke();
  }
  for (const storm of G.sector.storms) {
    ctx.fillStyle = 'rgba(255,122,144,0.16)';
    ctx.beginPath(); ctx.arc(px(storm.x), py(storm.y), (storm.r / SECTOR.w) * mw, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'ION STORM', px(storm.x), py(storm.y), ROSE, 10.5, 'center', 800);
  }
  for (const shoal of G.sector.shoals) {
    ctx.fillStyle = 'rgba(170,180,205,0.5)';
    for (const rock of shoal.rocks.slice(0, 12)) {
      ctx.beginPath(); ctx.arc(px(rock.x), py(rock.y), 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Fuel-range ring: how far the tanks can still take you
  ctx.strokeStyle = 'rgba(255,200,87,0.55)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(px(G.ship.x), py(G.ship.y), (G.ship.fuel * 26 / SECTOR.w) * mw, (G.ship.fuel * 26 / SECTOR.h) * mh, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'FUEL RANGE', px(G.ship.x),
    Math.max(my + 14, py(G.ship.y) - (G.ship.fuel * 26 / SECTOR.h) * mh - 8), AMBER, 10.5, 'center', 800);
  if (G.route.length > 1) {
    ctx.strokeStyle = 'rgba(94,231,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    G.route.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p.x), py(p.y)); else ctx.lineTo(px(p.x), py(p.y)); });
    ctx.stroke();
  }
  for (const b of G.sector.bodies) {
    const x = px(b.x), y = py(b.y);
    if (b.state === 'unknown') {
      ctx.strokeStyle = 'rgba(170,205,240,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, 9 + Math.sin(time * 2.4 + b.id) * 1.6, 0, Math.PI * 2); ctx.stroke();
      label(ctx, '?', x, y, DIM, 13, 'center', 900);
    } else {
      ctx.fillStyle = `hsl(${b.hue},85%,66%)`;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
      if (b.state === 'surveyed') {
        ctx.strokeStyle = TEAL; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 12.5, 0, Math.PI * 2); ctx.stroke();
      }
      label(ctx, b.name, x, y - 20, INK, 11.5, 'center', 800);
      label(ctx, `${b.dataValue} data`, x, y + 22, DIM, 10, 'center', 700);
    }
  }
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(px(HOME.x), py(HOME.y), 8, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'HOME BEACON', px(HOME.x), py(HOME.y) + 24, AMBER, 11, 'center', 900);
  ctx.save();
  ctx.translate(px(G.ship.x), py(G.ship.y));
  ctx.rotate(G.ship.angle);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-9, -8); ctx.lineTo(-4, 0); ctx.lineTo(-9, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, 'LEDGERWING', px(G.ship.x), py(G.ship.y) - 20, INK, 11, 'center', 900);

  // Codex of discoveries
  const cx = mx + mw + 36, cw = view.w - cx - 30;
  panel(ctx, cx, my - 10, cw, mh + 20, 'DISCOVERY CODEX');
  const found = G.sector.bodies.filter((b) => b.state !== 'unknown');
  if (!found.length) label(ctx, 'No worlds catalogued yet.', cx + 18, my + 44, DIM, 13.5);
  found.slice(0, 9).forEach((b, i) => {
    const ey = my + 42 + i * 58;
    ctx.fillStyle = `hsl(${b.hue},85%,66%)`;
    ctx.beginPath(); ctx.arc(cx + 24, ey, 10, 0, Math.PI * 2); ctx.fill();
    label(ctx, `${b.name} — ${WORLD_KINDS[b.kind].label}`, cx + 46, ey - 8, INK, 13.5, 'left', 900);
    label(ctx, b.state === 'surveyed' ? `surveyed ✓ · sample: ${b.sample}` : `scanned · ${b.dataValue} data`,
      cx + 46, ey + 12, b.state === 'surveyed' ? TEAL : DIM, 11.5, 'left', 700);
  });
  label(ctx, 'M / ESC — return to flight', view.w / 2, view.h - 26, TEAL, 15, 'center', 900);
}

export function drawEnd(ctx, view, G, time) {
  ctx.fillStyle = 'rgba(3,6,18,0.84)';
  ctx.fillRect(0, 0, view.w, view.h);
  const won = G.won;
  label(ctx, won ? 'EXPEDITION COMPLETE' : 'THE LEDGER CLOSES', view.w / 2, view.h * 0.15,
    won ? TEAL : ROSE, 46, 'center', 900);
  label(ctx, G.endReason, view.w / 2, view.h * 0.15 + 44, DIM, 16.5, 'center', 700);
  const w = 640, h = 330, x = (view.w - w) / 2, y = view.h * 0.15 + 78;
  panel(ctx, x, y, w, h, 'EXPEDITION REPORT');
  const rows = [
    ['Worlds catalogued', `${G.catalogued} / ${G.sector.bodies.length}`],
    ['Surfaces surveyed', `${G.surveyed}`],
    ['Data recovered', `${G.data}`],
    ['Samples in hold', `${G.samples}`],
    ['Fuel remaining', `${Math.ceil(G.ship.fuel)}`],
    ['Hull remaining', `${Math.ceil(G.ship.hull)}`],
    ['Refits fitted', G.ship.upgrades.length
      ? G.ship.upgrades.map((id) => REFIT_NAMES[id] || id).join(', ') : 'none'],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, x + 36, y + 58 + i * 34, DIM, 15, 'left', 700);
    label(ctx, v, x + w - 36, y + 58 + i * 34, INK, 16, 'right', 900);
  });
  label(ctx, 'CARTOGRAPHER GRADE', x + 36, y + h - 34, AMBER, 14, 'left', 900);
  label(ctx, G.grade, x + w - 36, y + h - 36, AMBER, 34, 'right', 900);
  label(ctx, 'ENTER — new expedition (new sector)      R — retry this sector',
    view.w / 2, y + h + 42, TEAL, 16, 'center', 900);
  // A few catalogued worlds as trophies along the bottom
  const found = G.sector.bodies.filter((b) => b.state !== 'unknown').slice(0, 7);
  found.forEach((b, i) => {
    const bx = view.w / 2 + (i - (found.length - 1) / 2) * 128;
    const mini = { ...b, radius: 34 };
    drawBody(ctx, mini, bx, view.h - 78, time);
    label(ctx, b.name, bx, view.h - 30, DIM, 11, 'center', 800);
  });
}

export function fitText(ctx, text, maxW, size) {
  ctx.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`;
  if (ctx.measureText(text).width <= maxW) return text;
  let cut = text;
  while (cut.length > 4 && ctx.measureText(cut + '…').width > maxW) cut = cut.slice(0, -1);
  return cut.trimEnd() + '…';
}

function shade(ctx, view) {
  ctx.fillStyle = 'rgba(3,6,18,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
}

export function wrapText(ctx, text, x, y, maxW, size, color, align = 'left') {
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => label(ctx, l, align === 'center' ? x + maxW / 2 : x, y + i * (size + 5), color, size, align, 600));
  return lines.length;
}
