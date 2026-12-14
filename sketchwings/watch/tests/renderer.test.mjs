import test from 'node:test';
import assert from 'node:assert/strict';
import { drawFlight, getFlightLayout } from '../renderer.js';

const PLAYER = '#79f2d5';
const ENEMY = '#ff856d';
const BULLET = '#b0fff1';
const MISSILE = '#ffcc8c';
const SIGHT = 'rgba(121,242,213,.25)';
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8,
  `${actual} should be near ${expected}`);

// Record final canvas coordinates, including nested transforms, rather than
// assuming a particular camera implementation. Decorative curves are ignored.
function canvasRecorder() {
  const stack = [];
  return {
    matrix: [1, 0, 0, 1, 0, 0], paths: [], path: [],
    save() {
      stack.push({ matrix: [...this.matrix], fillStyle: this.fillStyle,
        strokeStyle: this.strokeStyle, lineWidth: this.lineWidth,
        globalAlpha: this.globalAlpha, lineCap: this.lineCap });
    },
    restore() { Object.assign(this, stack.pop()); },
    translate(x, y) {
      const [a, b, c, d, e, f] = this.matrix;
      this.matrix = [a, b, c, d, a * x + c * y + e, b * x + d * y + f];
    },
    scale(x, y) {
      const [a, b, c, d, e, f] = this.matrix;
      this.matrix = [a * x, b * x, c * y, d * y, e, f];
    },
    rotate(angle) {
      const [a, b, c, d, e, f] = this.matrix;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      this.matrix = [a * cos + c * sin, b * cos + d * sin,
        c * cos - a * sin, d * cos - b * sin, e, f];
    },
    point(x, y) {
      const [a, b, c, d, e, f] = this.matrix;
      return [a * x + c * y + e, b * x + d * y + f];
    },
    beginPath() { this.path = []; },
    moveTo(x, y) { this.path.push(this.point(x, y)); },
    lineTo(x, y) { this.path.push(this.point(x, y)); },
    closePath() {},
    fill() { this.record('fill', this.fillStyle); },
    stroke() { this.record('stroke', this.strokeStyle); },
    record(kind, color) {
      this.paths.push({ kind, color, points: [...this.path], origin: this.point(0, 0) });
    },
    createLinearGradient() { return { addColorStop() {} }; },
    clearRect() {}, fillRect() {}, strokeRect() {}, setLineDash() {},
    ellipse() {}, arc() {}
  };
}

function scene(overrides = {}) {
  return {
    controlStyle: 'strafe', lateralCenterX: 120,
    playerPosition: { x: 120, y: -300 }, playerHeading: 0,
    elapsedTime: 1, playerInvulnerability: 0,
    health: 100, plane: { maxHP: 100 }, planeID: 'balanced',
    enemies: [], projectiles: [], effects: [], lockedTargetID: null,
    ...overrides
  };
}

function render(game, size = { width: 184, height: 224 }, options = {}) {
  const ctx = canvasRecorder();
  drawFlight(ctx, game, size, options);
  return ctx.paths;
}

const body = paths => paths.find(path => path.kind === 'fill' && path.color === PLAYER);
const stroke = (paths, color) => paths.find(path => path.kind === 'stroke' && path.color === color);

test('touch moves the aircraft and sight across the screen and keeps the lane after release', () => {
  const game = scene();
  const centered = render(game);
  game.playerPosition.x += 70;
  const right = render(game, undefined, { steering: 1 });
  const released = render(game, undefined, { steering: 0, reducedMotion: true });
  assert.ok(body(right).origin[0] > body(centered).origin[0] + 35,
    'Touch input must visibly move the entire aircraft, not only bank its nose');
  near(body(right).origin[0], body(released).origin[0]);
  near(body(right).origin[1], body(centered).origin[1]);
  for (const frame of [centered, right, released]) {
    near(stroke(frame, SIGHT).points[2][0], body(frame).origin[0]);
  }
  game.playerPosition.x -= 140;
  const left = render(game, undefined, { steering: -1 });
  assert.ok(body(left).origin[0] < body(centered).origin[0] - 35);
  near(body(centered).origin[0] - body(left).origin[0],
    body(right).origin[0] - body(centered).origin[0]);
});

test('enemies, old shots and new shots share one fixed horizontal world camera', () => {
  const game = scene({
    enemies: [{ id: 1, position: { x: 150, y: -400 }, heading: 0 }],
    projectiles: [{ kind: 'playerBullet', position: { x: 120, y: -340 }, heading: 0 }]
  });
  const before = render(game);
  near(stroke(before, BULLET).points[0][0], body(before).origin[0]);
  game.playerPosition.x += 60;
  game.projectiles.push({ kind: 'missile', position: { x: 180, y: -320 }, heading: 0 });
  const after = render(game);
  const enemy = paths => paths.find(path => path.kind === 'fill' && path.color === ENEMY);
  near(enemy(after).origin[0], enemy(before).origin[0]);
  near(stroke(after, BULLET).points[0][0], stroke(before, BULLET).points[0][0]);
  near(stroke(after, MISSILE).points[0][0], body(after).origin[0]);
  assert.ok(stroke(after, MISSILE).points[0][1] < body(after).origin[1]);
  assert.ok(body(after).origin[0] > stroke(after, BULLET).points[0][0]);

  game.playerPosition.y -= 60;
  const forward = render(game);
  near(body(forward).origin[1], body(after).origin[1]);
  near(enemy(forward).origin[1] - enemy(after).origin[1],
    60 * getFlightLayout({ width: 184, height: 224 }).scale);
  near(stroke(forward, BULLET).points[0][1] - stroke(after, BULLET).points[0][1],
    enemy(forward).origin[1] - enemy(after).origin[1]);
});

test('shared lateral bounds keep the heavy aircraft, bank and shadow inside watch viewports', () => {
  const sizes = [[162, 160], [162, 197], [184, 190], [184, 224], [205, 251], [390, 844]];
  for (const [width, height] of sizes) {
    const size = { width, height };
    const layout = getFlightLayout(size);
    assert.ok(Number.isFinite(layout.lateralLimit) && layout.lateralLimit > 0);
    for (const side of [-1, 1]) for (const steering of [-1, -.5, 0, .5, 1]) {
      const game = scene({ planeID: 'heavy',
        playerPosition: { x: 120 + side * layout.lateralLimit, y: -300 } });
      const paths = render(game, size, { steering });
      const aircraft = paths.filter(path => path.kind === 'fill' && path.points.length);
      const points = aircraft.flatMap(path => path.points);
      assert.ok(points.every(([x]) => x >= 3 && x <= width - 3),
        `${width}×${height}: the complete banked aircraft and shadow must remain visible`);
      assert.ok(points.every(([, y]) => y > 32 && y < height - 46),
        `${width}×${height}: aircraft must clear both the HUD and bottom controls`);
      const aircraftX = body(paths).origin[0];
      assert.ok(side < 0 ? aircraftX < width * .15 : aircraftX > width * .85,
        'The bounds should allow movement across most of the playable width');
    }
  }
});

test('turn mode retains a centered rotating camera for phone tilt', () => {
  const game = scene({ controlStyle: 'turn', playerHeading: Math.PI / 2,
    playerPosition: { x: 180, y: -300 },
    projectiles: [{ kind: 'playerBullet', position: { x: 220, y: -300 }, heading: Math.PI / 2 }]
  });
  const before = render(game);
  near(body(before).origin[0], 92);
  near(stroke(before, BULLET).points[0][0], body(before).origin[0]);
  assert.ok(stroke(before, BULLET).points[0][1] < body(before).origin[1]);
  game.playerPosition.x += 90;
  game.projectiles[0].position.x += 90;
  const after = render(game);
  near(body(after).origin[0], body(before).origin[0]);
  near(stroke(after, BULLET).points[0][0], stroke(before, BULLET).points[0][0]);
  near(stroke(after, BULLET).points[0][1], stroke(before, BULLET).points[0][1]);
});
