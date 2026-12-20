// Scene renderer: dawn sky, layered hills, perspective valley floor with
// fields, river and road, mesas, trees, houses, courier rings, the lit
// runway and the chase-view aircraft. Pure canvas 2D, no assets.

import { VIEW, PALETTE, clamp, lerp } from './config.js';
import { project, groundHeightAt } from './world.js';

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

export function drawSky(ctx, plane, mission, time) {
  const horizon = VIEW.horizon + plane.pitch * 300;
  const dusk = mission.dusk;
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  g.addColorStop(0, mix(PALETTE.skyTop, '#1d2347', dusk));
  g.addColorStop(0.55, mix(PALETTE.skyMid, '#6b4a7d', dusk));
  g.addColorStop(1, mix(PALETTE.skyLow, '#e2703a', dusk));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, horizon + 2);
  // Sun low over the valley, drifting against heading.
  const sunX = VIEW.w / 2 - Math.sin(plane.heading) * 520 + 240;
  const sunY = horizon - 118 + dusk * 46;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  glow.addColorStop(0, 'rgba(255,217,138,.95)');
  glow.addColorStop(0.25, 'rgba(255,178,102,.45)');
  glow.addColorStop(1, 'rgba(255,178,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // Early stars at dusk.
  if (dusk > 0.3) {
    ctx.fillStyle = `rgba(255,243,214,${(dusk - 0.3) * 1.1})`;
    for (let i = 0; i < 70; i++) {
      const sx = (i * 173 + 41) % VIEW.w, sy = (i * 97 + 13) % 220;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  drawHillLayer(ctx, plane, horizon, 26, mix(PALETTE.farHill, '#3c3560', dusk), 0.9);
  drawHillLayer(ctx, plane, horizon, 52, mix(PALETTE.nearHill, '#2c4038', dusk), 1.7);
}

function drawHillLayer(ctx, plane, horizon, amp, color, phase) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= VIEW.w; x += 32) {
    const a = (x / VIEW.w - 0.5) * 1.9 + plane.heading + phase;
    const y = horizon - Math.abs(Math.sin(a * 2.3)) * amp - Math.sin(a * 5.1) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.w, horizon + 2);
  ctx.closePath(); ctx.fill();
}

export function drawGround(ctx, plane, mission) {
  const horizon = VIEW.horizon + plane.pitch * 300;
  const g = ctx.createLinearGradient(0, horizon, 0, VIEW.h);
  g.addColorStop(0, mix('#8aa860', '#5d6b46', mission.dusk));
  g.addColorStop(1, mix('#5d7d3c', '#3c4c2e', mission.dusk));
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, VIEW.w, VIEW.h - horizon);

  // Perspective field strips marching toward the horizon.
  const rows = 26;
  for (let i = rows - 1; i >= 0; i--) {
    const zNear = 60 + i * i * 14, zFar = 60 + (i + 1) * (i + 1) * 14;
    const worldZ = Math.floor((plane.z + zNear) / 420);
    const yNear = horizon + (VIEW.focal * plane.y) / zNear * 0.62;
    const yFar = horizon + (VIEW.focal * plane.y) / zFar * 0.62;
    if (yFar > VIEW.h) continue;
    const cols = 9;
    for (let c = 0; c < cols; c++) {
      const x0 = (c / cols - 0.5) * 2, x1 = ((c + 1) / cols - 0.5) * 2;
      const shift = -Math.sin(plane.heading) * 0.35;
      const pick = Math.abs(worldZ * 7 + c * 3 + Math.floor(plane.x / 900)) % 3;
      ctx.fillStyle = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC][pick];
      ctx.globalAlpha = clamp(1 - i / rows, 0.12, 0.85);
      ctx.beginPath();
      ctx.moveTo(VIEW.w / 2 + (x0 + shift) * VIEW.w * (140 / zNear), Math.min(yNear, VIEW.h));
      ctx.lineTo(VIEW.w / 2 + (x1 + shift) * VIEW.w * (140 / zNear), Math.min(yNear, VIEW.h));
      ctx.lineTo(VIEW.w / 2 + (x1 + shift) * VIEW.w * (140 / zFar), yFar);
      ctx.lineTo(VIEW.w / 2 + (x0 + shift) * VIEW.w * (140 / zFar), yFar);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // River ribbon winding down the valley.
  ctx.strokeStyle = PALETTE.river;
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const z1 = 120 + i * i * 26, z2 = 120 + (i + 1) * (i + 1) * 26;
    const rx = (z) => VIEW.w / 2 + (Math.sin((plane.z + z) * 0.0006) * 900 - plane.x * 0.4) * (VIEW.focal / z) * 0.5;
    const ry = (z) => horizon + (VIEW.focal * plane.y) / z * 0.62;
    ctx.lineWidth = clamp(9000 / z1, 1.5, 26);
    ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.moveTo(rx(z1), ry(z1)); ctx.lineTo(rx(z2), ry(z2)); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawBillboards(ctx, plane, world, mission) {
  const items = [];
  for (const t of world.trees) {
    const p = project(plane, { x: t.x, y: groundHeightAt(t.x, t.z), z: t.z });
    if (p && p.fwd < 5200) items.push({ p, kind: 'tree', o: t });
  }
  for (const h of world.houses) {
    const p = project(plane, { x: h.x, y: groundHeightAt(h.x, h.z), z: h.z });
    if (p && p.fwd < 6200) items.push({ p, kind: 'house', o: h });
  }
  for (const m of world.mesas) {
    const p = project(plane, { x: m.x, y: 0, z: m.z });
    if (p && p.fwd < 9000) items.push({ p, kind: 'mesa', o: m });
  }
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { p, kind, o } of items) {
    if (p.x < -260 || p.x > VIEW.w + 260) continue;
    if (kind === 'mesa') {
      const w = o.w * p.scale, h = o.h * p.scale;
      ctx.fillStyle = mix('#9a6a52', '#5e4356', mission.dusk);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w * 0.32, p.y - h);
      ctx.lineTo(p.x + w * 0.32, p.y - h); ctx.lineTo(p.x + w / 2, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,205,150,.35)';
      ctx.fillRect(p.x - w * 0.32, p.y - h, w * 0.64, Math.max(2, h * 0.08));
    } else if (kind === 'tree') {
      const h = 34 * o.s * p.scale, w = h * 0.42;
      if (h < 3) continue;
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(p.x - w * 0.06, p.y - h * 0.22, w * 0.12, h * 0.22);
      ctx.fillStyle = o.pine ? mix('#2f5d3a', '#22402e', mission.dusk) : mix('#4d7d35', '#37592c', mission.dusk);
      if (o.pine) {
        for (let k = 0; k < 3; k++) {
          const ty = p.y - h * (0.18 + k * 0.26), tw = w * (1 - k * 0.24);
          ctx.beginPath();
          ctx.moveTo(p.x - tw / 2, ty); ctx.lineTo(p.x, ty - h * 0.4); ctx.lineTo(p.x + tw / 2, ty);
          ctx.closePath(); ctx.fill();
        }
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.62, w * 0.55, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      const w = 46 * o.s * p.scale, h = 30 * o.s * p.scale;
      if (w < 4) continue;
      ctx.fillStyle = o.hue > 0.5 ? '#e8dcc0' : '#d9c8a8';
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = '#a34a3a';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.58, p.y - h); ctx.lineTo(p.x, p.y - h * 1.5); ctx.lineTo(p.x + w * 0.58, p.y - h);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(p.x - w * 0.28, p.y - h * 0.62, w * 0.16, h * 0.24);
      ctx.fillRect(p.x + w * 0.12, p.y - h * 0.62, w * 0.16, h * 0.24);
    }
  }
}

export function drawRunway(ctx, plane, world, time) {
  const r = world.runway;
  const sin = Math.sin(r.heading), cos = Math.cos(r.heading);
  const corner = (along, across) => project(plane, {
    x: r.x + sin * along + cos * across, y: 2, z: r.z + cos * along - sin * across,
  });
  const a = corner(-r.length / 2, -r.width / 2), b = corner(-r.length / 2, r.width / 2);
  const c = corner(r.length / 2, r.width / 2), d = corner(r.length / 2, -r.width / 2);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = Math.max(1.5, a.scale * 2);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y);
  ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  // Centreline dashes and threshold bars.
  ctx.fillStyle = '#fff3d6';
  for (let i = -6; i <= 6; i++) {
    const p1 = corner(i * 110 - 34, 0), p2 = corner(i * 110 + 34, 0);
    if (p1 && p2) {
      ctx.lineWidth = Math.max(1.5, p1.scale * 5);
      ctx.strokeStyle = '#fff3d6';
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
  }
  // Edge lights twinkling for the dusk approach.
  for (let i = -7; i <= 7; i++) {
    for (const side of [-1, 1]) {
      const p = corner(i * 105, side * r.width / 2);
      if (!p) continue;
      const tw = 0.65 + 0.35 * Math.sin(time * 4 + i * 1.7 + side);
      ctx.fillStyle = `rgba(255,210,63,${tw})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 4, 1.2, 6), 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawRings(ctx, plane, world, nextIndex, time) {
  const sorted = [...world.rings].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const ring of sorted) {
    const p = project(plane, ring);
    if (!p) continue;
    const r = ring.r * p.scale;
    if (r < 2) continue;
    const isNext = ring.id === nextIndex && !ring.done;
    const pulse = isNext ? 1 + Math.sin(time * 4) * 0.045 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-plane.roll * 0.35);
    if (isNext) {
      ctx.shadowColor = 'rgba(255,210,63,.9)'; ctx.shadowBlur = 26;
    }
    ctx.strokeStyle = ring.done ? PALETTE.ringDone : isNext ? PALETTE.ring : 'rgba(255,243,214,.55)';
    ctx.lineWidth = clamp(r * 0.09, 2, 13);
    ctx.beginPath(); ctx.ellipse(0, 0, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = ring.done ? 'rgba(123,224,163,.5)' : 'rgba(255,255,255,.75)';
    ctx.lineWidth = clamp(r * 0.028, 1, 4);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.9 * pulse, r * 0.845 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    // Pennant flags on the next ring so it reads at a glance.
    if (isNext && r > 26) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + time * 0.6;
        const fx = Math.cos(a) * r, fy = Math.sin(a) * r * 0.94;
        ctx.fillStyle = k % 2 ? '#ff6b5e' : '#fff3d6';
        ctx.beginPath();
        ctx.moveTo(fx, fy); ctx.lineTo(fx + 14, fy + 5); ctx.lineTo(fx, fy + 11);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawClouds(ctx, plane, world) {
  for (const c of world.clouds) {
    const p = project(plane, c);
    if (!p || p.fwd > 9000) continue;
    const w = 150 * c.s * p.scale;
    if (w < 8 || p.x < -w || p.x > VIEW.w + w) continue;
    ctx.fillStyle = 'rgba(255,244,226,.9)';
    for (const [ox, oy, s] of [[0, 0, 1], [-0.45, 0.12, 0.7], [0.45, 0.1, 0.75], [0.1, -0.22, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, w * 0.42 * s, w * 0.17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(242,166,90,.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.13, w * 0.5, w * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The courier plane, chase view: fuselage, striped wings, tail, spinning
// prop disc, lit cockpit and mail satchel. Banks and pitches with flight.
export function drawAircraft(ctx, plane, time) {
  const cx = VIEW.w / 2, cy = 548 - plane.pitch * 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  const s = 1;
  // Soft shadow blob far below is drawn by caller via ground; here the plane.
  // Tailplane and fin.
  ctx.fillStyle = '#b8452f';
  ctx.beginPath();
  ctx.moveTo(-58 * s, 34 * s); ctx.lineTo(58 * s, 34 * s); ctx.lineTo(38 * s, 52 * s); ctx.lineTo(-38 * s, 52 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9553a';
  ctx.beginPath();
  ctx.moveTo(-7 * s, 44 * s); ctx.lineTo(0, -2 * s); ctx.lineTo(9 * s, 44 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('A·S', 1, 38 * s);
  // Main wings with cream stripes and roundels.
  const wing = (dir) => {
    const g = ctx.createLinearGradient(0, 0, dir * 250 * s, 0);
    g.addColorStop(0, '#e0643f'); g.addColorStop(1, '#b8452f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(dir * 18 * s, -6 * s);
    ctx.lineTo(dir * 252 * s, 26 * s);
    ctx.lineTo(dir * 258 * s, 44 * s);
    ctx.lineTo(dir * 30 * s, 30 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    for (const t of [0.42, 0.62, 0.82]) {
      const x = dir * (30 + t * 218) * s, y = 2 + t * 30;
      ctx.save(); ctx.translate(x, y * s); ctx.rotate(dir * 0.13);
      ctx.fillRect(-7 * s, -3 * s, 14 * s, 26 * s); ctx.restore();
    }
    ctx.fillStyle = '#2e5f8a';
    ctx.beginPath(); ctx.arc(dir * 196 * s, 30 * s, 15 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ring;
    ctx.beginPath(); ctx.arc(dir * 196 * s, 30 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
  };
  wing(-1); wing(1);
  // Fuselage.
  const body = ctx.createLinearGradient(-34 * s, 0, 34 * s, 0);
  body.addColorStop(0, '#a83e2a'); body.addColorStop(0.5, '#e8764f'); body.addColorStop(1, '#a83e2a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 6 * s, 33 * s, 74 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(-33 * s, 34 * s, 66 * s, 9 * s);
  // Cockpit glass with a pilot silhouette and lit dials.
  const glass = ctx.createLinearGradient(0, -52 * s, 0, 6 * s);
  glass.addColorStop(0, '#bfe6f2'); glass.addColorStop(1, '#3a6b8a');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -22 * s, 21 * s, 34 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22304d';
  ctx.beginPath(); ctx.arc(0, -30 * s, 10 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-13 * s, -22 * s, 26 * s, 18 * s);
  ctx.fillStyle = '#ffd98a';
  for (const dx of [-9, 0, 9]) { ctx.beginPath(); ctx.arc(dx * s, -2 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, -22 * s, 21 * s, 34 * s, 0, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  // Mail satchel strapped behind the cockpit.
  ctx.fillStyle = '#7a5230';
  ctx.beginPath(); ctx.roundRect(-17 * s, 46 * s, 34 * s, 24 * s, 5 * s); ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(-17 * s, 55 * s, 34 * s, 4 * s);
  // Landing gear when down.
  if (plane.gear) {
    ctx.strokeStyle = '#2b2f3a'; ctx.lineWidth = 5;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(dir * 20 * s, 52 * s); ctx.lineTo(dir * 44 * s, 86 * s); ctx.stroke();
      ctx.fillStyle = '#1d2029';
      ctx.beginPath(); ctx.ellipse(dir * 47 * s, 92 * s, 9 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9ccd6';
      ctx.beginPath(); ctx.arc(dir * 47 * s, 92 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Propeller disc at the nose.
  ctx.save();
  ctx.translate(0, -76 * s);
  ctx.fillStyle = 'rgba(240,240,245,.16)';
  ctx.beginPath(); ctx.ellipse(0, 0, 66 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(plane.prop) * 0.24);
  ctx.fillStyle = 'rgba(43,47,58,.85)';
  ctx.beginPath(); ctx.ellipse(0, 0, 64 * s, 6.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(0, -76 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
  // Wingtip lights.
  const blink = Math.sin(time * 5) > 0 ? 1 : 0.25;
  ctx.fillStyle = `rgba(255,80,70,${blink})`;
  ctx.beginPath(); ctx.arc(-258 * s, 40 * s, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(90,255,150,${blink})`;
  ctx.beginPath(); ctx.arc(258 * s, 40 * s, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, state, time) {
  const { plane, world, mission, nextRing } = state;
  drawSky(ctx, plane, mission, time);
  drawGround(ctx, plane, mission);
  drawRunway(ctx, plane, world, time);
  drawBillboards(ctx, plane, world, mission);
  drawRings(ctx, plane, world, nextRing, time);
  drawClouds(ctx, plane, world);
  drawAircraft(ctx, plane, time);
  // Vignette to seat the eye.
  const v = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, 420, VIEW.w / 2, VIEW.h / 2, 860);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,10,24,.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
