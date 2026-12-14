import test from 'node:test';
import assert from 'node:assert/strict';
import { WebTiltController, tiltMath as math } from '../motion-steering.js';

const RAD = Math.PI / 180;
const close = (actual, expected, epsilon = 1e-9) => assert.ok(Math.abs(actual - expected) < epsilon, `${actual} != ${expected}`);

function fixture(permission) {
  let time = 0;
  const listeners = new Set();
  const eventAPI = function DeviceOrientationEvent() {};
  if (permission) eventAPI.requestPermission = permission;
  const environment = {
    isSecureContext: true,
    DeviceOrientationEvent: eventAPI,
    screen: { orientation: { angle: 0 } },
    addEventListener(name, listener) { if (name === 'deviceorientation') listeners.add(listener); },
    removeEventListener(name, listener) { if (name === 'deviceorientation') listeners.delete(listener); }
  };
  const controller = new WebTiltController({ environment, now: () => time });
  return {
    controller, environment, listeners,
    advance(dt = 1 / 30) { time += dt; },
    sample(beta = 45, gamma = 0, alpha = 0) {
      for (const listener of listeners) listener({ alpha, beta, gamma });
    },
    tick(beta = 45, gamma = 0, alpha = 0, dt = 1 / 30) {
      time += dt;
      for (const listener of listeners) listener({ alpha, beta, gamma });
      return controller.update(dt);
    },
    async calibrate(beta = 45, gamma = 0, alpha = 0) {
      assert.equal(await controller.enable(), true);
      for (let i = 0; i < 23; i++) this.tick(beta, gamma, alpha);
      assert.equal(controller.status, 'ready');
    }
  };
}

test('feature detection does not assume that motion samples exist', async () => {
  assert.equal(WebTiltController.isSupported({}), false);
  const f = fixture();
  assert.equal(WebTiltController.isSupported(f.environment), true);
  f.environment.isSecureContext = false;
  assert.equal(WebTiltController.isSupported(f.environment), false);
  assert.equal(await f.controller.enable(), false);
  assert.equal(f.listeners.size, 0);
});

test('permission denial and exceptions fail with touch fallback and no listeners', async () => {
  for (const permission of [() => Promise.resolve('denied'), () => { throw new Error('blocked'); }]) {
    const f = fixture(permission);
    assert.equal(await f.controller.enable(), false);
    assert.equal(f.controller.status, 'failed');
    assert.match(f.controller.reason, /touch controls/);
    assert.equal(f.listeners.size, 0);
    assert.equal(f.controller.update(1 / 30), 0);
  }
});

test('permission is requested in the enable call stack', async () => {
  let requested = false;
  const f = fixture(() => { requested = true; return Promise.resolve('granted'); });
  const result = f.controller.enable();
  assert.equal(requested, true);
  assert.equal(await result, true);
});

test('a late permission grant cannot reattach after stop or recenter', async () => {
  for (const cancel of ['stop', 'recenter']) {
    let grant;
    const f = fixture(() => new Promise(resolve => { grant = resolve; }));
    const pending = f.controller.enable();
    f.controller[cancel]();
    grant('granted');
    assert.equal(await pending, false);
    assert.equal(f.listeners.size, 0);
    assert.equal(f.controller.status, 'idle');
    assert.equal(f.controller.steering, 0);
  }
});

test('a newer enable owns its session when two permissions resolve out of order', async () => {
  const grants = [];
  const f = fixture(() => new Promise(resolve => grants.push(resolve)));
  const old = f.controller.enable(), current = f.controller.enable();
  grants[1]('granted');
  assert.equal(await current, true);
  grants[0]('granted');
  assert.equal(await old, false);
  assert.equal(f.controller.status, 'calibrating');
  assert.equal(f.listeners.size, 1);
  f.controller.stop();
});

test('no samples or null sensor fields time out after three seconds', async () => {
  const f = fixture();
  await f.controller.enable();
  f.advance(2.9); f.sample(null, null);
  assert.equal(f.controller.update(1 / 30), 0);
  assert.equal(f.controller.status, 'calibrating');
  f.advance(0.11);
  assert.equal(f.controller.update(1 / 30), 0);
  assert.equal(f.controller.status, 'failed');
  assert.match(f.controller.reason, /No motion data/);
  assert.equal(f.listeners.size, 0);
});

test('a comfortable nonflat starting pose is neutral, with signed proportional steering', async () => {
  const f = fixture();
  await f.calibrate(45, -20, 123);
  close(f.controller.steering, 0);
  for (let i = 0; i < 30; i++) f.tick(45, -5, 123);
  assert.ok(f.controller.steering > 0.99);
  for (let i = 0; i < 30; i++) f.tick(45, -35, 123);
  assert.ok(f.controller.steering < -0.99);
  for (let i = 0; i < 30; i++) f.tick(45, -20, 123);
  assert.ok(Math.abs(f.controller.steering) < 0.001);
});

test('a steady 60 Hz sensor stream calibrates even when rendering at 4 FPS', async () => {
  const f = fixture();
  await f.controller.enable();
  for (let frame = 0; frame < 4; frame++) {
    for (let sample = 0; sample < 15; sample++) {
      f.advance(1 / 60);
      f.sample(45, -20, 123);
    }
    f.controller.update(1 / 4);
  }
  assert.equal(f.controller.status, 'ready');
  close(f.controller.progress, 1);
  close(f.controller.steering, 0);
  assert.equal(f.listeners.size, 1);
});

test('a real sensor gap still restarts the stillness window', async () => {
  const f = fixture();
  await f.controller.enable();
  for (let sample = 0; sample < 18; sample++) {
    f.advance(1 / 60);
    f.sample();
  }
  assert.ok(f.controller.progress > 0.5);
  f.advance(0.25);
  f.sample();
  f.controller.update(1 / 4);
  assert.equal(f.controller.status, 'calibrating');
  close(f.controller.progress, 0);
  for (let sample = 0; sample < 20; sample++) f.tick(45, 0, 0, 1 / 60);
  assert.equal(f.controller.status, 'calibrating');
  for (let sample = 0; sample < 15; sample++) f.tick(45, 0, 0, 1 / 60);
  assert.equal(f.controller.status, 'ready');
});

test('stale input fails closed and removes the sensor listener', async () => {
  const f = fixture();
  await f.calibrate();
  for (let i = 0; i < 12; i++) f.tick(45, 15);
  assert.ok(f.controller.steering > 0.8);
  f.advance(0.51);
  assert.equal(f.controller.update(1 / 30), 0);
  assert.equal(f.controller.status, 'failed');
  assert.equal(f.controller.steering, 0);
  assert.equal(f.listeners.size, 0);
});

test('continuous movement cannot leave calibration pending forever', async () => {
  const f = fixture();
  await f.controller.enable();
  for (let i = 0; i < 185 && f.controller.status !== 'failed'; i++) f.tick(45, i % 2 ? 12 : -12);
  assert.equal(f.controller.status, 'failed');
  assert.match(f.controller.reason, /Calibration timed out/);
});

test('recenter and screen rotation discard the previous neutral and steering', async () => {
  const f = fixture();
  await f.calibrate();
  f.controller.recenter();
  assert.equal(f.controller.status, 'calibrating');
  close(f.controller.steering, 0);
  for (let i = 0; i < 23; i++) f.tick(40, 12);
  assert.equal(f.controller.status, 'ready');
  f.environment.screen.orientation.angle = 90;
  f.tick(40, 12);
  assert.equal(f.controller.status, 'calibrating');
  close(f.controller.steering, 0);
  f.controller.stop();
  assert.equal(f.controller.progress, 0);
  assert.equal(f.listeners.size, 0);
});

test('dead zone is continuous, proportional, saturated and finite', () => {
  for (const value of [0, 1, 3]) close(math.command(value * RAD), 0);
  close(math.command(9 * RAD), 0.5);
  close(math.command(-9 * RAD), -0.5);
  close(math.command(30 * RAD), 1);
  close(math.command(-30 * RAD), -1);
  close(math.command(NaN), 0);
  close(math.command(1, 0.3, 0.2), 0);
  assert.equal(math.normalize([0, 0, 0, 0]), null);
  assert.equal(math.normalize([0, NaN, 0, 1]), null);
  assert.equal(math.fromOrientation(0, null, 0), null);
  assert.equal(math.fromOrientation(0, 45, Infinity), null);
});

test('quaternion neutral, double cover, axis isolation and screen orientation', () => {
  const neutral = math.fromOrientation(173, 53, -24);
  const current = math.fromOrientation(173, 53, -12);
  close(math.screenTilt(math.relative(current, neutral)), 12 * RAD);
  close(math.screenTilt(math.relative(neutral, neutral)), 0);
  close(math.angularDistance(neutral, neutral.map(value => -value)), 0, 1e-7);
  close(math.angularDistance(math.average([neutral, neutral.map(value => -value)]), neutral), 0, 1e-7);
  const sideways = math.fromOrientation(0, 0, 12);
  close(math.screenTilt(sideways, 0), 12 * RAD);
  close(math.screenTilt(sideways, 180), -12 * RAD);
  close(math.screenTilt(math.fromOrientation(0, 12, 0), 0), 0);
  close(math.screenTilt(math.fromOrientation(0, -12, 0), 90), 12 * RAD);
});

test('low pass response is frame-rate independent and guards invalid numbers', () => {
  const once = math.lowPass(0, 1, 1 / 15);
  const twice = math.lowPass(math.lowPass(0, 1, 1 / 30), 1, 1 / 30);
  close(once, twice);
  assert.ok(once > 0 && once < 1);
  close(math.lowPass(0.4, 1, 0), 0.4);
  close(math.lowPass(NaN, 0, 1 / 30), 0);
  close(math.lowPass(0, NaN, 1 / 30), 0);
  close(math.lowPass(0, 9, 1, 0), 1);
});
