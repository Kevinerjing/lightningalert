const token = location.hash.slice(1) || sessionStorage.getItem('recorder-control-key');
if (location.hash && token) {
  sessionStorage.setItem('recorder-control-key', token);
  history.replaceState(null, '', location.pathname);
}
const status = document.querySelector('#control-status');
const controls = document.querySelector('#controls');
const switches = Object.fromEntries(['reordered', 'fakeSave'].map(id => [id, document.getElementById(id)]));
let pending = Promise.resolve();
let waiting = 0;

function renderRows(selector, records) {
  const body = document.querySelector(selector);
  body.replaceChildren();
  for (const record of records) {
    const row = body.insertRow();
    for (const field of record) row.insertCell().textContent = field ?? '—';
  }
}

function render(state) {
  for (const [key, input] of Object.entries(switches)) input.checked = state[key];
  renderRows('#stored', state.devices.map((item, index) => [index + 1, item.device, item.threshold + '%']));
  renderRows('#events', state.events.length ? [...state.events].reverse().map(item => [
    item.id, item.time.slice(11, 23), item.event, item.device ?? item.setting,
    item.before, item.requested ?? item.enabled?.toString(), item.stored
  ]) : [['—', '—', 'No events yet', '—', '—', '—', '—']]);
  controls.hidden = false;
}

async function sync(action, value) {
  const headers = {Authorization: 'Bearer ' + token};
  const options = {headers};
  if (action) {
    headers['Content-Type'] = 'application/json';
    options.method = 'POST';
    options.body = JSON.stringify({action, value});
  }
  try {
    const response = await fetch('/api/control', options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error + ' Open the control link printed by the server.');
    render(result);
    status.textContent = '';
  } catch (error) {
    status.textContent = error.message;
  }
}

function queue(action, value) {
  if (!action && waiting) return;
  waiting += 1;
  pending = pending.then(() => sync(action, value)).finally(() => {
    waiting -= 1;
  });
}

for (const [key, input] of Object.entries(switches)) {
  input.addEventListener('change', () => queue(key, input.checked));
}
document.querySelector('#reset').addEventListener('click', () => queue('reset'));
document.querySelector('#clear').addEventListener('click', () => queue('clear'));
queue();
setInterval(queue, 1600);
