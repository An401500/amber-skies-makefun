// Amber Skies — Ring Courier. Game state machine, input, mission logic:
// thread the courier rings in order, watch fuel and hull, then land.
// Keyboard and mouse both fly her; screenshots use ?shot=cover|title|canyon|landing.

import { VIEW, MISSIONS, clamp } from './config.js';
import { buildWorld, distanceTo } from './world.js';
import { newPlane, stepPlane, groundContact } from './aircraft.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawEnd } from './hud.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  mode: 'title', // title | flying | paused | ended
  missionIndex: 0, mission: MISSIONS[0],
  world: null, plane: null, nextRing: 0,
  score: 0, combo: 0, timeLeft: 240, message: '', messageUntil: 0,
  won: false, endTitle: '', endLines: [], startedAt: 0,
};

function startMission(index) {
  state.missionIndex = clamp(index, 0, MISSIONS.length - 1);
  state.mission = MISSIONS[state.missionIndex];
  state.world = buildWorld(state.mission, 7 + state.missionIndex * 13);
  state.plane = newPlane(state.mission);
  state.nextRing = 0;
  state.score = 0; state.combo = 0;
  state.timeLeft = state.mission.time;
  state.message = state.mission.brief;
  state.messageUntil = performance.now() / 1000 + 4.5;
  state.mode = 'flying';
  state.startedAt = performance.now() / 1000;
}

function toTitle(index = state.missionIndex) {
  state.missionIndex = clamp(index, 0, MISSIONS.length - 1);
  state.mission = MISSIONS[state.missionIndex];
  state.world = buildWorld(state.mission, 7 + state.missionIndex * 13);
  state.plane = newPlane(state.mission);
  state.nextRing = 0; state.score = 0; state.combo = 0;
  state.timeLeft = state.mission.time;
  state.mode = 'title';
}

function endSortie(won, title, lines) {
  state.mode = 'ended';
  state.won = won; state.endTitle = title; state.endLines = lines;
  audio.setEngine(0, 0, false);
  if (won) audio.fanfare(); else audio.thump();
}

function say(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
}

const keys = new Set();
const mouse = { down: false, x: VIEW.w / 2, y: VIEW.h / 2 };

addEventListener('keydown', (e) => {
  audio.ensure();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'm') { say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4); return; }
  if (k >= '1' && k <= '3') {
    if (state.mode === 'title') toTitle(Number(k) - 1);
    else startMission(Number(k) - 1);
    return;
  }
  if (k === 'enter') {
    if (state.mode === 'title') startMission(state.missionIndex);
    else if (state.mode === 'ended') startMission(state.won ? Math.min(2, state.missionIndex + 1) : state.missionIndex);
    return;
  }
  if (k === 'r' && state.mode !== 'title') { startMission(state.missionIndex); return; }
  if (k === 'p' && (state.mode === 'flying' || state.mode === 'paused')) {
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
    return;
  }
  if (state.mode === 'flying' && k === 'f') {
    state.plane.flaps = !state.plane.flaps;
    say(state.plane.flaps ? 'Flaps down — more lift, more drag' : 'Flaps up', 1.6);
  }
  if (state.mode === 'flying' && k === 'g') {
    state.plane.gear = !state.plane.gear;
    say(state.plane.gear ? 'Gear down and locked' : 'Gear up', 1.6);
  }
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * VIEW.w, y: (e.clientY - r.top) / r.height * VIEW.h };
}
canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  Object.assign(mouse, canvasPoint(e), { down: true });
  if (state.mode === 'title') startMission(state.missionIndex);
  else if (state.mode === 'ended') startMission(state.won ? Math.min(2, state.missionIndex + 1) : state.missionIndex);
});
canvas.addEventListener('pointermove', (e) => Object.assign(mouse, canvasPoint(e)));
addEventListener('pointerup', () => { mouse.down = false; });

function readInput() {
  let bank = 0, pitch = 0, throttle = 0;
  if (keys.has('arrowleft') || keys.has('a')) bank -= 1;
  if (keys.has('arrowright') || keys.has('d')) bank += 1;
  if (keys.has('arrowup') || keys.has('w')) pitch += 1;
  if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
  if (keys.has('shift')) throttle += 1;
  if (keys.has('control')) throttle -= 1;
  if (mouse.down && state.mode === 'flying') {
    bank += clamp((mouse.x - VIEW.w / 2) / 330, -1, 1);
    pitch += clamp((VIEW.h * 0.46 - mouse.y) / 260, -1, 1);
  }
  return { bank: clamp(bank, -1, 1), pitch: clamp(pitch, -1, 1), throttle, boost: keys.has(' ') };
}

let warnAt = 0;
function update(dt, now) {
  if (state.mode !== 'flying') return;
  const { plane, world, mission } = state;
  stepPlane(plane, readInput(), mission, dt, now);
  state.timeLeft -= dt;
  audio.setEngine(plane.throttle, plane.speed, true);

  // Ring capture: pass through the gold ring's disc.
  if (state.nextRing < world.rings.length) {
    const ring = world.rings[state.nextRing];
    if (distanceTo(plane, ring) < ring.r * 0.92) {
      ring.done = true;
      state.nextRing++;
      state.combo++;
      const points = 250 + state.combo * 50 + Math.round(plane.speed);
      state.score += points;
      audio.ring(state.combo);
      if (state.nextRing >= world.rings.length) {
        if (mission.goal === 'landing') say('Rings done — line up on the lit runway, gear down (G)', 4);
        else {
          const bonus = Math.round(plane.fuel) * 4 + Math.max(0, Math.round(state.timeLeft)) * 2;
          state.score += bonus;
          endSortie(true, 'MAIL DELIVERED', [
            `${mission.short} complete — every ring threaded.`,
            `Score ${state.score} (fuel & time bonus ${bonus})`,
            `Hull ${Math.max(0, 100 - Math.round(plane.damage))}% · Fuel ${Math.round(plane.fuel)}% left`,
          ]);
          return;
        }
      } else {
        say(`Ring ${state.nextRing}/${world.rings.length}  +${points}`, 2);
      }
    }
  }

  // Scraping trees or mesas at low altitude bends the airframe.
  if (plane.y < 120 && Math.abs(plane.roll) > 0.75) {
    plane.damage += dt * 9;
    if (now > warnAt) { audio.warn(); warnAt = now + 0.7; say('Wingtip strike risk — level her out!', 1.6); }
  }
  if (plane.stalled && now > warnAt) { audio.warn(); warnAt = now + 0.9; }
  if (plane.damage >= 100) {
    endSortie(false, 'AIRFRAME GAVE UP', ['Too many hard knocks for one sortie.', `Score ${state.score} · Rings ${state.nextRing}/${world.rings.length}`]);
    return;
  }
  if (state.timeLeft <= 0) {
    endSortie(false, 'DARKNESS FELL', ['The valley lights came on without you.', `Score ${state.score} · Rings ${state.nextRing}/${world.rings.length}`]);
    return;
  }

  const contact = groundContact(plane, world.runway);
  if (contact) {
    const ringsDone = state.nextRing >= world.rings.length;
    if (contact === 'landed' && ringsDone) {
      const bonus = 600 + Math.round(plane.fuel) * 4 + Math.max(0, 100 - Math.round(plane.damage)) * 3;
      state.score += bonus;
      endSortie(true, 'GREASED IT IN', [
        'Touchdown on the centreline, mail intact.',
        `Score ${state.score} (landing bonus ${bonus})`,
        `Fuel ${Math.round(plane.fuel)}% · Hull ${Math.max(0, 100 - Math.round(plane.damage))}%`,
      ]);
    } else if (contact === 'landed' || contact === 'belly' || contact === 'field') {
      endSortie(false, contact === 'field' ? 'DOWN IN A FIELD' : 'LANDED SHORT OF THE MAIL',
        ['She is whole, but the run is not finished.', `Rings ${state.nextRing}/${world.rings.length} · Score ${state.score}`]);
    } else {
      endSortie(false, 'HARD ARRIVAL',
        ['The valley keeps the mail this time.', `Rings ${state.nextRing}/${world.rings.length} · Score ${state.score}`,
          'Tip: gear down, flaps down, under 118 kt, sink above −14 m/s.']);
    }
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, now - (frame.last ?? now));
  frame.last = now;
  if (!shot) update(dt, now);
  if (state.message && now > state.messageUntil) state.message = '';
  drawScene(ctx, state, shot ? 12.4 : now);
  if (state.mode === 'title') drawTitle(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.mode === 'paused') {
      ctx.fillStyle = 'rgba(13,16,32,.5)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 54px Georgia'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED — P to resume', VIEW.w / 2, VIEW.h / 2);
    }
    if (state.mode === 'ended') drawEnd(ctx, state);
  }
  requestAnimationFrame(frame);
}

// Deterministic screenshot staging: real game state, posed mid-sortie.
function stageShot(name) {
  if (name === 'title') { toTitle(0); pose(0, 430, -300, 0.12, 0.08, 108); return; }
  if (name === 'canyon') {
    startMission(1);
    const ring = state.world.rings[2];
    state.world.rings[0].done = state.world.rings[1].done = true;
    state.nextRing = 2; state.score = 1450;
    pose(ring.x - Math.sin(ring.heading) * 430, ring.y + 20, ring.z - Math.cos(ring.heading) * 430,
      ring.heading, -0.34, 118);
    state.plane.pitch = 0.1; state.message = 'Ring 2/10  +420';
    return;
  }
  if (name === 'landing') {
    startMission(2);
    state.world.rings.forEach((r) => { r.done = true; });
    state.nextRing = state.world.rings.length; state.score = 2100;
    const r = state.world.runway;
    pose(r.x - Math.sin(r.heading) * 1250, 190, r.z - Math.cos(r.heading) * 1250, r.heading, 0.05, 86);
    state.plane.gear = true; state.plane.flaps = true; state.plane.pitch = -0.08;
    state.plane.throttle = 0.34; state.plane.fuel = 41;
    state.message = 'Gear down — runway dead ahead';
    return;
  }
  // cover: banking toward the first gold ring over the valley at dawn.
  startMission(0);
  const ring = state.world.rings[0];
  pose(ring.x - Math.sin(ring.heading) * 430, ring.y + 14, ring.z - Math.cos(ring.heading) * 430,
    ring.heading + 0.06, 0.38, 112);
  state.plane.pitch = 0.14; state.score = 0;
  state.message = 'Thread the gold ring';
}
function pose(x, y, z, heading, roll, speed) {
  Object.assign(state.plane, { x, y, z, heading, roll, speed, throttle: 0.68, fuel: 86 });
}

if (shot) stageShot(shot); else toTitle(0);
requestAnimationFrame(frame);
