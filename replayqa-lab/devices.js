const rows = document.querySelector('#devices');
const notice = document.querySelector('#notice');
const editor = document.querySelector('#editor');
const form = document.querySelector('#edit-form');
const threshold = document.querySelector('#threshold');
const save = document.querySelector('#save');
const saveError = document.querySelector('#save-error');
const loadError = document.querySelector('#load-error');
let selectedDevice;
let saving = false;
let opening = false;

async function request(path, options) {
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function showError(element, error) {
  element.textContent = error.message;
  element.hidden = false;
}

async function openDevice(device) {
  if (opening) return;
  opening = true;
  loadError.hidden = true;
  notice.hidden = true;
  try {
    const current = await request('/api/devices/' + encodeURIComponent(device));
    selectedDevice = current.device;
    document.querySelector('#edit-title').textContent = 'Edit ' + selectedDevice;
    threshold.value = current.threshold;
    saveError.hidden = true;
    if (!editor.open) editor.showModal();
  } catch (error) {
    showError(loadError, error);
  } finally {
    opening = false;
  }
}

function addCell(row, value, className) {
  const cell = row.insertCell();
  const label = document.createElement('span');
  label.textContent = value;
  if (className) label.className = className;
  cell.append(label);
  return label;
}

async function loadDevices() {
  try {
    const devices = await request('/api/devices');
    rows.replaceChildren();
    for (const item of devices) {
      const row = rows.insertRow();
      addCell(row, item.device, 'device');
      addCell(row, 'Online', 'online');
      const displayedValue = addCell(row, item.threshold + '%');
      const edit = document.createElement('button');
      edit.textContent = 'Edit';
      edit.type = 'button';
      edit.addEventListener('click', () => openDevice(item.device));
      row.insertCell().append(edit);
      row.dataset.device = item.device;
      displayedValue.className = 'threshold';
    }
  } catch (error) {
    showError(loadError, error);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (saving) return;
  saving = save.disabled = true;
  saveError.hidden = true;
  const device = selectedDevice;
  try {
    const result = await request('/api/save', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({device, threshold: threshold.valueAsNumber})
    });
    const row = [...rows.rows].find(item => item.dataset.device === device);
    row.querySelector('.threshold').textContent = result.threshold + '%';
    editor.close();
    notice.textContent = result.message;
    notice.hidden = false;
  } catch (error) {
    showError(saveError, error);
  } finally {
    saving = save.disabled = false;
  }
});
document.querySelector('#cancel').addEventListener('click', () => {
  if (!saving) editor.close();
});
editor.addEventListener('cancel', event => {
  if (saving) event.preventDefault();
});
loadDevices();
