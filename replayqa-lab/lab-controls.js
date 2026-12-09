import {initialState, loadState, orderedDevices, record, runContext, writeState} from './state.js';

const {key, mode} = runContext(new URL(location.href));
const status = document.querySelector('#control-status');
const controls = document.querySelector('#controls');
const switches = Object.fromEntries(['reordered', 'fakeSave'].map(id => [id, document.getElementById(id)]));
const openRecording = document.querySelector('a[href="/replayqa-lab/"]');
openRecording.href = '/replayqa-lab/' + location.search;

function renderRows(selector, records) {
  const body = document.querySelector(selector);
  body.replaceChildren();
  for (const record of records) {
    const row = body.insertRow();
    for (const field of record) row.insertCell().textContent = field ?? '—';
  }
}

function render(state) {
  for (const [name, input] of Object.entries(switches)) input.checked = state[name];
  renderRows('#stored', orderedDevices(state).map((device, index) => [index + 1, device, state.devices[device] + '%']));
  renderRows('#events', state.events.length ? [...state.events].reverse().map(item => [
    item.id, item.time.slice(11, 23), item.event, item.device ?? item.setting,
    item.before, item.requested ?? item.enabled?.toString(), item.stored
  ]) : [['—', '—', 'No events yet', '—', '—', '—', '—']]);
  controls.hidden = false;
}

function update(change) {
  try {
    const state = loadState(key, mode);
    if (change) writeState(key, change(state));
    render(change ? loadState(key, mode) : state);
    status.textContent = '';
  } catch (error) {
    status.textContent = error.message;
  }
}

for (const [name, input] of Object.entries(switches)) {
  input.addEventListener('change', () => update(state => {
    state[name] = input.checked;
    record(state, 'control.changed', {setting: name, enabled: input.checked});
    return state;
  }));
}
document.querySelector('#reset').addEventListener('click', () => update(state => {
  const reset = {...state, ...initialState(mode), sequence: state.sequence, events: state.events};
  record(reset, 'lab.reset', {stored: 30});
  return reset;
}));
document.querySelector('#clear').addEventListener('click', () => update(state => {
  state.events = [];
  return state;
}));

for (const [id, scenario] of Object.entries({'baseline-link': 'normal', 'reorder-link': 'reordered', 'fake-link': 'fake-save'})) {
  const link = document.getElementById(id);
  const buildUrl = () => {
    const url = new URL('/replayqa-lab/', location.origin);
    const run = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    url.search = new URLSearchParams({scenario, run});
    link.href = url.href;
  };
  buildUrl();
}
window.addEventListener('storage', event => {
  if (event.key === key) update();
});
update();
