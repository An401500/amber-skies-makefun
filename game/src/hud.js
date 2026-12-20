// Heads-up display: compass tape, speed and altitude tapes, the brass
// instrument cluster, mission banner, minimap and title / end screens.
// Everything a pilot needs — altitude, speed, heading — is always lit.

import { VIEW, PALETTE, MISSIONS, CONTROLS, clamp, headingDeg, compassPoint } from './config.js';
import { bearingTo, distanceTo } from './world.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = 'rgba(232,179,75,.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function tape(ctx, x, y, value, label, unit, step, dangerBelow) {
  panel(ctx, x, y, 96, 232, 12);
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(label, x + 48, y + 22);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 30, 84, 168); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let k = -4; k <= 4; k++) {
    const v = base + k * step;
    const ty = y + 114 - (v - value) / step * 42;
    ctx.fillStyle = dangerBelow !== null && v < dangerBelow ? PALETTE.danger : PALETTE.cream;
    ctx.font = 'bold 17px Georgia';
    ctx.fillText(String(Math.max(0, Math.round(v))), x + 48, ty + 6);
    ctx.fillRect(x + 12, ty, 12, 2); ctx.fillRect(x + 72, ty, 12, 2);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ring;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 114); ctx.lineTo(x + 16, y + 106); ctx.lineTo(x + 16, y + 122);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 94, y + 114); ctx.lineTo(x + 80, y + 106); ctx.lineTo(x + 80, y + 122);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 21px Georgia';
  ctx.fillText(`${Math.round(value)} ${unit}`, x + 48, y + 222);
}

export function drawCompass(ctx, plane) {
  const deg = headingDeg(plane.heading);
  panel(ctx, VIEW.w / 2 - 240, 16, 480, 54, 12);
  ctx.save();
  ctx.beginPath(); ctx.rect(VIEW.w / 2 - 232, 20, 464, 46); ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const v = ((deg + d) % 360 + 360) % 360;
    const x = VIEW.w / 2 + d * 3.6;
    ctx.fillStyle = v % 90 === 0 ? PALETTE.ring : PALETTE.cream;
    ctx.font = v % 90 === 0 ? 'bold 19px Georgia' : '14px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(v % 45 === 0 ? compassPoint(v === 0 ? 360 : v) : String(v), x, 48);
    ctx.fillRect(x - 1, 54, 2, 8);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ring;
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2, 66); ctx.lineTo(VIEW.w / 2 - 8, 54); ctx.lineTo(VIEW.w / 2 + 8, 54);
  ctx.closePath(); ctx.fill();
  ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(deg).padStart(3, '0')}° ${compassPoint(deg)}`, VIEW.w / 2, 34);
}

function gauge(ctx, x, y, r, label, frac, text, danger) {
  ctx.fillStyle = '#141b30';
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 0.75 + k / 10 * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(255,243,214,.75)'; ctx.lineWidth = k % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
    ctx.lineTo(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = danger ? PALETTE.danger : PALETTE.ring;
  ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10)); ctx.stroke();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r - 13);
  ctx.font = 'bold 14px Georgia';
  ctx.fillText(text, x, y + r + 17);
}

export function drawInstruments(ctx, state) {
  const { plane } = state;
  panel(ctx, VIEW.w / 2 - 330, VIEW.h - 128, 660, 116, 16);
  gauge(ctx, VIEW.w / 2 - 262, VIEW.h - 74, 42, 'AIRSPEED', plane.speed / 180, `${Math.round(plane.speed)} kt`, plane.stalled);
  gauge(ctx, VIEW.w / 2 - 132, VIEW.h - 74, 42, 'ALTITUDE', plane.y / 1100, `${Math.round(plane.y)} m`, plane.y < 90);
  gauge(ctx, VIEW.w / 2, VIEW.h - 74, 42, 'THROTTLE', plane.throttle, `${Math.round(plane.throttle * 100)}%`, false);
  gauge(ctx, VIEW.w / 2 + 132, VIEW.h - 74, 42, 'FUEL', plane.fuel / 100, `${Math.round(plane.fuel)}%`, plane.fuel < 18);
  gauge(ctx, VIEW.w / 2 + 262, VIEW.h - 74, 42, 'VERT SPD', (plane.verticalSpeed + 40) / 80,
    `${plane.verticalSpeed >= 0 ? '+' : ''}${plane.verticalSpeed.toFixed(0)} m/s`, plane.verticalSpeed < -16);
  // Flap / gear / boost lamps.
  const lamps = [['FLAPS', plane.flaps], ['GEAR', plane.gear], ['BOOST', plane.boost], ['STALL', plane.stalled]];
  lamps.forEach(([name, on], i) => {
    const x = VIEW.w / 2 - 150 + i * 100, y = VIEW.h - 140;
    ctx.fillStyle = on ? (name === 'STALL' ? PALETTE.danger : PALETTE.ring) : 'rgba(20,27,48,.85)';
    ctx.strokeStyle = 'rgba(232,179,75,.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(x - 42, y - 13, 84, 24, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = on ? '#17203a' : 'rgba(255,243,214,.55)';
    ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(name, x, y + 4);
  });
}

export function drawMissionHud(ctx, state) {
  const { plane, world, mission, nextRing, score, timeLeft, message } = state;
  panel(ctx, 18, 16, 330, 92, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ring;
  ctx.font = 'bold 19px Georgia';
  ctx.fillText(mission.name, 36, 44);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '15px Georgia';
  const done = world.rings.filter((r) => r.done).length;
  ctx.fillText(`Rings ${done}/${world.rings.length}   Score ${score}`, 36, 70);
  const mm = Math.floor(Math.max(0, timeLeft) / 60), ss = Math.floor(Math.max(0, timeLeft) % 60);
  ctx.fillText(`Time ${mm}:${String(ss).padStart(2, '0')}   Hull ${Math.max(0, 100 - Math.round(plane.damage))}%`, 36, 94);

  // Next-target arrow and range, top right.
  const target = nextRing < world.rings.length ? world.rings[nextRing] : world.runway;
  const label = nextRing < world.rings.length ? `Ring ${nextRing + 1}` : 'Runway';
  panel(ctx, VIEW.w - 300, 16, 282, 92, 12);
  const bearing = bearingTo(plane, target);
  ctx.save();
  ctx.translate(VIEW.w - 248, 62);
  ctx.rotate(bearing);
  ctx.fillStyle = PALETTE.ring;
  ctx.beginPath();
  ctx.moveTo(0, -26); ctx.lineTo(13, 14); ctx.lineTo(0, 5); ctx.lineTo(-13, 14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 18px Georgia'; ctx.textAlign = 'left';
  ctx.fillText(label, VIEW.w - 206, 54);
  ctx.font = '15px Georgia';
  ctx.fillText(`${Math.round(distanceTo(plane, { ...target, y: target.y ?? 0 }))} m`, VIEW.w - 206, 80);
  ctx.fillText(Math.abs(bearing) < 0.12 ? 'dead ahead' : bearing > 0 ? 'turn right' : 'turn left', VIEW.w - 206, 100);

  drawMinimap(ctx, state);
  if (message) {
    ctx.font = 'bold 30px Georgia'; ctx.textAlign = 'center';
    const w = ctx.measureText(message).width + 56;
    panel(ctx, VIEW.w / 2 - w / 2, 96, w, 52, 14);
    ctx.fillStyle = PALETTE.ring;
    ctx.fillText(message, VIEW.w / 2, 132);
  }
  if (plane.stalled) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 26px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('STALL — nose down, add throttle', VIEW.w / 2, 196);
  } else if (plane.fuel < 18 && plane.fuel > 0) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 22px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL', VIEW.w / 2, 196);
  }
}

function drawMinimap(ctx, state) {
  const { plane, world, nextRing } = state;
  const x = VIEW.w - 168, y = VIEW.h - 318, size = 150;
  panel(ctx, x, y, size, size, 12);
  ctx.fillStyle = PALETTE.brass;
  ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('VALLEY CHART', x + size / 2, y + 17);
  const pts = [...world.rings, world.runway, plane];
  const maxX = Math.max(...pts.map((p) => Math.abs(p.x)), 1200);
  const maxZ = Math.max(...pts.map((p) => p.z), 3000);
  const map = (p) => [x + size / 2 + p.x / maxX * (size / 2 - 14), y + size - 14 - p.z / maxZ * (size - 42)];
  ctx.strokeStyle = 'rgba(255,243,214,.4)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  world.rings.forEach((r, i) => { const [mx, my] = map(r); i ? ctx.lineTo(mx, my) : ctx.moveTo(mx, my); });
  const [rx, ry] = map(world.runway); ctx.lineTo(rx, ry); ctx.stroke();
  world.rings.forEach((r) => {
    const [mx, my] = map(r);
    ctx.fillStyle = r.done ? PALETTE.ringDone : r.id === nextRing ? PALETTE.ring : 'rgba(255,243,214,.7)';
    ctx.beginPath(); ctx.arc(mx, my, r.id === nextRing ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#fff';
  ctx.fillRect(rx - 3, ry - 8, 6, 16);
  const [px, py] = map(plane);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, state) {
  drawCompass(ctx, state.plane);
  tape(ctx, 18, 236, state.plane.speed, 'SPEED', 'kt', 20, 55);
  tape(ctx, VIEW.w - 114, 236, state.plane.y, 'ALTITUDE', 'm', 100, 80);
  drawMissionHud(ctx, state);
  drawInstruments(ctx, state);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(13,16,32,.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ring;
  ctx.font = 'bold 84px Georgia';
  ctx.fillText('AMBER SKIES', VIEW.w / 2, 168);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'italic 30px Georgia';
  ctx.fillText('— Ring Courier —', VIEW.w / 2, 212);
  ctx.font = '19px Georgia';
  ctx.fillText('Fly the valley mail run: thread the courier rings, mind fuel and hull,', VIEW.w / 2, 252);
  ctx.fillText('and bring her home to the lit runway at dusk.', VIEW.w / 2, 280);
  MISSIONS.forEach((m, i) => {
    const x = VIEW.w / 2 - 470 + i * 320, y = 478;
    const selected = state.missionIndex === i;
    panel(ctx, x, y, 300, 118, 14);
    if (selected) { ctx.strokeStyle = PALETTE.ring; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, 300, 118, 14); ctx.stroke(); }
    ctx.fillStyle = PALETTE.ring; ctx.font = 'bold 20px Georgia';
    ctx.fillText(`${i + 1} · ${m.short}`, x + 150, y + 36);
    ctx.fillStyle = PALETTE.cream; ctx.font = '15px Georgia';
    const words = m.brief.split(' ');
    let line = '', ly = y + 64;
    for (const w of words) {
      if ((line + w).length > 34) { ctx.fillText(line, x + 150, ly); ly += 21; line = ''; }
      line += w + ' ';
    }
    ctx.fillText(line, x + 150, ly);
  });
  ctx.fillStyle = PALETTE.cream; ctx.font = 'bold 23px Georgia';
  ctx.fillText('Press ENTER to take off', VIEW.w / 2, 652);
  ctx.font = '15px Georgia';
  ctx.fillText(CONTROLS.slice(0, 5).map(([k, v]) => `${k} ${v}`).join('    '), VIEW.w / 2, 690);
  ctx.fillText(CONTROLS.slice(5).map(([k, v]) => `${k} ${v}`).join('    '), VIEW.w / 2, 718);
}

export function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(13,16,32,.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 330, 196, 660, 360, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.won ? PALETTE.ringDone : PALETTE.danger;
  ctx.font = 'bold 52px Georgia';
  ctx.fillText(state.endTitle, VIEW.w / 2, 282);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '21px Georgia';
  state.endLines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 338 + i * 34));
  ctx.font = 'bold 22px Georgia';
  ctx.fillStyle = PALETTE.ring;
  ctx.fillText(state.won && state.missionIndex < 2 ? 'ENTER — next mission      R — fly again' : 'ENTER / R — fly again', VIEW.w / 2, 512);
}
