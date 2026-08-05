import {
  DEFAULT_LIMITS,
  autoDetectMapping,
  decodeIpktBytes,
  firstDataRow,
  formatTxt,
  isIpktFileName,
  parseIpkt,
  sanitizeDownloadName,
  validateMapping
} from './core.js';

const elements = {
  autoDetectBtn: requiredElement('autoDetectBtn'),
  cancelBtn: requiredElement('cancelBtn'),
  clearBtn: requiredElement('clearBtn'),
  colPoint: requiredElement('colPoint'),
  colX: requiredElement('colX'),
  colY: requiredElement('colY'),
  colZ: requiredElement('colZ'),
  downloadBtn: requiredElement('downloadBtn'),
  dropZone: requiredElement('dropZone'),
  encoding: requiredElement('encoding'),
  fileInput: requiredElement('fileInput'),
  outName: requiredElement('outName'),
  preview: requiredElement('preview'),
  processBtn: requiredElement('processBtn'),
  progress: requiredElement('progress'),
  resultSummary: requiredElement('resultSummary'),
  sampleCells: requiredElement('sampleCells'),
  sampleSection: requiredElement('sampleSection'),
  sampleTarget: requiredElement('sampleTarget'),
  saveSettingsBtn: requiredElement('saveSettingsBtn'),
  status: requiredElement('status'),
  themeToggle: requiredElement('themeToggle')
};

const state = {
  cancelRequested: false,
  file: null,
  isBusy: false,
  outputText: '',
  selectionVersion: 0
};

const SETTINGS_KEY = 'ipktConverterSettingsV2';
const mappingInputs = {
  point: elements.colPoint,
  x: elements.colX,
  y: elements.colY,
  z: elements.colZ
};

function requiredElement(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error('Required element not found: ' + id);
  }
  return element;
}

function setStatus(message, type = 'info') {
  elements.status.textContent = message;
  elements.status.dataset.status = type;
}

function setBusy(isBusy) {
  state.isBusy = isBusy;
  elements.autoDetectBtn.disabled = isBusy || !state.file;
  elements.cancelBtn.disabled = !isBusy;
  elements.clearBtn.disabled = isBusy || (!state.file && !state.outputText);
  elements.downloadBtn.disabled = isBusy || !state.outputText;
  elements.dropZone.disabled = isBusy;
  elements.fileInput.disabled = isBusy;
  elements.processBtn.disabled = isBusy || !state.file;
  elements.saveSettingsBtn.disabled = isBusy;
  elements.dropZone.setAttribute('aria-busy', String(isBusy));
}

function readMapping() {
  const mapping = {};
  Object.entries(mappingInputs).forEach(([key, input]) => {
    const rawValue = input.value.trim();
    mapping[key] = rawValue === '' ? Number.NaN : Number(rawValue);
  });
  return mapping;
}

function applyMapping(mapping) {
  Object.entries(mappingInputs).forEach(([key, input]) => {
    input.value = String(mapping[key]);
  });
}

function validateCurrentMapping() {
  const result = validateMapping(readMapping());
  if (!result.valid) {
    setStatus(result.error, 'error');
  }
  return result;
}

function resetOutput() {
  state.outputText = '';
  elements.downloadBtn.disabled = true;
  elements.preview.value = 'No file has been processed.';
  elements.resultSummary.textContent = 'No file has been processed.';
}

function resetProgress() {
  elements.progress.value = 0;
}

function setDefaultOutputName(file) {
  if (!elements.outName.value.trim()) {
    const base = file.name.replace(/\.ipkt$/i, '') || 'results';
    elements.outName.value = sanitizeDownloadName(base + '.txt');
  }
}

function renderSample(columns) {
  elements.sampleCells.replaceChildren();
  elements.sampleSection.hidden = columns.length === 0;

  columns.forEach((value, index) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'sample-cell';
    cell.dataset.index = String(index);
    cell.title = 'Assign column ' + index;
    cell.textContent = '[' + index + '] ' + value;
    elements.sampleCells.append(cell);
  });
}

async function loadSample(file, selectionVersion) {
  try {
    const buffer = await file.slice(0, DEFAULT_LIMITS.maxSampleBytes).arrayBuffer();
    if (selectionVersion !== state.selectionVersion || state.file !== file) {
      return;
    }
    const text = decodeIpktBytes(buffer, elements.encoding.value);
    const columns = firstDataRow(text);
    renderSample(columns);
    if (columns.length === 0) {
      setStatus('No pipe-separated data rows were found in the file sample.', 'warning');
    } else {
      setStatus('Loaded ' + file.name + '. Review the sample row and mapping.', 'success');
    }
  } catch {
    if (selectionVersion === state.selectionVersion) {
      renderSample([]);
      setStatus('The file sample could not be decoded with the selected encoding.', 'error');
    }
  }
}

function selectFile(file) {
  if (!file) {
    return;
  }
  if (!isIpktFileName(file.name)) {
    clearApplication();
    setStatus('Choose a file whose name ends in .ipkt.', 'error');
    return;
  }
  if (file.size === 0) {
    clearApplication();
    setStatus('The selected file is empty.', 'error');
    return;
  }
  if (file.size > DEFAULT_LIMITS.maxFileSize) {
    clearApplication();
    setStatus('The selected file exceeds the 10 MB safety limit.', 'error');
    return;
  }

  state.file = file;
  state.selectionVersion += 1;
  resetOutput();
  resetProgress();
  setDefaultOutputName(file);
  setBusy(false);
  setStatus('Reading a sample from ' + file.name + '...', 'info');
  loadSample(file, state.selectionVersion);
}

function saveSettings() {
  const result = validateCurrentMapping();
  if (!result.valid) {
    return;
  }

  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      encoding: elements.encoding.value,
      mapping: result.mapping
    }));
    setStatus('Settings saved on this device.', 'success');
  } catch {
    setStatus('Settings could not be saved in this browser.', 'warning');
  }
}

function loadSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    if (settings?.encoding && ['auto', 'utf-8', 'windows-1251'].includes(settings.encoding)) {
      elements.encoding.value = settings.encoding;
    }
    const validation = validateMapping(settings?.mapping);
    if (validation.valid) {
      applyMapping(validation.mapping);
    }
  } catch {
    // Persistence is optional; invalid stored values are ignored.
  }
}

async function autoDetectColumns() {
  if (!state.file) {
    setStatus('Choose an IPKT file before auto-detection.', 'error');
    return;
  }

  setBusy(true);
  resetProgress();
  elements.progress.value = 20;
  setStatus('Auto-detecting columns from the file sample...', 'info');
  try {
    const buffer = await state.file.slice(0, DEFAULT_LIMITS.maxSampleBytes).arrayBuffer();
    if (state.cancelRequested) {
      setStatus('Auto-detection cancelled.', 'warning');
      return;
    }
    elements.progress.value = 70;
    const text = decodeIpktBytes(buffer, elements.encoding.value);
    const detected = autoDetectMapping(text);
    if (!detected) {
      setStatus('Auto-detection could not find a reliable mapping. Use the sample row to set columns manually.', 'warning');
      return;
    }
    applyMapping(detected);
    renderSample(firstDataRow(text));
    setStatus('Columns detected. Verify the sample row before processing.', 'success');
  } catch {
    setStatus('Auto-detection could not decode the selected file.', 'error');
  } finally {
    resetProgress();
    state.cancelRequested = false;
    setBusy(false);
  }
}

async function processFile() {
  if (!state.file) {
    setStatus('Choose an IPKT file before processing.', 'error');
    return;
  }

  const mapping = validateCurrentMapping();
  if (!mapping.valid) {
    return;
  }

  setBusy(true);
  resetOutput();
  resetProgress();
  elements.progress.value = 10;
  setStatus('Reading and decoding ' + state.file.name + '...', 'info');
  try {
    const buffer = await state.file.arrayBuffer();
    if (state.cancelRequested) {
      setStatus('Processing cancelled.', 'warning');
      return;
    }

    elements.progress.value = 45;
    const text = decodeIpktBytes(buffer, elements.encoding.value);
    if (state.cancelRequested) {
      setStatus('Processing cancelled.', 'warning');
      return;
    }

    elements.progress.value = 75;
    const result = parseIpkt(text, mapping.mapping);
    if (state.cancelRequested) {
      setStatus('Processing cancelled.', 'warning');
      return;
    }

    state.outputText = formatTxt(result.records);
    elements.preview.value = result.records.slice(0, DEFAULT_LIMITS.maxPreviewRows)
      .map((record) => formatTxt([record]))
      .join('\n') || 'No valid rows were recognized.';
    elements.resultSummary.textContent = result.records.length + ' valid row(s), ' + result.issues.length + ' skipped row(s).';
    elements.downloadBtn.disabled = result.records.length === 0;
    elements.clearBtn.disabled = false;
    elements.progress.value = 100;
    setStatus(
      result.records.length
        ? 'Processing complete. ' + result.records.length + ' row(s) are ready for download.'
        : 'No valid rows were recognized with the selected mapping.',
      result.records.length ? 'success' : 'warning'
    );
  } catch {
    setStatus('The selected file could not be decoded or processed.', 'error');
  } finally {
    window.setTimeout(resetProgress, 300);
    state.cancelRequested = false;
    setBusy(false);
  }
}

function downloadOutput() {
  if (!state.outputText) {
    setStatus('Process at least one valid row before downloading.', 'error');
    return;
  }

  const filename = sanitizeDownloadName(elements.outName.value);
  elements.outName.value = filename;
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

function clearApplication() {
  state.cancelRequested = state.isBusy;
  state.file = null;
  state.outputText = '';
  state.selectionVersion += 1;
  elements.fileInput.value = '';
  elements.outName.value = '';
  elements.sampleCells.replaceChildren();
  elements.sampleSection.hidden = true;
  resetOutput();
  resetProgress();
  setBusy(false);
  setStatus('The selected file and converted data have been cleared.', 'info');
}

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  elements.themeToggle.textContent = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  elements.themeToggle.setAttribute('aria-pressed', String(isDark));
  try {
    localStorage.setItem('ipktConverterTheme', isDark ? 'dark' : 'light');
  } catch {
    // Theme persistence is optional.
  }
}

function initializeTheme() {
  try {
    applyTheme(localStorage.getItem('ipktConverterTheme') === 'dark' ? 'dark' : 'light');
  } catch {
    applyTheme('light');
  }
}

elements.dropZone.addEventListener('click', () => elements.fileInput.click());
elements.fileInput.addEventListener('change', (event) => selectFile(event.target.files?.[0]));
elements.autoDetectBtn.addEventListener('click', autoDetectColumns);
elements.processBtn.addEventListener('click', processFile);
elements.cancelBtn.addEventListener('click', () => {
  state.cancelRequested = true;
  setStatus('Cancelling after the current file operation finishes...', 'warning');
});
elements.downloadBtn.addEventListener('click', downloadOutput);
elements.clearBtn.addEventListener('click', clearApplication);
elements.saveSettingsBtn.addEventListener('click', saveSettings);
elements.sampleCells.addEventListener('click', (event) => {
  const cell = event.target.closest('.sample-cell');
  if (!cell) {
    return;
  }
  mappingInputs[elements.sampleTarget.value].value = cell.dataset.index;
  setStatus('Assigned column ' + cell.dataset.index + ' to ' + elements.sampleTarget.options[elements.sampleTarget.selectedIndex].text + '.', 'success');
});
elements.encoding.addEventListener('change', () => {
  if (state.file) {
    state.selectionVersion += 1;
    loadSample(state.file, state.selectionVersion);
  }
});
elements.themeToggle.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});
['dragenter', 'dragover'].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    if (!state.isBusy) {
      elements.dropZone.classList.add('drag-over');
    }
  });
});
['dragleave', 'drop'].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove('drag-over');
  });
});
elements.dropZone.addEventListener('drop', (event) => {
  if (!state.isBusy) {
    selectFile(event.dataTransfer.files?.[0]);
  }
});

loadSettings();
initializeTheme();
setBusy(false);
