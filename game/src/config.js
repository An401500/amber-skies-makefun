// Amber Skies — Ring Courier: mission table, palette and tuning constants.
// One clear job: everything the other modules agree on lives here.

export const VIEW = { w: 1280, h: 800, horizon: 372, focal: 620 };

export const PALETTE = {
  skyTop: '#2e3a67', skyMid: '#7d6aa8', skyLow: '#f2a65a', sun: '#ffd98a',
  farHill: '#5d5a8c', nearHill: '#3f5a52', fieldA: '#7fa653', fieldB: '#a9b95c',
  fieldC: '#d9b96a', river: '#5fb6c9', road: '#cbb98f', ink: '#17203a',
  brass: '#e8b34b', cream: '#fff3d6', panel: 'rgba(18,24,42,.88)',
  ring: '#ffd23f', ringDone: '#7be0a3', danger: '#ff6b5e',
};

export const PLANE = {
  minSpeed: 38, maxSpeed: 168, cruise: 104, stallSpeed: 52,
  maxPitch: 0.62, maxRoll: 1.05, turnRate: 0.55,
  climbRate: 46, sinkRate: 30, fuelBurn: 0.55,
};

export const MISSIONS = [
  {
    id: 'rings', name: 'Mission 1 · Ring Courier', short: 'Ring Courier',
    brief: 'Thread 8 courier rings over the valley. Gold ring is next.',
    goal: 'rings', ringCount: 8, fuel: 100, time: 240, wind: 0.25,
    startAlt: 420, startSpeed: 104, dusk: 0,
  },
  {
    id: 'canyon', name: 'Mission 2 · Canyon Mail', short: 'Canyon Mail',
    brief: 'Low gates between the mesas. Mind the gusts and the pines.',
    goal: 'rings', ringCount: 10, fuel: 82, time: 240, wind: 0.85,
    startAlt: 260, startSpeed: 112, dusk: 0.35,
  },
  {
    id: 'landing', name: 'Mission 3 · Dusk Landing', short: 'Dusk Landing',
    brief: 'Two rings, then put her down on the lit runway. Gear down (G).',
    goal: 'landing', ringCount: 2, fuel: 64, time: 240, wind: 0.45,
    startAlt: 520, startSpeed: 108, dusk: 0.75,
  },
];

export const CONTROLS = [
  ['← → / A D', 'bank & turn'], ['↑ ↓ / W S', 'climb & dive'],
  ['Shift / Ctrl', 'throttle up / down'], ['Mouse hold', 'steer toward pointer'],
  ['F', 'flaps (slow, more lift)'], ['G', 'landing gear'],
  ['Space', 'boost (burns fuel)'], ['1 2 3', 'choose mission'],
  ['P', 'pause'], ['R', 'restart sortie'], ['M', 'mute'],
];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(heading) {
  const d = Math.round(((heading * 180 / Math.PI) % 360 + 360) % 360);
  return d === 0 ? 360 : d;
}
export function compassPoint(deg) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(deg / 45) % 8];
}
