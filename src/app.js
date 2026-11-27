import {
  DEFAULT_LIMITS,
  ENCODINGS,
  autoDetectMapping,
  decodeIpkt,
  firstDataRow,
  formatTxt,
  isIpktFileName,
  parseIpkt,
  sanitizeDownloadName,
  validateMapping
} from './core.js';

const $ = (id) => {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error('Required element not found: ' + id);
  }
  return element;
};

const el = {
  autoDetectBtn: $('autoDetectBtn'),
  cancelBtn: $('cancelBtn'),
  clearBtn: $('clearBtn'),
  copyBtn: $('copyBtn'),
  downloadBtn: $('downloadBtn'),
  dropZone: $('dropZone'),
  encoding: $('encoding'),
  fileInfo: $('fileInfo'),
  fileInput: $('fileInput'),
  infoEncoding: $('infoEncoding'),
  infoName: $('infoName'),
  infoSize: $('infoSize'),
  issuesBox: $('issuesBox'),
  issuesList: $('issuesList'),
  issuesSummary: $('issuesSummary'),
  outName: $('outName'),
  previewBody: $('previewBody'),
  processBtn: $('processBtn'),
  progress: $('progress'),
  resultSummary: $('resultSummary'),
  sampleCells: $('sampleCells'),
  sampleSection: $('sampleSection'),
  sampleTarget: $('sampleTarget'),
  statNoZ: $('statNoZ'),
  statPoints: $('statPoints'),
  statSkipped: $('statSkipped'),
  status: $('status'),
  themeToggle: $('themeToggle')
};

const mappingInputs = { point: $('colPoint'), x: $('colX'), y: $('colY'), z: $('colZ') };
const ROLE_LABELS = { point: 'Point name', x: 'X', y: 'Y', z: 'Z' };
const SETTINGS_KEY = 'ipktConverterSettingsV3';
const THEME_KEY = 'ipktConverterTheme';
const MAX_ISSUES_SHOWN = 25;

const state = {
  bytes: null,
  cancelRequested: false,
  file: null,
  isBusy: false,
  outputText: '',
  sampleColumns: [],
  text: '',
  version: 0
};

/* ---------- helpers ---------- */

function setStatus(message, type = 'info') {
  el.status.textContent = message;
  el.status.dataset.status = type;
}

function formatBytes(size) {
  if (size < 1024) return size + ' B';
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB';
  return (size / 1024 / 1024).toFixed(2) + ' MB';
}

const ENCODING_NAMES = { 'utf-8': 'UTF-8', 'windows-1252': 'Windows-1252', 'windows-1251': 'Windows-1251' };
function encodingLabel(value) {
  return ENCODING_NAMES[value] ?? value;
}

function setBusy(isBusy) {
  state.isBusy = isBusy;
  const hasFile = Boolean(state.text);
  const hasOutput = Boolean(state.outputText);
  el.autoDetectBtn.disabled = isBusy || !hasFile;
  el.processBtn.disabled = isBusy || !hasFile;
  el.downloadBtn.disabled = isBusy || !hasOutput;
  el.copyBtn.disabled = isBusy || !hasOutput;
  el.cancelBtn.disabled = !isBusy;
  el.clearBtn.disabled = isBusy || (!state.file && !hasOutput);
  el.dropZone.disabled = isBusy;
  el.fileInput.disabled = isBusy;
  el.dropZone.setAttribute('aria-busy', String(isBusy));
}

function readMapping() {
  const mapping = {};
  for (const [key, input] of Object.entries(mappingInputs)) {
    const raw = input.value.trim();
    mapping[key] = raw === '' ? Number.NaN : Number(raw);
  }
  return mapping;
}

function applyMapping(mapping) {
  for (const [key, input] of Object.entries(mappingInputs)) {
    input.value = String(mapping[key]);
  }
}

function markMappingValidity(valid) {
  for (const input of Object.values(mappingInputs)) {
    input.setAttribute('aria-invalid', String(!valid));
  }
}

/* ---------- persistence ---------- */

function saveSettings() {
  const mapping = validateMapping(readMapping());
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      encoding: el.encoding.value,
      mapping: mapping.valid ? mapping.mapping : undefined
    }));
  } catch {
    // Persistence is optional.
  }
}

function loadSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    if (ENCODINGS.includes(settings?.encoding)) {
      el.encoding.value = settings.encoding;
    }
    const mapping = validateMapping(settings?.mapping);
    if (mapping.valid) {
      applyMapping(mapping.mapping);
    }
  } catch {
    // Invalid stored values are ignored.
  }
}

/* ---------- rendering ---------- */

function renderSample() {
  const columns = state.sampleColumns;
  const mapping = readMapping();
  const roles = new Map(Object.entries(mapping).map(([role, index]) => [index, role]));

  el.sampleCells.replaceChildren();
  el.sampleSection.hidden = columns.length === 0;

  columns.forEach((value, index) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'sample-cell';
    cell.dataset.index = String(index);
    const role = roles.get(index);
    if (role) {
      cell.dataset.role = role;
    }
    cell.title = 'Column ' + index + (role ? ' — ' + ROLE_LABELS[role] : '') + '. Click to assign.';

    const idx = document.createElement('span');
    idx.className = 'idx';
    idx.textContent = String(index);
    const val = document.createElement('span');
    val.className = 'val' + (value ? '' : ' blank');
    val.textContent = value || '∅';
    cell.append(idx, val);
    el.sampleCells.append(cell);
  });
}

function renderPreview(records) {
  el.previewBody.replaceChildren();
  if (records.length === 0) {
    const row = document.createElement('tr');
    row.className = 'empty';
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.textContent = state.text ? 'No valid rows with the current mapping.' : 'Waiting for input…';
    row.append(cell);
    el.previewBody.append(row);
    return;
  }

  const shown = records.slice(0, DEFAULT_LIMITS.maxPreviewRows);
  shown.forEach((record, index) => {
    const row = document.createElement('tr');
    for (const value of [index + 1, record.point, record.x, record.y, record.z || '—']) {
      const cell = document.createElement('td');
      cell.textContent = String(value);
      row.append(cell);
    }
    el.previewBody.append(row);
  });

  if (records.length > shown.length) {
    const row = document.createElement('tr');
    row.className = 'more';
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.textContent = '… ' + (records.length - shown.length) + ' more row(s) in the download';
    row.append(cell);
    el.previewBody.append(row);
  }
}

function renderIssues(issues) {
  el.issuesList.replaceChildren();
  el.issuesBox.hidden = issues.length === 0;
  if (issues.length === 0) {
    return;
  }
  el.issuesSummary.textContent = issues.length + ' row(s) skipped — show details';
  issues.slice(0, MAX_ISSUES_SHOWN).forEach((issue) => {
    const item = document.createElement('li');
    item.textContent = (issue.lineNumber ? 'Line ' + issue.lineNumber + ': ' : '') + issue.reason;
    el.issuesList.append(item);
  });
  if (issues.length > MAX_ISSUES_SHOWN) {
    const item = document.createElement('li');
    item.textContent = '… and ' + (issues.length - MAX_ISSUES_SHOWN) + ' more';
    el.issuesList.append(item);
  }
}

function renderStats(records, issues) {
  el.statPoints.textContent = String(records.length);
  el.statSkipped.textContent = String(issues.length);
  el.statSkipped.classList.toggle('warn', issues.length > 0);
  el.statNoZ.textContent = String(records.filter((record) => !record.z).length);
}

function resetOutput() {
  state.outputText = '';
  renderStats([], []);
  renderIssues([]);
  renderPreview([]);
  el.resultSummary.textContent = 'No file processed yet.';
  el.progress.value = 0;
}

/* ---------- core flow ---------- */

function decodeCurrent() {
  const decoded = decodeIpkt(state.bytes, el.encoding.value);
  state.text = decoded.text;
  state.sampleColumns = firstDataRow(decoded.text);
  el.infoEncoding.textContent = el.encoding.value === 'auto'
    ? encodingLabel(decoded.encoding) + ' (auto)'
    : encodingLabel(decoded.encoding);
  return decoded;
}

function convert({ quiet = false } = {}) {
  if (!state.text) {
    setStatus('Load an .ipkt file first.', 'error');
    return;
  }

  const mapping = validateMapping(readMapping());
  markMappingValidity(mapping.valid);
  renderSample();
  if (!mapping.valid) {
    state.outputText = '';
    renderStats([], []);
    renderPreview([]);
    setBusy(false);
    setStatus(mapping.error, 'error');
    return;
  }

  const result = parseIpkt(state.text, mapping.mapping);
  state.outputText = formatTxt(result.records);
  renderStats(result.records, result.issues);
  renderIssues(result.issues);
  renderPreview(result.records);
  el.progress.value = 100;
  el.resultSummary.textContent = result.records.length
    ? 'Showing ' + Math.min(result.records.length, DEFAULT_LIMITS.maxPreviewRows) + ' of ' + result.records.length + ' point(s).'
    : 'Nothing to export.';
  setBusy(false);

  if (result.records.length === 0) {
    setStatus('No valid rows with this mapping. Check the column numbers against the sample row.', 'warning');
  } else if (!quiet || result.issues.length) {
    setStatus(
      'Converted ' + result.records.length + ' point(s)' +
        (result.issues.length ? ', ' + result.issues.length + ' row(s) skipped' : '') +
        '. Ready to download.',
      result.issues.length ? 'warning' : 'success'
    );
  }
}

function runAutoDetect({ announce = true } = {}) {
  if (!state.text) {
    return false;
  }
  const detected = autoDetectMapping(state.text);
  if (!detected) {
    if (announce) {
      setStatus('Could not detect the columns automatically. Set them by clicking cells in the sample row.', 'warning');
    }
    return false;
  }
  applyMapping(detected);
  saveSettings();
  return true;
}

async function selectFile(file) {
  if (!file) {
    return;
  }
  if (!isIpktFileName(file.name)) {
    setStatus('“' + file.name + '” is not an .ipkt file.', 'error');
    return;
  }
  if (file.size === 0) {
    setStatus('The selected file is empty.', 'error');
    return;
  }
  if (file.size > DEFAULT_LIMITS.maxFileSize) {
    setStatus('The file is larger than the 10 MB limit.', 'error');
    return;
  }

  const version = ++state.version;
  state.cancelRequested = false;
  state.file = file;
  state.bytes = null;
  state.text = '';
  resetOutput();
  setBusy(true);
  el.progress.value = 15;
  setStatus('Reading ' + file.name + '…');

  try {
    const buffer = await file.arrayBuffer();
    if (version !== state.version) {
      return;
    }
    if (state.cancelRequested) {
      clearApplication('Loading cancelled.');
      return;
    }
    state.bytes = new Uint8Array(buffer);
    el.progress.value = 50;
    el.infoName.textContent = file.name;
    el.infoName.title = file.name;
    el.infoSize.textContent = formatBytes(file.size);
    el.infoEncoding.textContent = '—';
    el.fileInfo.hidden = false;
    el.dropZone.classList.add('has-file');
    el.outName.value = sanitizeDownloadName(file.name.replace(/\.ipkt$/i, '') + '.txt');
    decodeCurrent();

    if (state.sampleColumns.length === 0) {
      state.outputText = '';
      setBusy(false);
      renderSample();
      renderPreview([]);
      setStatus('No pipe-separated (|) data rows were found in this file.', 'error');
      return;
    }

    const detected = runAutoDetect({ announce: false });
    convert({ quiet: true });
    if (state.outputText && el.issuesBox.hidden) {
      setStatus(
        'Loaded ' + file.name + ' — ' + el.statPoints.textContent + ' point(s) converted' +
          (detected ? ' with auto-detected columns' : ' using the saved columns') + '. Check the preview, then download.',
        'success'
      );
    }
  } catch {
    if (version === state.version) {
      state.text = '';
      setBusy(false);
      setStatus('The file could not be read or decoded. Try a different text encoding.', 'error');
    }
  } finally {
    if (version === state.version) {
      state.cancelRequested = false;
      window.setTimeout(() => { el.progress.value = 0; }, 600);
    }
  }
}

function downloadOutput() {
  if (!state.outputText) {
    setStatus('Nothing to download yet.', 'error');
    return;
  }
  const filename = sanitizeDownloadName(el.outName.value || 'results.txt');
  el.outName.value = filename;
  const blob = new Blob([state.outputText + '\n'], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus('Download started: ' + filename, 'success');
}

async function copyOutput() {
  if (!state.outputText) {
    return;
  }
  try {
    await navigator.clipboard.writeText(state.outputText + '\n');
    setStatus('Copied ' + el.statPoints.textContent + ' row(s) to the clipboard.', 'success');
  } catch {
    setStatus('The browser blocked clipboard access. Use Download instead.', 'warning');
  }
}

function clearApplication(message = 'Cleared. Drop another .ipkt file to begin.') {
  state.version += 1;
  state.cancelRequested = false;
  state.file = null;
  state.bytes = null;
  state.text = '';
  state.sampleColumns = [];
  el.fileInput.value = '';
  el.outName.value = '';
  el.fileInfo.hidden = true;
  el.dropZone.classList.remove('has-file');
  markMappingValidity(true);
  renderSample();
  resetOutput();
  setBusy(false);
  setStatus(message, 'info');
}

/* ---------- theme ---------- */

function applyTheme(theme, persist = true) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  el.themeToggle.textContent = isDark ? 'Light mode' : 'Dark mode';
  el.themeToggle.setAttribute('aria-pressed', String(isDark));
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Optional.
    }
  }
}

function initializeTheme() {
  let stored = null;
  try {
    stored = localStorage.getItem(THEME_KEY);
  } catch {
    // Optional.
  }
  if (stored === 'dark' || stored === 'light') {
    applyTheme(stored, false);
  } else {
    const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches;
    applyTheme(prefersLight ? 'light' : 'dark', false);
  }
}

/* ---------- events ---------- */

let mappingTimer = 0;
function onMappingEdited() {
  saveSettings();
  window.clearTimeout(mappingTimer);
  mappingTimer = window.setTimeout(() => {
    if (state.text) {
      convert();
    } else {
      markMappingValidity(validateMapping(readMapping()).valid);
    }
  }, 250);
}

el.dropZone.addEventListener('click', () => el.fileInput.click());
el.fileInput.addEventListener('change', (event) => selectFile(event.target.files?.[0]));
el.autoDetectBtn.addEventListener('click', () => {
  if (runAutoDetect()) {
    convert({ quiet: true });
    setStatus('Columns detected: point ' + mappingInputs.point.value + ', X ' + mappingInputs.x.value +
      ', Y ' + mappingInputs.y.value + ', Z ' + mappingInputs.z.value + '.', 'success');
  }
});
el.processBtn.addEventListener('click', () => convert());
el.cancelBtn.addEventListener('click', () => {
  state.cancelRequested = true;
  setStatus('Cancelling…', 'warning');
});
el.downloadBtn.addEventListener('click', downloadOutput);
el.copyBtn.addEventListener('click', copyOutput);
el.clearBtn.addEventListener('click', () => clearApplication());
el.outName.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    downloadOutput();
  }
});

for (const input of Object.values(mappingInputs)) {
  input.addEventListener('input', onMappingEdited);
}

el.sampleCells.addEventListener('click', (event) => {
  const cell = event.target.closest('.sample-cell');
  if (!cell) {
    return;
  }
  const role = el.sampleTarget.value;
  mappingInputs[role].value = cell.dataset.index;
  saveSettings();
  convert({ quiet: true });
  setStatus('Column ' + cell.dataset.index + ' assigned to ' + ROLE_LABELS[role] + '.', 'success');
  // Advance to the next field for quick sequential assignment.
  const order = ['point', 'x', 'y', 'z'];
  el.sampleTarget.value = order[(order.indexOf(role) + 1) % order.length];
});

el.encoding.addEventListener('change', () => {
  saveSettings();
  if (!state.bytes) {
    return;
  }
  try {
    decodeCurrent();
    convert();
  } catch {
    state.text = '';
    state.outputText = '';
    resetOutput();
    setBusy(false);
    setStatus('The file is not valid ' + encodingLabel(el.encoding.value) + '. Choose another encoding.', 'error');
  }
});

el.themeToggle.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

['dragenter', 'dragover'].forEach((name) => {
  el.dropZone.addEventListener(name, (event) => {
    event.preventDefault();
    if (!state.isBusy) {
      el.dropZone.classList.add('drag-over');
    }
  });
});
['dragleave', 'drop'].forEach((name) => {
  el.dropZone.addEventListener(name, (event) => {
    event.preventDefault();
    el.dropZone.classList.remove('drag-over');
  });
});
el.dropZone.addEventListener('drop', (event) => {
  if (!state.isBusy) {
    selectFile(event.dataTransfer?.files?.[0]);
  }
});
// Dropping a file anywhere else should not navigate away from the page.
['dragover', 'drop'].forEach((name) => {
  window.addEventListener(name, (event) => event.preventDefault());
});

loadSettings();
initializeTheme();
setBusy(false);
