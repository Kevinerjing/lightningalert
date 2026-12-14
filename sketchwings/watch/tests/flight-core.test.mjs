import test from 'node:test';
import assert from 'node:assert/strict';
import { FlightGame, PLANES, LIMITS, ROUND_DURATIONS } from '../flight-core.js';

const step = 1 / 60;
const advance = (game, seconds, steering = 0) => {
  for (let i = 0; i < Math.round(seconds / step); i += 1) game.update(step, steering);
};

function quietScene(game) {
  game.enemies = [];
  game.projectiles = [];
  game._spawnTimer = 1000;
  game._shotTimer = 1000;
}

function enemyAt(game, position, health = 36) {
  return { id: 9000, position: { ...position }, heading: 0, health, maxHealth: health,
    radius: 8, fireCharge: 0, isTelegraphing: false, speed: 0, fireTimer: 1000,
    warningRemaining: 0, pendingShotHeading: 0, strafePhase: 0 };
}

test('ready and finished states cannot advance or fire; only an explicit start begins a round', () => {
  const game = new FlightGame();
  assert.equal(game.phase, 'ready');
  assert.equal(game.update(0.1, 1), false);
  assert.equal(game.fireMissile(), false);
  game.start({ duration: 30 });
  quietScene(game);
  advance(game, 30);
  assert.equal(game.phase, 'finished');
  assert.equal(game.timeRemaining, 0);
  assert.equal(game.events.roundEnds, 1);
  const snapshot = JSON.stringify(game);
  advance(game, 5, 1);
  assert.equal(game.fireMissile(), false);
  assert.equal(JSON.stringify(game), snapshot);
});

test('pause freezes positions, time, spawns, cooldown, and event counters', () => {
  const game = new FlightGame().start({ seed: 4 });
  assert.equal(game.fireMissile(), true);
  advance(game, 0.2);
  game.setPaused(true);
  const snapshot = JSON.stringify(game);
  for (let i = 0; i < 100; i += 1) game.update(10, 1);
  assert.equal(game.fireMissile(), false);
  assert.equal(JSON.stringify(game), snapshot);
  game.setPaused(false);
  game.update(step, 0);
  assert.ok(game.elapsedTime > 0.2);
});

test('frame deltas are bounded and invalid values cannot corrupt state', () => {
  const game = new FlightGame().start();
  const snapshot = JSON.stringify(game);
  for (const delta of [NaN, Infinity, -Infinity, -1, 0]) game.update(delta, NaN);
  assert.equal(JSON.stringify(game), snapshot);
  game.update(300, 999);
  assert.ok(Math.abs(game.elapsedTime - 0.1) < 1e-8);
  assert.ok(Math.abs(game.playerHeading - PLANES.balanced.turnRate * 0.1) < 1e-8);
  assert.ok(Number.isFinite(game.playerPosition.x));
});

test('seed and input schedule reproduce exact gameplay, while different seeds vary enemies', () => {
  const a = new FlightGame().start({ seed: 123 });
  const b = new FlightGame().start({ seed: 123 });
  const different = new FlightGame().start({ seed: 124 });
  assert.notDeepEqual(a.enemies, different.enemies);
  for (let i = 0; i < 900; i += 1) {
    const steering = Math.sin(i / 90) * 0.6;
    if (i % 300 === 0) { a.fireMissile(); b.fireMissile(); }
    a.update(step, steering);
    b.update(step, steering);
  }
  assert.deepEqual(a, b);
});

test('fixed simulation steps give the same result at 30 and 60 render FPS', () => {
  const a = new FlightGame().start({ seed: 9 });
  const b = new FlightGame().start({ seed: 9 });
  for (let i = 0; i < 300; i += 1) {
    a.update(1 / 30, 0.15);
    b.update(1 / 60, 0.15);
    b.update(1 / 60, 0.15);
  }
  assert.deepEqual(a, b);
});

test('positive steering turns right; negative steering turns left', () => {
  const right = new FlightGame().start();
  const left = new FlightGame().start();
  quietScene(right);
  quietScene(left);
  advance(right, 0.5, 1);
  advance(left, 0.5, -1);
  assert.ok(right.playerHeading > 0 && right.playerPosition.x > 0);
  assert.ok(left.playerHeading < 0 && left.playerPosition.x < 0);
  assert.ok(Math.abs(right.playerPosition.x + left.playerPosition.x) < 1e-8);
  assert.ok(Math.abs(right.playerPosition.y - left.playerPosition.y) < 1e-8);
});

test('plane presets have deliberate HP/speed tradeoffs and supported round durations', () => {
  assert.ok(PLANES.light.maxHP < PLANES.balanced.maxHP);
  assert.ok(PLANES.balanced.maxHP < PLANES.heavy.maxHP);
  assert.ok(PLANES.light.speed > PLANES.balanced.speed);
  assert.ok(PLANES.balanced.speed > PLANES.heavy.speed);
  for (const duration of ROUND_DURATIONS) {
    const game = new FlightGame().start({ plane: 'heavy', duration });
    assert.equal(game.timeRemaining, duration);
    assert.equal(game.health, PLANES.heavy.maxHP);
  }
  assert.equal(new FlightGame().start({ duration: 1000 }).roundDuration, 60);
  assert.equal(new FlightGame().start({ duration: NaN }).roundDuration, 45);
  assert.equal(new FlightGame().start({ plane: '__proto__' }).planeID, 'balanced');
});

test('missile requires a forward lock, consumes cooldown once, and homes into a target', () => {
  const game = new FlightGame().start({ seed: 1 });
  quietScene(game);
  game.enemies = [enemyAt(game, { x: 22, y: -130 })];
  game._refreshLock();
  assert.equal(game.lockedTargetID, 9000);
  assert.equal(game.fireMissile(), true);
  assert.equal(game.fireMissile(), false);
  assert.equal(game.events.missileLaunches, 1);
  assert.equal(game.missileCooldown, game.missileReloadTime);
  advance(game, 1);
  assert.equal(game.kills, 1);
  assert.equal(game.events.enemiesDestroyed, 1);
  assert.equal(game.score, 100);
  assert.equal(game.enemies.length, 0);
  assert.ok(game.missileCooldown > 3);
  advance(game, 3.5);
  assert.ok(game.missileCooldown < 1e-8);
  assert.equal(game.fireMissile(), false, 'cooldown alone does not create a target lock');
});

test('missile does not lock onto an enemy behind the player', () => {
  const game = new FlightGame().start();
  quietScene(game);
  game.enemies = [enemyAt(game, { x: 0, y: 100 })];
  game._refreshLock();
  assert.equal(game.lockedTargetID, null);
  assert.equal(game.fireMissile(), false);
});

test('swept projectile collision hits targets crossed between simulation frames', () => {
  const game = new FlightGame().start();
  quietScene(game);
  game.enemies = [enemyAt(game, { x: 0, y: -30 }, 12)];
  game._addProjectile({ position: { x: 0, y: -10 }, heading: 0, kind: 'playerBullet',
    speed: 3000, damage: 12, remainingLifetime: 1 });
  game.update(step, 0);
  assert.equal(game.kills, 1);
  assert.equal(game.score, 100);
});

test('each destroyed enemy awards exactly 100 points regardless of weapon or hit count', () => {
  const cannon = new FlightGame().start();
  quietScene(cannon);
  const target = enemyAt(cannon, { x: 0, y: -100 }, 36);
  cannon.enemies = [target];
  for (let shot = 0; shot < 3; shot += 1) {
    cannon._addProjectile({ position: { ...target.position }, heading: 0, kind: 'playerBullet',
      speed: 0, damage: 12, remainingLifetime: 1 });
    cannon.update(step, 0);
    assert.equal(cannon.score, shot < 2 ? 0 : 100, 'partial damage cannot inflate the score');
  }

  const missile = new FlightGame().start();
  quietScene(missile);
  missile.enemies = [enemyAt(missile, { x: 0, y: -100 }, 36)];
  missile._refreshLock();
  assert.equal(missile.fireMissile(), true);
  advance(missile, 0.6);
  assert.equal(cannon.kills, 1);
  assert.equal(missile.kills, 1);
  assert.equal(cannon.score, 100);
  assert.equal(missile.score, 100);
});

test('simultaneous player hits trigger one damage event and brief invulnerability', () => {
  const game = new FlightGame().start();
  quietScene(game);
  for (let i = 0; i < 3; i += 1) {
    game._addProjectile({ position: { ...game.playerPosition }, heading: 0, kind: 'enemyBullet',
      speed: 0, damage: 10, remainingLifetime: 1 });
  }
  game.update(step, 0);
  assert.equal(game.health, PLANES.balanced.maxHP - 10);
  assert.equal(game.events.playerHits, 1);
  assert.ok(game.playerInvulnerability > 0.9);
  assert.equal(game.projectiles.length, 0);
  advance(game, 1);
  game._addProjectile({ position: { ...game.playerPosition }, heading: 0, kind: 'enemyBullet',
    speed: 0, damage: 1000, remainingLifetime: 1 });
  game.update(step, 0);
  assert.equal(game.health, 0);
  assert.equal(game.phase, 'finished');
  assert.equal(game.events.roundEnds, 1);
});

test('enemy shooting has a visible warning and captures aim before the bullet is fired', () => {
  const game = new FlightGame().start();
  quietScene(game);
  const enemy = enemyAt(game, { x: 0, y: -130 });
  enemy.heading = Math.PI;
  enemy.fireTimer = 0;
  game.enemies = [enemy];
  game.update(step, 0);
  assert.equal(enemy.isTelegraphing, true);
  assert.ok(enemy.fireCharge > 0);
  assert.equal(game.projectiles.length, 0);
  const aim = enemy.pendingShotHeading;
  advance(game, 0.3, 1);
  assert.equal(game.projectiles.length, 0);
  advance(game, 0.3, 1);
  const bullet = game.projectiles.find(projectile => projectile.kind === 'enemyBullet');
  assert.ok(bullet);
  assert.equal(bullet.heading, aim);
});

test('entity caps, finite coordinates, and HP bounds survive multiple complete rounds', () => {
  for (const seed of [0, 1, 92]) {
    const game = new FlightGame().start({ seed, duration: 60, plane: 'heavy' });
    for (let i = 0; i < 3600; i += 1) {
      if (i % 30 === 0) game.fireMissile();
      game.update(step, Math.sin(i / 80) * 0.8);
      assert.ok(game.enemies.length <= LIMITS.enemies);
      assert.ok(game.projectiles.length <= LIMITS.projectiles);
      assert.ok(game.effects.length <= LIMITS.effects);
      assert.ok(game.health >= 0 && game.health <= game.plane.maxHP);
      assert.equal(game.score, game.kills * 100);
      assert.ok(Number.isFinite(game.playerPosition.x) && Number.isFinite(game.playerPosition.y));
    }
    assert.equal(game.phase, 'finished');
    assert.equal(game.events.roundEnds, 1);
  }
});
