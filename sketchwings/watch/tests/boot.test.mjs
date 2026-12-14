import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../boot.js', import.meta.url), 'utf8');

function runBoot({ canvas = true, animation = true, modules = true } = {}) {
  const status = { textContent: 'Checking this browser…' };
  const scripts = [];
  const timers = [];
  const app = { phase: 'boot', getAttribute() { return this.phase; } };
  const document = {
    getElementById: id => id === 'bootStatus' ? status : id === 'sky'
      ? { getContext: () => canvas ? {} : null } : app,
    createElement: () => modules ? { noModule: false } : {},
    body: { appendChild: script => scripts.push(script) }
  };
  const window = {
    Promise,
    requestAnimationFrame: animation ? () => {} : null,
    setTimeout: callback => timers.push(callback)
  };
  vm.runInNewContext(source, { window, document }, { filename: 'boot.js' });
  return { status, scripts, timers, app };
}

for (const [option, wording] of [['canvas', /cannot draw/], ['animation', /cannot animate/], ['modules', /cannot load/]]) {
  test(`boot explains missing ${option} without attempting the game module`, () => {
    const boot = runBoot({ [option]: false });
    assert.match(boot.status.textContent, wording);
    assert.equal(boot.scripts.length, 0);
  });
}

test('a failed module download produces a useful connection message', () => {
  const boot = runBoot();
  assert.equal(boot.scripts.length, 1);
  assert.equal(boot.scripts[0].type, 'module');
  assert.match(boot.scripts[0].src, /^app\.js(?:\?|$)/);
  boot.scripts[0].onerror();
  assert.match(boot.status.textContent, /could not load/);
});

test('an unfinished boot eventually explains how to try another viewer', () => {
  const boot = runBoot();
  boot.timers[0]();
  assert.match(boot.status.textContent, /did not start/);
});

test('successful startup is not replaced by the timeout error', () => {
  const boot = runBoot();
  boot.app.phase = 'menu';
  const previous = boot.status.textContent;
  boot.timers[0]();
  assert.equal(boot.status.textContent, previous);
});
