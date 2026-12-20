// World model: deterministic valley, courier rings, runway and projection.
// Coordinates are metres: x east, y up (altitude), z north. The camera sits
// behind the aircraft and looks along its heading; project() turns a world
// point into screen space for the renderer.

import { VIEW, clamp, wrapAngle } from './config.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildWorld(mission, seed = 7) {
  const rnd = seeded(seed * 977 + mission.ringCount * 131);
  const rings = [];
  let x = 0, z = 900, heading = 0;
  for (let i = 0; i < mission.ringCount; i++) {
    heading += (rnd() - 0.5) * 0.85;
    const step = 780 + rnd() * 420;
    x += Math.sin(heading) * step;
    z += Math.cos(heading) * step;
    const low = mission.id === 'canyon';
    const y = low ? 150 + rnd() * 190 : 300 + rnd() * 330;
    rings.push({ x, y, z, r: low ? 46 : 58, heading, done: false, id: i });
  }
  const trees = [], houses = [], mesas = [], clouds = [];
  for (let i = 0; i < 260; i++) {
    trees.push({ x: (rnd() - 0.5) * 9000, z: rnd() * 12000 - 600, s: 0.7 + rnd() * 1.1, pine: rnd() > 0.35 });
  }
  for (let i = 0; i < 46; i++) {
    houses.push({ x: (rnd() - 0.5) * 6400, z: rnd() * 11000, s: 0.8 + rnd() * 0.9, hue: rnd() });
  }
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    mesas.push({ x: side * (2600 + rnd() * 2600), z: rnd() * 12000, w: 650 + rnd() * 800, h: 170 + rnd() * 220 });
  }
  for (let i = 0; i < 34; i++) {
    clouds.push({ x: (rnd() - 0.5) * 11000, y: 780 + rnd() * 520, z: rnd() * 12000, s: 1 + rnd() * 2.2 });
  }
  const last = rings[rings.length - 1] || { x: 0, z: 3000, heading: 0 };
  const runway = {
    x: last.x + Math.sin(last.heading) * 2600,
    z: last.z + Math.cos(last.heading) * 2600,
    heading: last.heading, length: 1500, width: 90,
  };
  return { rings, trees, houses, mesas, clouds, runway, seed };
}

export function groundHeightAt(x, z) {
  // Gentle rolling valley floor; flat near the origin airfield.
  const roll = Math.sin(x * 0.00045) * Math.cos(z * 0.00038) * 26
    + Math.sin((x + z) * 0.00021) * 18;
  const flat = clamp(Math.hypot(x, z) / 1400, 0, 1);
  return Math.max(0, roll * flat);
}

// Project a world point. Returns null behind the camera.
export function project(plane, p) {
  const dx = p.x - plane.x, dz = p.z - plane.z;
  const sin = Math.sin(plane.heading), cos = Math.cos(plane.heading);
  const fwd = dx * sin + dz * cos;
  const side = dx * cos - dz * sin;
  if (fwd < 24) return null;
  const scale = VIEW.focal / fwd;
  const horizon = VIEW.horizon + plane.pitch * 300;
  return {
    x: VIEW.w / 2 + side * scale,
    y: horizon - (p.y - plane.y) * scale,
    scale, fwd, side,
  };
}

export function bearingTo(plane, p) {
  const want = Math.atan2(p.x - plane.x, p.z - plane.z);
  return wrapAngle(want - plane.heading);
}

export function distanceTo(plane, p) {
  return Math.hypot(p.x - plane.x, p.y - plane.y, p.z - plane.z);
}
