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
    warningRemaining: 0, pendingShotHeading: 0, strafePhase: 0,
    breakawayRemaining: 0, breakawayHeading: 0 };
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
  for (const controlStyle of ['turn', 'strafe']) {
    const a = new FlightGame().start({ seed: 9, controlStyle });
    const b = new FlightGame().start({ seed: 9, controlStyle });
    for (let i = 0; i < 300; i += 1) {
      a.update(1 / 30, 0.15);
      b.update(1 / 60, 0.15);
      b.update(1 / 60, 0.15);
    }
    assert.deepEqual(a, b);
  }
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

test('strafe input moves the aircraft sideways, and releasing holds x while flight continues upward', () => {
  const displacement = {};
  for (const plane of ['light', 'balanced', 'heavy']) {
    const right = new FlightGame().start({ plane, controlStyle: 'strafe' });
    const left = new FlightGame().start({ plane, controlStyle: 'strafe' });
    quietScene(right);
    quietScene(left);
    advance(right, 0.2, 1);
    advance(left, 0.2, -1);
    assert.equal(right.controlStyle, 'strafe');
    assert.equal(right.playerHeading, 0);
    assert.equal(left.playerHeading, 0);
    assert.ok(right.playerPosition.x > 15 && left.playerPosition.x < -15, 'A short hold makes a meaningful displacement');
    assert.ok(Math.abs(right.playerPosition.x + left.playerPosition.x) < 1e-8);
    assert.ok(Math.abs(right.playerPosition.y + PLANES[plane].speed * 0.2) < 1e-8);
    const heldX = right.playerPosition.x;
    const beforeY = right.playerPosition.y;
    advance(right, 0.5, 0);
    assert.equal(right.playerPosition.x, heldX, 'Release does not turn back or drift sideways');
    assert.ok(Math.abs(right.playerPosition.y - beforeY + PLANES[plane].speed * 0.5) < 1e-8);
    displacement[plane] = heldX;
  }
  assert.ok(Math.abs(displacement.balanced - 21) < 1e-8);
  assert.ok(displacement.light > displacement.balanced && displacement.balanced > displacement.heavy);
});

test('strafe bounds survive holding an arrow and resizing without moving the corridor center', () => {
  const game = new FlightGame().start({ controlStyle: 'strafe', lateralLimit: 40 });
  quietScene(game);
  advance(game, 1, 1);
  assert.equal(game.playerPosition.x, 40);
  assert.equal(game.lateralCenterX, 0);
  game.setLateralLimit(15);
  assert.equal(game.playerPosition.x, 15);
  assert.equal(game.lateralCenterX, 0);
  game.setLateralLimit(80);
  assert.equal(game.playerPosition.x, 15, 'A larger viewport does not teleport the pilot');
  advance(game, 2, -1);
  assert.equal(game.playerPosition.x, -80);
  for (const invalid of [NaN, Infinity, -Infinity, -1, '20', null]) {
    game.setLateralLimit(invalid);
    assert.equal(game.lateralLimit, 80);
    assert.equal(game.playerPosition.x, -80);
  }
  game.setLateralLimit(0);
  advance(game, 0.5, 1);
  assert.equal(game.playerPosition.x, 0);
  assert.equal(game.lateralCenterX, 0);
  assert.ok(Number.isFinite(game.playerPosition.y));
});

test('entering strafe anchors at the current position but repeated mode updates do not recenter', () => {
  const game = new FlightGame().start();
  quietScene(game);
  advance(game, 0.5, 1);
  const firstCenter = game.playerPosition.x;
  assert.ok(firstCenter > 0);
  game.setControlStyle('strafe', 60);
  assert.equal(game.lateralCenterX, firstCenter);
  assert.equal(game.playerHeading, 0);
  advance(game, 0.2, 1);
  const movedX = game.playerPosition.x;
  game.setControlStyle('strafe', 80);
  assert.equal(game.lateralCenterX, firstCenter);
  assert.equal(game.playerPosition.x, movedX);
  game.setControlStyle('strafe');
  assert.equal(game.lateralLimit, 80);
  assert.equal(game.lateralCenterX, firstCenter);
  game.setControlStyle('turn');
  advance(game, 0.5, -1);
  assert.ok(game.playerHeading < 0);
  const secondCenter = game.playerPosition.x;
  assert.notEqual(secondCenter, firstCenter);
  game.setControlStyle('strafe');
  assert.equal(game.lateralCenterX, secondCenter);
  assert.equal(game.playerPosition.x, secondCenter);
  assert.equal(game.playerHeading, 0);
});

test('paused strafe flights freeze their actual position and resume the same corridor', () => {
  const game = new FlightGame().start({ controlStyle: 'strafe', lateralLimit: 75 });
  quietScene(game);
  advance(game, 0.2, 1);
  game.setPaused(true);
  const paused = JSON.stringify(game);
  advance(game, 5, -1);
  assert.equal(JSON.stringify(game), paused);
  game.setPaused(false);
  advance(game, 0.2, -1);
  assert.ok(Math.abs(game.playerPosition.x) < 1e-8);
  assert.equal(game.lateralCenterX, 0);
  assert.equal(game.lateralLimit, 75);
  assert.ok(Math.abs(game.elapsedTime - 0.4) < 1e-8);
});

test('mode changes and lateral resizing refresh missile lock before another frame runs', () => {
  const turning = new FlightGame().start();
  quietScene(turning);
  turning.playerHeading = Math.PI / 2;
  turning.enemies = [enemyAt(turning, { x: 100, y: 0 })];
  turning._refreshLock();
  assert.equal(turning.canFireMissile, true);
  turning.setControlStyle('strafe');
  assert.equal(turning.playerHeading, 0);
  assert.equal(turning.lockedTargetID, null);
  assert.equal(turning.fireMissile(), false);

  const resized = new FlightGame().start({ controlStyle: 'strafe', lateralLimit: 100 });
  quietScene(resized);
  advance(resized, 0.8, 1);
  resized.enemies = [enemyAt(resized, { x: resized.playerPosition.x, y: resized.playerPosition.y - 50 })];
  resized._refreshLock();
  assert.equal(resized.canFireMissile, true);
  resized.setLateralLimit(5);
  assert.equal(resized.playerPosition.x, 5);
  assert.equal(resized.lockedTargetID, null);
  assert.equal(resized.fireMissile(), false);
});

test('bullets and missiles originate from the strafed world position', () => {
  const game = new FlightGame().start({ controlStyle: 'strafe' });
  quietScene(game);
  advance(game, 0.3, 1);
  assert.ok(game.playerPosition.x > 30);
  game.enemies = [enemyAt(game, { x: game.playerPosition.x, y: game.playerPosition.y - 150 })];
  game._refreshLock();
  assert.equal(game.fireMissile(), true);
  const missile = game.projectiles.find(projectile => projectile.kind === 'missile');
  assert.equal(missile.position.x, game.playerPosition.x);
  assert.equal(missile.position.y, game.playerPosition.y - 11);
  assert.equal(missile.heading, 0);
  game._shotTimer = 0;
  game.update(step, 0);
  const bullet = game.projectiles.find(projectile => projectile.kind === 'playerBullet');
  assert.ok(bullet);
  assert.equal(bullet.previousPosition.x, game.playerPosition.x);
  assert.equal(bullet.previousPosition.y, game.playerPosition.y - 10);
});

test('strafe collision checks use the moved aircraft rather than its original screen-center position', () => {
  const game = new FlightGame().start({ controlStyle: 'strafe' });
  quietScene(game);
  advance(game, 0.3, 1);
  game._addProjectile({ position: { x: 0, y: game.playerPosition.y }, heading: 0,
    kind: 'enemyBullet', speed: 0, damage: 10, remainingLifetime: 1 });
  game.update(step, 0);
  assert.equal(game.health, game.plane.maxHP, 'The original lane is now empty');
  game._addProjectile({ position: { ...game.playerPosition }, heading: 0,
    kind: 'enemyBullet', speed: 0, damage: 10, remainingLifetime: 1 });
  game.update(step, 0);
  assert.equal(game.health, game.plane.maxHP - 10, 'The actual moved position can still be hit');
});

test('strafe reinforcements stay inside the fixed lateral corridor even at its edges', () => {
  for (const edge of [-1, 1]) for (let seed = 0; seed < 20; seed += 1) {
    const game = new FlightGame().start({ seed, controlStyle: 'strafe', lateralLimit: 65 });
    quietScene(game);
    game.playerPosition.x = edge * game.lateralLimit;
    assert.equal(game._spawnEnemy(false), true);
    game._spawnEnemy(false);
    for (const enemy of game.enemies) {
      assert.ok(enemy.position.x >= game.lateralCenterX - game.lateralLimit);
      assert.ok(enemy.position.x <= game.lateralCenterX + game.lateralLimit);
      assert.ok(enemy.position.y < game.playerPosition.y);
    }
    if (game.enemies.length === 2) {
      assert.ok(Math.hypot(game.enemies[0].position.x - game.enemies[1].position.x,
        game.enemies[0].position.y - game.enemies[1].position.y) >= 70);
    }
  }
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

test('takeoff has one opponent and no reinforcement arrives during the first six seconds', () => {
  for (const seed of [1, 42, 99]) {
    const game = new FlightGame().start({ seed });
    // Keep the opening opponent alive so this observes the real spawn cadence.
    game._shotTimer = 1000;
    game.playerInvulnerability = 1000;
    assert.equal(game.enemies.length, 1);
    const firstID = game.enemies[0].id;
    advance(game, 5.95);
    assert.deepEqual(game.enemies.map(enemy => enemy.id), [firstID]);
    advance(game, 0.1);
    assert.equal(game.enemies.length, 2);
    assert.ok(game.enemies.some(enemy => enemy.id === firstID));
  }
});

test('the two-opponent cap holds over a full round and empty slots refill five seconds apart', () => {
  for (const seed of [0, 7, 42]) {
    const game = new FlightGame().start({ seed, duration: 60 });
    game._shotTimer = 1000;
    game.playerInvulnerability = 1000;
    const seen = new Set(game.enemies.map(enemy => enemy.id));
    const arrivals = [];
    let maximum = 1;
    for (let frame = 0; frame < 3600; frame += 1) {
      if (frame === 24 * 60) {
        // Clear a full arena after it has skipped several reinforcement slots.
        // Destroying opponents must not release a banked wave.
        while (game.enemies.length) game._damageEnemy(0, 1000);
      }
      game.update(step, Math.sin(frame / 90) * 0.7);
      maximum = Math.max(maximum, game.enemies.length);
      assert.ok(game.enemies.length <= 2, 'A tiny screen never receives a crowd');
      for (const enemy of game.enemies) if (!seen.has(enemy.id)) {
        seen.add(enemy.id);
        arrivals.push(game.elapsedTime);
      }
    }
    assert.equal(game.phase, 'finished');
    assert.equal(maximum, 2);
    assert.ok(arrivals[0] >= 6 - 1e-7);
    assert.ok(arrivals.filter(time => time > 24).length >= 2, 'Both vacant slots eventually refill');
    for (let i = 1; i < arrivals.length; i += 1) {
      assert.ok(arrivals[i] - arrivals[i - 1] >= 5 - 1e-7, 'No rapid back-to-back replacements');
    }
  }
});

test('reinforcements keep space from the aircraft already in their approach corridor', () => {
  for (let seed = 0; seed < 20; seed += 1) {
    const game = new FlightGame().start({ seed });
    const existing = enemyAt(game, { x: 0, y: -215 });
    game.enemies = [existing];
    game._spawnEnemy(false);
    assert.equal(game.enemies.length, 2);
    const newcomer = game.enemies[1];
    assert.ok(Math.hypot(newcomer.position.x - existing.position.x,
      newcomer.position.y - existing.position.y) >= 70);
    assert.ok(newcomer.speed >= 14 && newcomer.speed <= 20);
  }
});

test('head-on opponents break away before overlap, including against the fast Dart', () => {
  for (const plane of ['light', 'balanced', 'heavy']) for (const seed of [0, 1, 9, 42, 66]) {
    const game = new FlightGame().start({ plane, seed, duration: 30 });
    game._shotTimer = 1000;
    game._spawnTimer = 1000;
    const enemy = game.enemies[0];
    enemy.fireTimer = 1000;
    let closest = Infinity;
    let breakawayStarted = false;
    for (let frame = 0; frame < 12 * 60; frame += 1) {
      game.update(step, 0);
      if (!game.enemies.includes(enemy)) break;
      const distance = Math.hypot(enemy.position.x - game.playerPosition.x,
        enemy.position.y - game.playerPosition.y);
      closest = Math.min(closest, distance);
      if (enemy.breakawayRemaining > 0) breakawayStarted = true;
    }
    assert.equal(breakawayStarted, true);
    assert.ok(closest > game.playerRadius + enemy.radius,
      `${plane}, seed ${seed}: closest separation ${closest}`);
    assert.equal(game.health, game.plane.maxHP, 'An unsteered fly-by does not become a ram');
    assert.ok(!game.enemies.includes(enemy) || Math.hypot(enemy.position.x - game.playerPosition.x,
      enemy.position.y - game.playerPosition.y) > 220, 'A slow opponent cannot stick to a departing pilot');
  }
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
  advance(game, 0.6, 1);
  assert.equal(game.projectiles.length, 0);
  advance(game, 0.35, 1);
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
