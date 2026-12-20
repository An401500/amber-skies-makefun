// Aircraft state and flight model: throttle, lift, stall, fuel and damage.
// Deliberately forgiving arcade physics — discipline is rewarded (smooth
// throttle and gentle banks keep speed and fuel), recklessness is not.

import { PLANE, clamp, lerp, wrapAngle } from './config.js';
import { groundHeightAt } from './world.js';

export function newPlane(mission) {
  return {
    x: 0, y: mission.startAlt, z: 0, heading: 0,
    pitch: 0, roll: 0, speed: mission.startSpeed,
    throttle: 0.62, fuel: mission.fuel, damage: 0,
    flaps: false, gear: false, boost: false,
    verticalSpeed: 0, stalled: false, gust: 0, prop: 0,
  };
}

// input: {bank:-1..1, pitch:-1..1, throttle:-1..1, boost:bool}
export function stepPlane(plane, input, mission, dt, time) {
  plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.55, 0, 1);
  plane.boost = input.boost && plane.fuel > 1;

  const targetRoll = input.bank * PLANE.maxRoll;
  plane.roll = lerp(plane.roll, targetRoll, 1 - Math.exp(-dt * 3.2));
  const targetPitch = input.pitch * PLANE.maxPitch;
  plane.pitch = lerp(plane.pitch, targetPitch, 1 - Math.exp(-dt * 2.6));

  // Speed: engine pulls toward a throttle-set speed, climbing bleeds it,
  // diving feeds it, flaps and gear drag, boost shoves.
  let targetSpeed = lerp(PLANE.minSpeed, PLANE.maxSpeed, plane.throttle);
  if (plane.flaps) targetSpeed -= 16;
  if (plane.gear) targetSpeed -= 9;
  if (plane.boost) targetSpeed += 34;
  targetSpeed -= plane.pitch * 44;
  plane.speed = lerp(plane.speed, clamp(targetSpeed, 24, 205), 1 - Math.exp(-dt * 0.55));

  const stallLine = PLANE.stallSpeed - (plane.flaps ? 12 : 0);
  plane.stalled = plane.speed < stallLine && plane.y > groundHeightAt(plane.x, plane.z) + 30;

  // Heading follows bank; a stalled wing barely answers.
  const authority = plane.stalled ? 0.25 : clamp(plane.speed / 95, 0.45, 1.25);
  plane.heading = wrapAngle(plane.heading + Math.sin(plane.roll) * PLANE.turnRate * authority * dt);

  // Vertical: pitch commands climb, low speed sinks, stall drops the nose.
  let vy = plane.pitch * PLANE.climbRate * clamp(plane.speed / 100, 0.3, 1.4);
  if (plane.speed < 72) vy -= (72 - plane.speed) * 0.55;
  if (plane.stalled) vy -= 26;
  if (plane.flaps && plane.speed > 46) vy += 5;
  plane.verticalSpeed = lerp(plane.verticalSpeed, vy, 1 - Math.exp(-dt * 2.2));
  plane.y += plane.verticalSpeed * dt;

  // Wind gusts push sideways and ruffle the roll, stronger in the canyon.
  plane.gust = Math.sin(time * 0.7 + plane.z * 0.001) * mission.wind;
  const drift = plane.gust * 7 * dt;
  plane.x += Math.cos(plane.heading) * drift;
  plane.z -= Math.sin(plane.heading) * drift;

  const groundSpeed = plane.speed * 0.92;
  plane.x += Math.sin(plane.heading) * groundSpeed * dt;
  plane.z += Math.cos(plane.heading) * groundSpeed * dt;
  plane.prop += dt * (14 + plane.throttle * 46);

  // Fuel: cruise sip, full throttle and boost gulp.
  const burn = PLANE.fuelBurn * (0.35 + plane.throttle * 1.15) * (plane.boost ? 2.6 : 1);
  plane.fuel = clamp(plane.fuel - burn * dt, 0, 100);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
  return plane;
}

// What touching the ground means, given speed, sink and gear.
export function groundContact(plane, runway) {
  const ground = groundHeightAt(plane.x, plane.z);
  if (plane.y > ground + 4) return null;
  const dx = plane.x - runway.x, dz = plane.z - runway.z;
  const sin = Math.sin(runway.heading), cos = Math.cos(runway.heading);
  const along = dx * sin + dz * cos, across = dx * cos - dz * sin;
  const onRunway = Math.abs(along) < runway.length / 2 && Math.abs(across) < runway.width / 2;
  const gentle = plane.verticalSpeed > -14 && Math.abs(plane.roll) < 0.35;
  if (onRunway && plane.gear && gentle && plane.speed < 118) return 'landed';
  if (onRunway && gentle && plane.speed < 92) return 'belly';
  if (gentle && plane.speed < 70) return 'field';
  return 'crash';
}
