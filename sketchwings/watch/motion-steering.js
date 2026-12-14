// Optional browser tilt input. A constructor's presence is not proof that a
// watch's web view will deliver sensor data. Touch controls remain the fallback.
const RAD = Math.PI / 180;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const finite = value => typeof value === 'number' && Number.isFinite(value);

function normalize(q) {
  if (!Array.isArray(q) || q.length !== 4 || !q.every(finite)) return null;
  const scale = Math.max(...q.map(Math.abs));
  if (scale < 1e-12) return null;
  const scaled = q.map(value => value / scale);
  const length = Math.hypot(...scaled);
  return scaled.map(value => value / length);
}

function multiply(a, b) {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz
  ];
}

function relative(current, neutral) {
  const a = normalize(neutral), b = normalize(current);
  if (!a || !b) return null;
  return normalize(multiply([-a[0], -a[1], -a[2], a[3]], b));
}

function angularDistance(a, b) {
  a = normalize(a); b = normalize(b);
  if (!a || !b) return Infinity;
  const dot = a.reduce((sum, value, index) => sum + value * b[index], 0);
  return 2 * Math.acos(clamp(Math.abs(dot), 0, 1));
}

function average(samples) {
  if (!samples.length) return null;
  const anchor = normalize(samples[0]);
  if (!anchor) return null;
  const sum = [0, 0, 0, 0];
  for (const sample of samples) {
    const q = normalize(sample);
    if (!q) return null;
    // q and -q describe the same orientation; align before averaging.
    const sign = q.reduce((dot, value, i) => dot + value * anchor[i], 0) < 0 ? -1 : 1;
    q.forEach((value, i) => { sum[i] += sign * value; });
  }
  return normalize(sum);
}

function fromOrientation(alpha, beta, gamma) {
  if (!finite(beta) || !finite(gamma) || Math.abs(beta) > 180.01 || Math.abs(gamma) > 90.01) return null;
  // Device Orientation uses intrinsic Z-X'-Y'' rotations. Some browsers omit
  // heading; tilt can still operate with alpha=0. No compass access is requested.
  const a = (finite(alpha) ? alpha % 360 : 0) * RAD / 2;
  const b = beta * RAD / 2, g = gamma * RAD / 2;
  return normalize(multiply(multiply(
    [0, 0, Math.sin(a), Math.cos(a)],
    [Math.sin(b), 0, 0, Math.cos(b)]
  ), [0, Math.sin(g), 0, Math.cos(g)]));
}

function screenTilt(q, screenAngle = 0) {
  q = normalize(q);
  if (!q || !finite(screenAngle)) return null;
  // The screen's vertical axis is y in portrait, rotated in the device plane
  // when the browser changes screen orientation. No wrist/Crown API is assumed.
  const angle = screenAngle * RAD;
  const axis = [-Math.sin(angle), Math.cos(angle), 0];
  const sign = q[3] < 0 ? -1 : 1;
  const projected = sign * (q[0] * axis[0] + q[1] * axis[1]);
  const w = sign * q[3];
  if (Math.hypot(projected, w) < 1e-8) return null;
  return 2 * Math.atan2(projected, w);
}

function command(tilt, deadZone = 3 * RAD, fullTilt = 15 * RAD) {
  if (![tilt, deadZone, fullTilt].every(finite) || deadZone < 0 || fullTilt <= deadZone) return 0;
  const amount = clamp((Math.abs(tilt) - deadZone) / (fullTilt - deadZone), 0, 1);
  return Math.sign(tilt) * amount;
}

function lowPass(previous, target, dt, seconds = 0.08) {
  if (!finite(target) || !finite(seconds) || seconds < 0) return 0;
  previous = finite(previous) ? clamp(previous, -1, 1) : 0;
  target = clamp(target, -1, 1);
  if (!finite(dt) || dt <= 0) return previous;
  if (seconds === 0) return target;
  return clamp(previous + (target - previous) * -Math.expm1(-dt / seconds), -1, 1);
}

// Exported for hardware-independent numerical tests; no browser globals needed.
export const tiltMath = Object.freeze({ normalize, multiply, relative, angularDistance, average, fromOrientation, screenTilt, command, lowPass });

export class WebTiltController {
  static isSupported(environment = globalThis) {
    return environment.isSecureContext !== false && Boolean(environment.DeviceOrientationEvent) && typeof environment.addEventListener === 'function';
  }

  constructor({ environment = globalThis, now, deadZoneDegrees = 3, fullTiltDegrees = 15, smoothingSeconds = 0.08 } = {}) {
    this.status = 'idle';
    this.reason = '';
    this.progress = 0;
    this.steering = 0;
    this.invertControl = false;
    this._environment = environment;
    this._now = now || (() => (environment.performance?.now?.() ?? Date.now()) / 1000);
    this._deadZone = deadZoneDegrees * RAD;
    this._fullTilt = fullTiltDegrees * RAD;
    this._smoothing = smoothingSeconds;
    this._generation = 0;
    this._running = false;
    this._awaitingPermission = false;
    this._onOrientation = event => this._receive(event);
    this._clearSamples();
  }

  // Invoke directly in a user click/tap, before awaiting anything else.
  // true means permission/listeners are ready, not that sensors are confirmed.
  async enable() {
    this.stop();
    const generation = this._generation;
    const environment = this._environment;
    if (!WebTiltController.isSupported(environment)) {
      return this._fail(environment.isSecureContext === false ? 'Tilt needs a secure HTTPS page. Use touch controls.' : 'Tilt is unavailable in this browser. Use touch controls.');
    }
    if (![this._deadZone, this._fullTilt, this._smoothing].every(finite) || this._deadZone < 0 || this._fullTilt <= this._deadZone || this._smoothing < 0) {
      return this._fail('Tilt settings are invalid. Use touch controls.');
    }
    this.status = 'calibrating';
    this.reason = 'Waiting for motion access…';
    this._awaitingPermission = true;
    try {
      const api = environment.DeviceOrientationEvent;
      if (typeof api.requestPermission === 'function') {
        // Calling now preserves the click's activation; do not defer this call.
        const result = await api.requestPermission();
        if (generation !== this._generation) return false;
        if (result !== 'granted') return this._fail('Motion access was not granted. Use touch controls.');
      }
      if (generation !== this._generation) return false;
      this._awaitingPermission = false;
      this._running = true;
      environment.addEventListener('deviceorientation', this._onOrientation, { passive: true });
      this._beginCalibration();
      return true;
    } catch {
      if (generation !== this._generation) return false;
      return this._fail('Motion access could not start. Use touch controls.');
    }
  }

  recenter() {
    // Also cancels a pending permission request; it must not later attach input.
    ++this._generation;
    this._awaitingPermission = false;
    if (this._running) this._beginCalibration();
    else this.stop();
  }

  stop() {
    ++this._generation;
    this._detach();
    this._clearSamples();
    this.status = 'idle';
    this.reason = '';
    this.progress = 0;
    this.steering = 0;
  }

  update(dt) {
    if (!this._running || this._awaitingPermission) return 0;
    const now = this._now();
    if (!finite(now)) { this._fail('Tilt timing is unavailable. Use touch controls.'); return 0; }
    if (!this._sample) {
      if (now - this._started >= 3) this._fail('No motion data arrived. Use touch controls.');
      return 0;
    }
    if (now - this._sample.receivedAt > 0.5 || now < this._sample.receivedAt) {
      this._fail('Motion data stopped. Recalibrate or use touch controls.');
      return 0;
    }
    if (this.status === 'calibrating' && now - this._started >= 6) {
      this._fail('Calibration timed out. Hold still and retry, or use touch controls.');
      return 0;
    }
    if (this._sample.sequence !== this._processedSequence) {
      this._processedSequence = this._sample.sequence;
      if (this.status === 'ready') {
        const orientation = relative(this._sample.q, this._neutral);
        const tilt = orientation && screenTilt(orientation, this._screenAngle);
        if (tilt === null || !finite(tilt)) {
          this._fail('Tilt position is unreadable. Recalibrate or use touch controls.');
          return 0;
        }
        this._target = command(tilt, this._deadZone, this._fullTilt);
      }
    }
    if (this.status !== 'ready') return 0;
    const target = this._target * (this.invertControl ? -1 : 1);
    this.steering = lowPass(this.steering, target, Math.min(dt, 0.1), this._smoothing);
    return this.steering;
  }

  _angle() {
    const value = this._environment.screen?.orientation?.angle ?? this._environment.orientation ?? 0;
    return finite(value) ? ((value % 360) + 360) % 360 : 0;
  }

  _receive(event) {
    if (!this._running) return;
    const q = fromOrientation(event.alpha, event.beta, event.gamma);
    const receivedAt = this._now();
    if (!q || !finite(receivedAt)) return;
    if (this._angle() !== this._screenAngle) this._beginCalibration();
    this._sample = { q, receivedAt, sequence: ++this._sequence };
    // Measure stillness from sensor arrivals, not animation frames. A slow
    // renderer must not turn a continuous sensor stream into apparent gaps.
    if (this.status === 'calibrating') this._calibrate(this._sample);
  }

  _beginCalibration() {
    this._clearSamples();
    this._started = this._now();
    this._screenAngle = this._angle();
    this.status = 'calibrating';
    this.reason = 'Hold your wrist comfortably still…';
    this.progress = 0;
    this.steering = 0;
  }

  _calibrate(sample) {
    const unstable = !this._anchor || angularDistance(this._anchor, sample.q) > 2.5 * RAD || sample.receivedAt - this._stableLast > 0.2;
    if (unstable) {
      this._anchor = sample.q.slice();
      this._stableStarted = sample.receivedAt;
      this._calibrationSamples = [];
      this.progress = 0;
    }
    this._stableLast = sample.receivedAt;
    this._calibrationSamples.push(sample.q.slice());
    this.progress = clamp((sample.receivedAt - this._stableStarted) / 0.55, 0, 1);
    if (this.progress >= 1 && this._calibrationSamples.length >= 8) {
      this._neutral = average(this._calibrationSamples);
      if (!this._neutral) { this._fail('Calibration failed. Use touch controls.'); return; }
      this.status = 'ready';
      this.reason = '';
      this._target = 0;
    }
  }

  _clearSamples() {
    this._sample = this._neutral = this._anchor = null;
    this._calibrationSamples = [];
    this._sequence = this._processedSequence = 0;
    this._started = this._stableStarted = this._stableLast = 0;
    this._target = 0;
  }

  _detach() {
    this._environment.removeEventListener?.('deviceorientation', this._onOrientation);
    this._running = false;
    this._awaitingPermission = false;
  }

  _fail(reason) {
    ++this._generation;
    this._detach();
    this._clearSamples();
    this.status = 'failed';
    this.reason = reason;
    this.progress = 0;
    this.steering = 0;
    return false;
  }
}
