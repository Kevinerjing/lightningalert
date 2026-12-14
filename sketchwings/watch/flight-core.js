/**
 * Small, deterministic dogfight simulation. No DOM, canvas, timers, or dependencies.
 * Distances are world units. Heading 0 is up; positive headings turn clockwise.
 * Call update only while active, or use setPaused(true) to freeze every game clock.
 */
export const PLANES = Object.freeze({
  light: Object.freeze({ id: 'light', title: 'Light', maxHP: 70, speed: 68, turnRate: 2.45 }),
  balanced: Object.freeze({ id: 'balanced', title: 'Balanced', maxHP: 100, speed: 55, turnRate: 2.15 }),
  heavy: Object.freeze({ id: 'heavy', title: 'Heavy', maxHP: 140, speed: 44, turnRate: 1.9 })
});

export const LIMITS = Object.freeze({ enemies: 6, projectiles: 64, effects: 40 });
export const ROUND_DURATIONS = Object.freeze([30, 45, 60]);
const STEP = 1 / 60;
const EPSILON = 1e-9;
const TAU = Math.PI * 2;
const MAX_DELTA = 0.1;
const MISSILE_RELOAD = 4.5;
const TELEGRAPH_TIME = 0.55;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const forward = heading => ({ x: Math.sin(heading), y: -Math.cos(heading) });
const distanceSquared = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const wrapAngle = angle => ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
const headingTo = (from, to) => Math.atan2(to.x - from.x, -(to.y - from.y));
const turnToward = (current, target, amount) => wrapAngle(current + clamp(wrapAngle(target - current), -amount, amount));

function segmentHit(from, to, point, radius) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const fraction = lengthSquared > 0
    ? clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared, 0, 1)
    : 0;
  const x = from.x + dx * fraction - point.x;
  const y = from.y + dy * fraction - point.y;
  return x * x + y * y <= radius * radius ? fraction : null;
}

export class FlightGame {
  constructor() {
    this.phase = 'ready';
    this.isPaused = false;
    this.planeID = 'balanced';
    this.plane = PLANES.balanced;
    this.roundDuration = 45;
    this.elapsedTime = 0;
    this.playerPosition = { x: 0, y: 0 };
    this.playerHeading = 0;
    this.playerRadius = 7;
    this.health = this.plane.maxHP;
    this.score = 0;
    this.kills = 0;
    this.enemies = [];
    this.projectiles = [];
    this.effects = [];
    this.lockedTargetID = null;
    this.missileCooldown = 0;
    this.playerInvulnerability = 0;
    this.events = { playerHits: 0, enemiesDestroyed: 0, missileLaunches: 0, roundEnds: 0 };
    this._accumulator = 0;
    this._shotTimer = 0.12;
    this._spawnTimer = 1.8;
    this._rngState = 42;
    this._nextID = 1;
  }

  get timeRemaining() { return Math.max(0, this.roundDuration - this.elapsedTime); }
  get missileReloadTime() { return MISSILE_RELOAD; }
  get canFireMissile() {
    return this.phase === 'playing' && !this.isPaused && this.missileCooldown <= EPSILON &&
      this.enemies.some(enemy => enemy.id === this.lockedTargetID);
  }

  start({ plane = 'balanced', duration = 45, seed = 42 } = {}) {
    const fresh = new FlightGame();
    Object.assign(this, fresh);
    this.phase = 'playing';
    this.planeID = Object.prototype.hasOwnProperty.call(PLANES, plane) ? plane : 'balanced';
    this.plane = PLANES[this.planeID];
    this.health = this.plane.maxHP;
    const requested = Number.isFinite(duration) ? duration : 45;
    this.roundDuration = ROUND_DURATIONS.reduce((best, value) =>
      Math.abs(value - requested) < Math.abs(best - requested) ? value : best, 45);
    this._rngState = Number.isFinite(seed) ? seed >>> 0 : 42;
    this._spawnEnemy(true);
    this._spawnEnemy(false);
    this._refreshLock();
    return this;
  }

  setPaused(paused) {
    this.isPaused = Boolean(paused);
    // A fractional render frame must not leak across a pause/resume boundary.
    this._accumulator = 0;
  }

  update(deltaTime, steering = 0) {
    if (this.phase !== 'playing' || this.isPaused || !Number.isFinite(deltaTime) || deltaTime <= 0) return false;
    const input = Number.isFinite(steering) ? clamp(steering, -1, 1) : 0;
    this._accumulator += Math.min(deltaTime, MAX_DELTA);
    let advanced = false;
    while (this._accumulator + EPSILON >= STEP && this.phase === 'playing') {
      this._accumulator = Math.max(0, this._accumulator - STEP);
      this._step(STEP, input);
      advanced = true;
    }
    return advanced;
  }

  fireMissile() {
    if (!this.canFireMissile) return false;
    const direction = forward(this.playerHeading);
    this._addProjectile({
      position: { x: this.playerPosition.x + direction.x * 11, y: this.playerPosition.y + direction.y * 11 },
      heading: this.playerHeading, kind: 'missile', speed: 225,
      damage: 48, remainingLifetime: 2.8, targetID: this.lockedTargetID
    });
    this.missileCooldown = MISSILE_RELOAD;
    this.events.missileLaunches += 1;
    this._effect(this.playerPosition, 'muzzle', 0.14, 5);
    return true;
  }

  _random() {
    this._rngState = (this._rngState + 0x6D2B79F5) >>> 0;
    let value = this._rngState;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  _step(dt, steering) {
    this.elapsedTime = Math.min(this.roundDuration, this.elapsedTime + dt);
    if (this.timeRemaining <= EPSILON) {
      this.elapsedTime = this.roundDuration;
      this._finish();
      return;
    }
    this.missileCooldown = Math.max(0, this.missileCooldown - dt);
    this.playerInvulnerability = Math.max(0, this.playerInvulnerability - dt);
    for (const effect of this.effects) {
      effect.age += dt;
      effect.progress = clamp(effect.age / effect.duration, 0, 1);
    }
    this.effects = this.effects.filter(effect => effect.age < effect.duration);
    this.playerHeading = wrapAngle(this.playerHeading + steering * this.plane.turnRate * dt);
    const direction = forward(this.playerHeading);
    this.playerPosition.x += direction.x * this.plane.speed * dt;
    this.playerPosition.y += direction.y * this.plane.speed * dt;

    this._spawnTimer -= dt;
    if (this._spawnTimer <= 0) {
      if (this.enemies.length < LIMITS.enemies) this._spawnEnemy(false);
      this._spawnTimer += Math.max(1.2, 1.9 - this.elapsedTime / 100);
    }
    this._updateEnemies(dt);
    this._refreshLock();
    this._shotTimer -= dt;
    if (this._shotTimer <= 0) {
      this._shotTimer += 0.22;
      this._autoFire();
    }
    this._updateProjectiles(dt);
    this._checkPlaneCollisions();
    this._refreshLock();
    if (this.health <= 0) this._finish();
  }

  _spawnEnemy(centered) {
    if (this.enemies.length >= LIMITS.enemies) return;
    const angle = this.playerHeading + (centered ? 0 : (this._random() - 0.5) * 1.1);
    const direction = forward(angle);
    const range = centered ? 180 : 155 + this._random() * 85;
    const position = { x: this.playerPosition.x + direction.x * range, y: this.playerPosition.y + direction.y * range };
    const maxHealth = 32 + Math.floor(this._random() * 13);
    this.enemies.push({
      id: this._nextID++, position, heading: headingTo(position, this.playerPosition),
      health: maxHealth, maxHealth, radius: 8, fireCharge: 0, isTelegraphing: false,
      speed: 26 + this._random() * 10, fireTimer: 1.3 + this._random() * 1.1,
      warningRemaining: 0, pendingShotHeading: 0, strafePhase: this._random() * TAU
    });
  }

  _updateEnemies(dt) {
    for (const enemy of this.enemies) {
      const distance = Math.sqrt(distanceSquared(enemy.position, this.playerPosition));
      let target = this.playerPosition;
      if (distance < 48) {
        const ahead = forward(this.playerHeading);
        const side = enemy.id % 2 === 0 ? 1 : -1;
        target = { x: this.playerPosition.x + ahead.x * 55 + Math.cos(this.playerHeading) * side * 42,
          y: this.playerPosition.y + ahead.y * 55 + Math.sin(this.playerHeading) * side * 42 };
      }
      const desired = headingTo(enemy.position, target) + Math.sin(this.elapsedTime * 1.3 + enemy.strafePhase) * 0.07;
      enemy.heading = turnToward(enemy.heading, desired, 1.7 * dt);
      const direction = forward(enemy.heading);
      enemy.position.x += direction.x * enemy.speed * dt;
      enemy.position.y += direction.y * enemy.speed * dt;
      if (enemy.warningRemaining > 0) {
        enemy.warningRemaining = Math.max(0, enemy.warningRemaining - dt);
        enemy.fireCharge = 1 - enemy.warningRemaining / TELEGRAPH_TIME;
        enemy.isTelegraphing = true;
        if (enemy.warningRemaining <= EPSILON) {
          this._addProjectile({ position: { ...enemy.position }, heading: enemy.pendingShotHeading,
            kind: 'enemyBullet', speed: 125, damage: 10, remainingLifetime: 2.5 });
          this._effect(enemy.position, 'muzzle', 0.1, 4);
          enemy.fireTimer = 2.2 + this._random() * 1.2;
          enemy.fireCharge = 0;
          enemy.isTelegraphing = false;
        }
      } else {
        enemy.fireTimer -= dt;
        const aim = headingTo(enemy.position, this.playerPosition);
        if (enemy.fireTimer <= 0 && distance < 265 && Math.abs(wrapAngle(aim - enemy.heading)) < 0.8) {
          enemy.warningRemaining = TELEGRAPH_TIME;
          enemy.fireCharge = 0.001;
          enemy.isTelegraphing = true;
          // Aim is captured when the visible warning starts, giving time to dodge.
          enemy.pendingShotHeading = aim;
        }
      }
    }
    this.enemies = this.enemies.filter(enemy => distanceSquared(enemy.position, this.playerPosition) < 460 ** 2);
  }

  _autoFire() {
    let heading = this.playerHeading;
    const locked = this.enemies.find(enemy => enemy.id === this.lockedTargetID);
    if (locked) {
      const aim = headingTo(this.playerPosition, locked.position);
      if (Math.abs(wrapAngle(aim - heading)) < 0.11) heading = aim;
    }
    const direction = forward(heading);
    const position = { x: this.playerPosition.x + direction.x * 10, y: this.playerPosition.y + direction.y * 10 };
    this._addProjectile({ position, heading, kind: 'playerBullet', speed: 310, damage: 12, remainingLifetime: 1.3 });
    this._effect(position, 'muzzle', 0.07, 3);
  }

  _addProjectile({ position, heading, kind, speed, damage, remainingLifetime, targetID = null }) {
    if (this.projectiles.length >= LIMITS.projectiles) {
      const expendable = this.projectiles.findIndex(projectile => projectile.kind !== 'missile');
      this.projectiles.splice(expendable >= 0 ? expendable : 0, 1);
    }
    this.projectiles.push({ id: this._nextID++, position: { ...position }, previousPosition: { ...position },
      heading, kind, speed, damage, remainingLifetime, targetID,
      radius: kind === 'missile' ? 3 : kind === 'enemyBullet' ? 2.5 : 1.8, trailTimer: 0 });
  }

  _updateProjectiles(dt) {
    const survivors = [];
    for (const projectile of this.projectiles) {
      projectile.remainingLifetime -= dt;
      if (projectile.remainingLifetime <= 0) continue;
      projectile.previousPosition = { ...projectile.position };
      if (projectile.kind === 'missile') {
        const target = this.enemies.find(enemy => enemy.id === projectile.targetID);
        if (target) projectile.heading = turnToward(projectile.heading, headingTo(projectile.position, target.position), 4.4 * dt);
        else projectile.targetID = null;
        projectile.trailTimer -= dt;
        if (projectile.trailTimer <= 0) {
          this._effect(projectile.position, 'missileTrail', 0.25, 2.5);
          projectile.trailTimer += 0.065;
        }
      }
      const direction = forward(projectile.heading);
      projectile.position.x += direction.x * projectile.speed * dt;
      projectile.position.y += direction.y * projectile.speed * dt;
      let hit = false;
      if (projectile.kind === 'enemyBullet') {
        hit = segmentHit(projectile.previousPosition, projectile.position, this.playerPosition,
          this.playerRadius + projectile.radius) !== null;
        if (hit) this._damagePlayer(projectile.damage);
      } else {
        let targetIndex = -1;
        let earliest = Infinity;
        for (let i = 0; i < this.enemies.length; i += 1) {
          const enemy = this.enemies[i];
          const fraction = segmentHit(projectile.previousPosition, projectile.position, enemy.position, enemy.radius + projectile.radius);
          if (fraction !== null && fraction < earliest) { targetIndex = i; earliest = fraction; }
        }
        if (targetIndex >= 0) {
          hit = true;
          this._damageEnemy(targetIndex, projectile.damage);
        }
      }
      if (!hit && distanceSquared(projectile.position, this.playerPosition) <= 540 ** 2) survivors.push(projectile);
    }
    this.projectiles = survivors.slice(-LIMITS.projectiles);
  }

  _damageEnemy(index, damage) {
    const enemy = this.enemies[index];
    enemy.health = Math.max(0, enemy.health - damage);
    this._effect(enemy.position, 'hit', 0.18, 7);
    if (enemy.health <= 0) {
      this._effect(enemy.position, 'explosion', 0.6, 20);
      this.enemies.splice(index, 1);
      this.kills += 1;
      this.score += 100;
      this.events.enemiesDestroyed += 1;
    }
  }

  _damagePlayer(damage) {
    if (this.playerInvulnerability > 0 || this.health <= 0) return;
    this.health = Math.max(0, this.health - damage);
    this.playerInvulnerability = 0.95;
    this.events.playerHits += 1;
    this._effect(this.playerPosition, 'hit', 0.35, 14);
    if (this.health <= 0) this._effect(this.playerPosition, 'explosion', 0.7, 25);
  }

  _checkPlaneCollisions() {
    for (const enemy of this.enemies) {
      if (distanceSquared(enemy.position, this.playerPosition) <= (enemy.radius + this.playerRadius) ** 2) {
        this._damagePlayer(16);
      }
    }
  }

  _refreshLock() {
    let best = Infinity;
    let locked = null;
    for (const enemy of this.enemies) {
      const rangeSquared = distanceSquared(enemy.position, this.playerPosition);
      const offset = Math.abs(wrapAngle(headingTo(this.playerPosition, enemy.position) - this.playerHeading));
      if (rangeSquared < 310 ** 2 && offset < 0.58) {
        const priority = rangeSquared + offset * 12000;
        if (priority < best) { best = priority; locked = enemy.id; }
      }
    }
    this.lockedTargetID = locked;
  }

  _effect(position, kind, duration, radius) {
    if (this.effects.length >= LIMITS.effects) this.effects.shift();
    this.effects.push({ id: this._nextID++, position: { ...position }, kind, age: 0, duration, progress: 0, radius });
  }

  _finish() {
    if (this.phase !== 'playing') return;
    this.phase = 'finished';
    this._accumulator = 0;
    this.lockedTargetID = null;
    this.events.roundEnds += 1;
  }
}
