import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { FlightGame, PLANES } from '../flight-core.js';
import { getFlightLayout } from '../renderer.js';

// Execute the production controller against a small DOM/clock boundary. The
// flight simulation is real; canvas drawing and hardware permissions are stubs.
// This is not a browser, layout, sensor, or Apple Watch compatibility test.
const controllerSource = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8')
  .replace(/^import .*;\n/gm, '');
const elementIDs = [...fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .matchAll(/id="([^"]+)"/g)].map(match => match[1]);

class ElementStub {
  constructor(id = '') {
    this.id = id;
    this.listeners = new Map();
    this.dataset = {};
    this.style = { setProperty() {} };
    this.textContent = '';
    this.attributes = {};
    this.hidden = false;
    this.disabled = false;
    this.classes = new Set();
    this.classList = {
      add: name => this.classes.add(name),
      remove: name => this.classes.delete(name),
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name)
    };
  }

  addEventListener(name, handler) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(handler);
  }

  dispatch(name, values = {}) {
    for (const handler of this.listeners.get(name) || []) {
      handler({ target: this, preventDefault() {}, ...values });
    }
  }

  setAttribute(name, value) { this.attributes[name] = value; }
  getBoundingClientRect() {
    return this.id === 'hangarPlane' ? { width: 0, height: 0 } : { width: 162, height: 197 };
  }
  getContext() { return { setTransform() {} }; }
  setPointerCapture() { throw new Error('This embedded viewer rejects pointer capture.'); }
}

function createApp({ sensor = 'denied', storage = new Map(), seed = 42,
  width = 162, height = 197, userAgent = '', fullscreen = 'unsupported', pointerEvents = true } = {}) {
  const elements = Object.fromEntries(elementIDs.map(id => [id, new ElementStub(id)]));
  const document = new ElementStub();
  document.getElementById = id => elements[id];
  document.hidden = false;
  document.documentElement = {};
  let fullscreenRequests = 0;
  const requestFullscreen = () => {
    fullscreenRequests += 1;
    if (fullscreen === 'throw') throw new Error('Fullscreen is unavailable');
    if (fullscreen === 'reject') return Promise.reject(new Error('Fullscreen is denied'));
    return Promise.resolve();
  };
  if (fullscreen === 'prefixed') document.documentElement.webkitRequestFullscreen = requestFullscreen;
  else if (fullscreen !== 'unsupported') document.documentElement.requestFullscreen = requestFullscreen;
  const window = new ElementStub();
  Object.assign(window, {
    innerWidth: width,
    innerHeight: height,
    navigator: { userAgent },
    devicePixelRatio: 2,
    PointerEvent: pointerEvents ? class {} : undefined,
    matchMedia: () => ({ matches: false }),
    clearTimeout() {},
    setTimeout() { return 1; },
    crypto: { getRandomValues: array => array.fill(seed) },
    screen: { width, height, orientation: Object.assign(new ElementStub(), { angle: 0 }) }
  });

  let clock = 0;
  let nextFrameID = 0;
  let maximumQueuedFrames = 0;
  let sensorInstance;
  let stopCount = 0;
  let motionApiReads = 0;
  let motionConstructions = 0;
  const frames = new Map();
  const permissions = [];

  class MotionStub {
    static isSupported() { motionApiReads += 1; return true; }
    constructor() {
      motionConstructions += 1;
      sensorInstance = this;
      this.status = 'idle';
      this.reason = 'No motion data.';
      this.progress = 0;
    }
    stop() { stopCount += 1; this.status = 'idle'; }
    enable() {
      this.status = 'calibrating';
      if (sensor === 'deferred') {
        return new Promise(resolve => permissions.push(value => {
          if (value) this.status = 'ready';
          resolve(value);
        }));
      }
      if (sensor === 'denied') { this.status = 'failed'; return Promise.resolve(false); }
      return Promise.resolve(true);
    }
    update() {
      if (sensor === 'ready') { this.status = 'ready'; this.progress = 1; }
      return 0;
    }
  }

  const context = vm.createContext({
    console,
    document,
    window,
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    performance: { now: () => clock },
    requestAnimationFrame: callback => {
      const id = ++nextFrameID;
      frames.set(id, callback);
      maximumQueuedFrames = Math.max(maximumQueuedFrames, frames.size);
      return id;
    },
    cancelAnimationFrame: id => frames.delete(id),
    Uint32Array,
    FlightGame,
    PLANES,
    WebTiltController: MotionStub,
    getFlightLayout,
    drawFlight() {},
    drawHangar() {}
  });
  vm.runInContext(controllerSource, context, { filename: 'app.js' });

  function frame(seconds = 1 / 30) {
    clock += seconds * 1000;
    const batch = [...frames.values()];
    frames.clear();
    for (const callback of batch) callback(clock);
  }

  return {
    elements, document, window, storage, permissions,
    get phase() { return elements.app.dataset.phase; },
    get game() { return vm.runInContext('game', context); },
    get clock() { return clock / 1000; },
    get queuedFrames() { return frames.size; },
    get maximumQueuedFrames() { return maximumQueuedFrames; },
    get sensor() { return sensorInstance; },
    get stopCount() { return stopCount; },
    get motionApiReads() { return motionApiReads; },
    get motionConstructions() { return motionConstructions; },
    get fullscreenRequests() { return fullscreenRequests; },
    click(id) { elements[id].dispatch('click'); },
    frame,
    advance(seconds, fps = 30) {
      for (let i = 0; i < Math.round(seconds * fps); i += 1) frame(1 / fps);
    },
    untilPhase(phase, { fps = 30, limit = 65 } = {}) {
      const deadline = clock + limit * 1000;
      while (elements.app.dataset.phase !== phase && clock <= deadline) frame(1 / fps);
      assert.equal(elements.app.dataset.phase, phase, `Expected ${phase} before ${limit}s elapsed`);
    }
  };
}

async function settlePermission() { await Promise.resolve(); await Promise.resolve(); }

test('a real round reaches results, saves its browser best, and Fly Again resets it', () => {
  const app = createApp();
  assert.equal(app.phase, 'menu');
  app.click('start');
  app.untilPhase('playing');
  app.untilPhase('results');
  assert.equal(app.game.elapsedTime, 45);
  assert.ok(app.game.score > 0);
  assert.ok(app.game.health > 0, 'Fixed fixture survives to the round deadline');
  assert.equal(app.elements.resultScore.textContent, String(app.game.score));
  assert.match(app.elements.resultDetails.textContent, /45s flown$/);
  assert.equal(app.queuedFrames, 0);
  const firstScore = app.game.score;
  const saved = JSON.parse(app.storage.get('sw.watchLite.v1'));
  assert.equal(saved.best['balanced:45'], firstScore);

  app.click('again');
  assert.equal(app.phase, 'countdown');
  assert.equal(app.game.elapsedTime, 0);
  assert.equal(app.game.score, 0);
  assert.equal(app.elements.score.textContent, '0');
  assert.equal(app.game.health, PLANES.balanced.maxHP);
  app.untilPhase('results');
  assert.equal(app.game.score, firstScore);
  assert.equal(JSON.parse(app.storage.get('sw.watchLite.v1')).best['balanced:45'], firstScore);
  const reloaded = createApp({ storage: app.storage });
  assert.equal(reloaded.elements.bestScore.textContent, `BEST ${firstScore}`);
});

test('4 FPS and 30 FPS both spend 45 active seconds, rather than slowing the round below 10 FPS', () => {
  const results = [];
  for (const fps of [4, 30]) {
    const app = createApp();
    app.click('start');
    app.untilPhase('playing', { fps, limit: 3 });
    assert.ok(app.clock <= 2.4 + 1 / fps + 1e-7, 'Countdown uses wall time at low frame rates');
    const startedAt = app.clock;
    app.untilPhase('results', { fps, limit: 46 });
    const activeSeconds = app.clock - startedAt;
    assert.ok(activeSeconds >= 45 - 1e-7 && activeSeconds <= 45 + 1 / fps + 1e-7,
      `${fps} FPS round took ${activeSeconds}s`);
    assert.equal(app.game.elapsedTime, 45);
    assert.equal(app.elements.time.textContent, '0');
    results.push({ score: app.game.score, health: app.game.health, kills: app.game.kills });
  }
  assert.deepEqual(results[0], results[1], 'Same seed and input produce the same combat result');
});

test('paused and hidden clocks freeze gameplay and resume only after a new countdown', () => {
  const app = createApp();
  app.click('start'); app.untilPhase('playing'); app.advance(1);
  app.click('pause');
  const paused = JSON.stringify(app.game);
  app.advance(60, 4);
  assert.equal(app.phase, 'paused');
  assert.equal(app.queuedFrames, 0);
  assert.equal(JSON.stringify(app.game), paused);
  app.click('resume');
  assert.equal(app.phase, 'countdown');
  app.untilPhase('playing');
  app.advance(1);
  assert.ok(app.game.elapsedTime > JSON.parse(paused).elapsedTime);
  app.document.hidden = true;
  app.document.dispatch('visibilitychange');
  const hidden = JSON.stringify(app.game);
  app.advance(20);
  assert.equal(app.phase, 'paused');
  assert.equal(JSON.stringify(app.game), hidden);
});

test('losing focus during countdown pauses before off-focus gameplay can start', () => {
  const app = createApp();
  app.click('start');
  app.window.dispatch('blur');
  app.advance(5);
  assert.equal(app.phase, 'paused');
  assert.equal(app.game.elapsedTime, 0);
  assert.equal(app.queuedFrames, 0);
});

test('capture failure still releases an arrow when the pointer ends outside its button', () => {
  const app = createApp();
  app.click('start'); app.untilPhase('playing');
  app.elements.left.dispatch('pointerdown', { pointerId: 7 });
  app.advance(0.4);
  assert.ok(app.elements.left.classes.has('held'));
  app.window.dispatch('pointerup', { pointerId: 7 });
  assert.equal(app.elements.left.classes.has('held'), false);
  const releasedX = app.game.playerPosition.x;
  app.advance(0.5);
  assert.equal(app.game.playerPosition.x, releasedX, 'No held input remains after an outside release');
  app.elements.right.dispatch('pointerdown', { pointerId: 8 });
  app.window.dispatch('pointercancel', { pointerId: 8 });
  assert.equal(app.elements.right.classes.has('held'), false);
});

test('a quick arrow tap between frames moves sideways visibly even at four FPS', () => {
  const distances = [];
  for (const fps of [4, 30, 60]) for (const [direction, sign] of [['left', -1], ['right', 1]]) {
    const app = createApp();
    app.click('start'); app.untilPhase('playing', { fps });
    assert.equal(app.game.controlStyle, 'strafe');
    const button = app.elements[direction];
    // The whole physical tap happens before the next animation frame.
    button.dispatch('pointerdown', { pointerId: 7 });
    button.dispatch('pointerup', { pointerId: 7 });
    button.dispatch('lostpointercapture', { pointerId: 7 });
    app.advance(1, fps);
    const distance = app.game.playerPosition.x * sign;
    assert.ok(distance > 20 && distance < 30, `${fps} FPS tap moved ${distance} world units`);
    assert.equal(app.game.playerHeading, 0, 'Touch moves the aircraft instead of changing its heading');
    assert.ok(app.game.playerPosition.y < 0, 'Automatic forward flight continues');
    const stoppedX = app.game.playerPosition.x;
    app.advance(1, fps);
    assert.equal(app.game.playerPosition.x, stoppedX, 'The aircraft keeps its new horizontal position');
    assert.equal(button.classes.has('held'), false);
    distances.push(distance);
  }
  assert.ok(Math.max(...distances) - Math.min(...distances) <= 105 / 60 + 1e-7,
    'A slow frame cannot amplify the tap beyond one physics step');
});

test('click-only and accessible arrow activation move the aircraft without pointer events', () => {
  for (const pointerEvents of [true, false]) {
    const app = createApp({ pointerEvents });
    app.click('start'); app.untilPhase('playing');
    app.elements.left.dispatch('click', { detail: 1 });
    app.advance(0.5);
    const leftX = app.game.playerPosition.x;
    assert.ok(leftX < -20);
    app.elements.right.dispatch('click', { detail: 0 });
    app.advance(0.5);
    assert.ok(app.game.playerPosition.x > leftX + 20);
    assert.equal(app.game.events.missileLaunches, 0, 'An arrow click never fires a missile');
  }
});

test('physical pointer and legacy touch taps are not repeated by compatibility clicks', () => {
  for (const pointerEvents of [true, false]) {
    const positions = [];
    for (const compatibilityClick of [false, true]) {
      const app = createApp({ pointerEvents });
      app.click('start'); app.untilPhase('playing');
      if (pointerEvents) {
        app.elements.right.dispatch('pointerdown', { pointerId: 9 });
        app.window.dispatch('pointerup', { pointerId: 9 });
      } else {
        app.elements.right.dispatch('touchstart', { changedTouches: [{ identifier: 9 }] });
        app.window.dispatch('touchend', { changedTouches: [{ identifier: 9 }] });
      }
      app.advance(0.1);
      if (compatibilityClick) {
        if (!pointerEvents) {
          app.elements.right.dispatch('mousedown', { button: 0 });
          app.window.dispatch('mouseup');
        }
        app.elements.right.dispatch('click', { detail: 1 });
      }
      app.advance(1);
      positions.push(app.game.playerPosition.x);
    }
    assert.equal(positions[0], positions[1], 'The compatibility click cannot lengthen a nudge');
  }
});

test('holding an arrow moves continuously and release stops without recentering', () => {
  const app = createApp();
  app.click('start'); app.untilPhase('playing');
  app.elements.right.dispatch('pointerdown', { pointerId: 4 });
  app.advance(0.8);
  const heldX = app.game.playerPosition.x;
  assert.ok(heldX > 75, 'Holding travels farther than one short tap');
  app.window.dispatch('pointerup', { pointerId: 4 });
  app.advance(1);
  assert.equal(app.game.playerPosition.x, heldX);
});

test('cancellation, pause and reversal clear pending arrow movement', () => {
  for (const ending of ['pointercancel', 'lostpointercapture']) {
    const app = createApp();
    app.click('start'); app.untilPhase('playing');
    app.elements.right.dispatch('pointerdown', { pointerId: 8 });
    app.elements.right.dispatch(ending, { pointerId: 8 });
    app.advance(0.5);
    assert.equal(app.game.playerPosition.x, 0);
  }
  for (const pause of ['pause', 'blur']) {
    const app = createApp();
    app.click('start'); app.untilPhase('playing');
    app.click('right');
    if (pause === 'pause') app.click('pause');
    else app.window.dispatch('blur');
    app.click('resume'); app.untilPhase('playing'); app.advance(0.5);
    assert.equal(app.game.playerPosition.x, 0, 'Pending movement cannot survive pause/resume');
  }
  const app = createApp();
  app.click('start'); app.untilPhase('playing');
  app.click('right'); app.click('left'); app.advance(1);
  assert.ok(app.game.playerPosition.x < -20, 'The newest direction replaces the old pending nudge');
});

test('denied tilt falls back to touch and ready tilt uses one animation chain', async () => {
  for (const sensor of ['denied', 'ready']) {
    const app = createApp({ sensor, width: 390, height: 844, fullscreen: 'resolve' });
    app.click('tiltMode'); app.click('start');
    await settlePermission();
    app.untilPhase('playing');
    assert.equal(app.elements.flightMode.textContent, sensor === 'ready' ? 'TILT' : 'TOUCH');
    assert.equal(app.maximumQueuedFrames, 1);
    assert.equal(app.queuedFrames, 1);
    assert.equal(app.fullscreenRequests, 0, 'Motion permission retains the takeoff gesture');
  }
});

test('a stale permission result cannot stop or overwrite the next calibration', async () => {
  const app = createApp({ sensor: 'deferred', width: 390, height: 844 });
  app.click('tiltMode'); app.click('start');
  assert.equal(app.phase, 'calibrating');
  app.click('cancelFlight'); app.click('start');
  const stopCount = app.stopCount;
  app.permissions[0](false);
  await settlePermission();
  assert.equal(app.phase, 'calibrating');
  assert.equal(app.stopCount, stopCount);
  assert.equal(app.queuedFrames, 0);
  app.permissions[1](true);
  await settlePermission();
  app.untilPhase('playing');
  assert.equal(app.elements.flightMode.textContent, 'TILT');
  assert.equal(app.maximumQueuedFrames, 1);
});

test('watch-sized viewers recover saved tilt to touch without touching the motion API', () => {
  const storage = new Map([['sw.watchLite.v1', JSON.stringify({ mode: 'tilt', best: { 'balanced:45': 800 } })]]);
  const app = createApp({ sensor: 'ready', storage });
  assert.equal(app.elements.app.dataset.touchOnly, 'true');
  assert.equal(app.elements.tiltMode.hidden, true);
  assert.equal(app.elements.tiltMode.disabled, true);
  assert.equal(app.elements.invertTiltRow.hidden, true);
  assert.equal(JSON.parse(storage.get('sw.watchLite.v1')).mode, 'touch');
  assert.equal(JSON.parse(storage.get('sw.watchLite.v1')).best['balanced:45'], 800);
  app.click('tiltMode'); // A stale/synthetic button event cannot bypass the guard.
  app.click('start');
  app.untilPhase('playing');
  assert.equal(app.elements.flightMode.textContent, 'TOUCH');
  app.click('pause'); app.click('resume'); app.untilPhase('playing');
  assert.equal(app.motionApiReads, 0);
  assert.equal(app.motionConstructions, 0);
  assert.equal(app.permissions.length, 0);
});

test('a Watch user agent stays touch-only even with an expanded layout viewport', () => {
  const app = createApp({ width: 980, height: 600, userAgent: 'Apple Watch watchOS', sensor: 'ready' });
  assert.equal(app.elements.tiltMode.hidden, true);
  app.click('start'); app.untilPhase('playing');
  assert.equal(app.elements.flightMode.textContent, 'TOUCH');
  assert.equal(app.motionApiReads, 0);
  assert.equal(app.motionConstructions, 0);
});

test('touch takeoff requests supported fullscreen from the gesture without claiming entry', async () => {
  for (const fullscreen of ['resolve', 'prefixed']) {
    const app = createApp({ fullscreen });
    assert.equal(app.fullscreenRequests, 0, 'Never requests fullscreen on page load');
    app.click('start');
    assert.equal(app.fullscreenRequests, 1, 'Requests before the gesture returns');
    assert.equal(app.document.fullscreenElement, undefined, 'A request alone is not a grant');
    app.click('start');
    assert.equal(app.fullscreenRequests, 1, 'Duplicate takeoff cannot request again');
    await settlePermission();
    app.untilPhase('playing');
  }
});

test('unsupported or rejected fullscreen never prevents touch play', async () => {
  for (const fullscreen of ['unsupported', 'throw', 'reject']) {
    const app = createApp({ fullscreen });
    app.click('start');
    await settlePermission();
    app.untilPhase('playing');
    app.advance(1);
    assert.ok(app.game.elapsedTime > 0);
    assert.equal(app.elements.flightMode.textContent, 'TOUCH');
  }
});

test('normal slow frames catch up, but a frame gap over two seconds pauses', () => {
  const app = createApp();
  app.click('start'); app.untilPhase('playing');
  const elapsed = app.game.elapsedTime;
  app.frame(0.25);
  assert.ok(Math.abs(app.game.elapsedTime - elapsed - 0.25) < 1e-7);
  const beforeGap = app.game.elapsedTime;
  app.frame(2.01);
  assert.equal(app.phase, 'paused');
  assert.equal(app.game.elapsedTime, beforeGap);
  assert.equal(app.queuedFrames, 0);
});
