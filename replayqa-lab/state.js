export const deviceNames = ['Recorder-01', 'Recorder-02', 'Recorder-03'];
const prefix = 'recorder-qa-lab:';
export const sharedKey = prefix + 'local';
const eventLimit = 200;

export function initialState(mode) {
  return {
    devices: Object.fromEntries(deviceNames.map(name => [name, 30])),
    reordered: mode === 'reordered',
    fakeSave: mode === 'fake-save',
    sequence: 0,
    events: []
  };
}

export function loadState(key, mode) {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : initialState(mode);
}

export function writeState(key, state) {
  localStorage.setItem(key, JSON.stringify(state));
}

export function orderedDevices(state) {
  return state.reordered ? [deviceNames[2], deviceNames[0], deviceNames[1]] : deviceNames;
}

export function record(state, event, details = {}) {
  state.sequence += 1;
  state.events.push({id: state.sequence, time: new Date().toISOString(), event, ...details});
  state.events = state.events.slice(-eventLimit);
}

export function readDevice(key, mode, device) {
  const state = loadState(key, mode);
  const stored = state.devices[device];
  record(state, 'device.opened', {device, stored});
  writeState(key, state);
  return stored;
}

export function saveDevice(key, mode, device, requested) {
  if (!deviceNames.includes(device) || !Number.isInteger(requested) || requested < 0 || requested > 100) {
    throw new Error('Choose a device and enter a whole number from 0 to 100.');
  }
  const state = loadState(key, mode);
  const before = state.devices[device];
  if (!state.fakeSave) state.devices[device] = requested;
  record(state, state.fakeSave ? 'save.discarded' : 'save.persisted', {
    device, before, requested, stored: state.devices[device]
  });
  writeState(key, state);
}

export function runContext(url) {
  const mode = url.searchParams.get('scenario');
  const run = url.searchParams.get('run');
  if (['normal', 'reordered', 'fake-save'].includes(mode) && /^[a-z0-9-]{1,80}$/i.test(run ?? '')) {
    return {key: prefix + 'run:' + mode + ':' + run, mode};
  }
  return {key: sharedKey, mode: 'normal'};
}
