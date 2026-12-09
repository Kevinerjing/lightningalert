import {loadState, orderedDevices, readDevice, runContext, saveDevice} from './state.js';

const {key, mode} = runContext(new URL(location.href));
const rows = document.querySelector('#devices');
const notice = document.querySelector('#notice');
const editor = document.querySelector('#editor');
const form = document.querySelector('#edit-form');
const threshold = document.querySelector('#threshold');
const saveError = document.querySelector('#save-error');
const loadError = document.querySelector('#load-error');
let selectedDevice;
let displayedValue;

function showError(element, error) {
  element.textContent = error.message;
  element.hidden = false;
}

function openDevice(device, valueElement) {
  loadError.hidden = true;
  notice.hidden = true;
  try {
    threshold.value = readDevice(key, mode, device);
    selectedDevice = device;
    displayedValue = valueElement;
    document.querySelector('#edit-title').textContent = 'Edit ' + device;
    saveError.hidden = true;
    editor.showModal();
  } catch (error) {
    showError(loadError, error);
  }
}

function addCell(row, value, className) {
  const label = document.createElement('span');
  label.textContent = value;
  if (className) label.className = className;
  row.insertCell().append(label);
  return label;
}

function loadDevices() {
  try {
    const state = loadState(key, mode);
    rows.replaceChildren();
    for (const device of orderedDevices(state)) {
      const row = rows.insertRow();
      addCell(row, device, 'device');
      addCell(row, 'Online', 'online');
      const valueElement = addCell(row, state.devices[device] + '%');
      const edit = document.createElement('button');
      edit.textContent = 'Edit';
      edit.type = 'button';
      edit.addEventListener('click', () => openDevice(device, valueElement));
      row.insertCell().append(edit);
    }
  } catch (error) {
    showError(loadError, error);
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  saveError.hidden = true;
  try {
    const requested = threshold.valueAsNumber;
    saveDevice(key, mode, selectedDevice, requested);
    displayedValue.textContent = requested + '%';
    editor.close();
    notice.textContent = 'Saved';
    notice.hidden = false;
  } catch (error) {
    showError(saveError, error);
  }
});

document.querySelector('#cancel').addEventListener('click', () => editor.close());
loadDevices();
