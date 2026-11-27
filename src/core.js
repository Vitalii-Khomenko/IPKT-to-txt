export const DEFAULT_LIMITS = Object.freeze({
  maxFileSize: 10 * 1024 * 1024,
  maxSampleBytes: 512 * 1024,
  maxSampleRows: 400,
  maxPreviewRows: 50,
  maxOutputRows: 100000,
  maxLineLength: 8192
});

const DECIMAL_PATTERN = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;
const DATA_ROW_SEPARATOR = '|';

export function validateMapping(mapping) {
  const keys = ['point', 'x', 'y', 'z'];
  const normalized = {};

  for (const key of keys) {
    const value = mapping?.[key];
    if (!Number.isSafeInteger(value) || value < 0) {
      return { valid: false, error: 'Every column index must be a non-negative integer.', mapping: null };
    }
    normalized[key] = value;
  }

  if (new Set(Object.values(normalized)).size !== keys.length) {
    return { valid: false, error: 'Column indexes must be unique.', mapping: null };
  }

  return { valid: true, error: null, mapping: normalized };
}

export function normalizePointName(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/^-+|-+$/g, '');
}

export function normalizeCoordinate(value) {
  const compact = String(value ?? '').replace(/\s+/g, '');
  if (!DECIMAL_PATTERN.test(compact)) {
    return null;
  }
  return compact.replace(',', '.');
}

export function dataRowsFromText(text, limits = DEFAULT_LIMITS) {
  if (typeof text !== 'string') {
    throw new TypeError('IPKT content must be text.');
  }

  return text.split(/\r\n?|\n/).reduce((rows, rawLine, index) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trimStart();
    if (line && !trimmed.startsWith('#') && line.includes(DATA_ROW_SEPARATOR)) {
      rows.push({ line, lineNumber: index + 1 });
    }
    return rows;
  }, []);
}

export function firstDataRow(text) {
  const row = dataRowsFromText(text)[0];
  return row ? row.line.split(DATA_ROW_SEPARATOR).map((value) => value.trim()) : [];
}

export function parseIpkt(text, mapping, limits = DEFAULT_LIMITS) {
  const mappingValidation = validateMapping(mapping);
  if (!mappingValidation.valid) {
    return { records: [], issues: [{ lineNumber: 0, reason: mappingValidation.error }] };
  }

  const records = [];
  const issues = [];
  const maximumIndex = Math.max(...Object.values(mappingValidation.mapping));

  for (const row of dataRowsFromText(text, limits)) {
    if (row.line.length > limits.maxLineLength) {
      issues.push({ lineNumber: row.lineNumber, reason: 'Line exceeds the supported length.' });
      continue;
    }

    const columns = row.line.split(DATA_ROW_SEPARATOR).map((value) => value.trim());
    if (columns.length <= maximumIndex) {
      issues.push({ lineNumber: row.lineNumber, reason: 'Line does not contain every mapped column.' });
      continue;
    }

    const point = normalizePointName(columns[mappingValidation.mapping.point]);
    const x = normalizeCoordinate(columns[mappingValidation.mapping.x]);
    const y = normalizeCoordinate(columns[mappingValidation.mapping.y]);
    const rawZ = columns[mappingValidation.mapping.z];
    const z = rawZ ? normalizeCoordinate(rawZ) : '';

    if (!point || !x || !y || (rawZ && !z)) {
      issues.push({ lineNumber: row.lineNumber, reason: 'Point name or coordinate values are invalid.' });
      continue;
    }

    records.push({ point, x, y, z });
    if (records.length >= limits.maxOutputRows) {
      issues.push({ lineNumber: row.lineNumber, reason: 'Output row limit was reached.' });
      break;
    }
  }

  return { records, issues };
}

export function formatTxt(records) {
  return records.map((record) => {
    const fields = [record.point, record.x, record.y];
    if (record.z) {
      fields.push(record.z);
    }
    return fields.join(' ');
  }).join('\n');
}

export function autoDetectMapping(text, limits = DEFAULT_LIMITS) {
  const rows = dataRowsFromText(text, limits).slice(0, limits.maxSampleRows);
  if (rows.length === 0) {
    return null;
  }

  for (const row of rows) {
    const columns = row.line.split(DATA_ROW_SEPARATOR).map((value) => value.trim());
    for (let index = 0; index < columns.length; index += 1) {
      if (/^(YXZ|XYZ|YX|XY)$/i.test(columns[index]) && index > 0 && columns.length > index + 3) {
        const mapping = { point: index - 1, x: index + 1, y: index + 2, z: index + 3 };
        if (validateMapping(mapping).valid) {
          return mapping;
        }
      }
    }
  }

  const statistics = new Map();
  rows.forEach((row) => {
    row.line.split(DATA_ROW_SEPARATOR).forEach((rawValue, index) => {
      const value = rawValue.trim();
      const stat = statistics.get(index) ?? { values: 0, numeric: 0, text: 0, magnitude: 0, unique: new Set() };
      if (value) {
        stat.values += 1;
        stat.unique.add(value);
        const coordinate = normalizeCoordinate(value);
        if (coordinate) {
          stat.numeric += 1;
          stat.magnitude += Math.abs(Number(coordinate));
        } else {
          stat.text += 1;
        }
      }
      statistics.set(index, stat);
    });
  });

  const columns = [...statistics.entries()].map(([index, stat]) => ({
    index,
    numericRatio: stat.values ? stat.numeric / stat.values : 0,
    textRatio: stat.values ? stat.text / stat.values : 0,
    averageMagnitude: stat.numeric ? stat.magnitude / stat.numeric : 0,
    distinct: stat.unique.size
  }));
  const pointCandidate = columns
    .filter((column) => column.textRatio > 0.5)
    .sort((left, right) => (right.distinct + right.textRatio) - (left.distinct + left.textRatio))[0];
  const coordinateCandidates = columns
    .filter((column) => column.numericRatio > 0.7)
    .sort((left, right) => right.averageMagnitude - left.averageMagnitude || left.index - right.index)
    .slice(0, 3)
    .sort((left, right) => left.index - right.index);

  if (!pointCandidate || coordinateCandidates.length !== 3) {
    return null;
  }

  const mapping = {
    point: pointCandidate.index,
    x: coordinateCandidates[0].index,
    y: coordinateCandidates[1].index,
    z: coordinateCandidates[2].index
  };
  return validateMapping(mapping).valid ? mapping : null;
}

export const ENCODINGS = Object.freeze(['auto', 'utf-8', 'windows-1252', 'windows-1251']);

// Cyrillic single-byte text is dominated by bytes 0xC0-0xFF; Western European
// text (German umlauts, ß) is mostly ASCII with a few high bytes.
export function guessLegacyEncoding(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let letters = 0;
  let cyrillicRange = 0;
  for (const byte of view) {
    if ((byte >= 0x41 && byte <= 0x5A) || (byte >= 0x61 && byte <= 0x7A)) {
      letters += 1;
    } else if (byte >= 0xC0) {
      cyrillicRange += 1;
    }
  }
  return cyrillicRange > 0 && cyrillicRange >= letters * 0.5 ? 'windows-1251' : 'windows-1252';
}

export function detectEncoding(bytes) {
  try {
    // stream: true tolerates a multi-byte character cut off at the end of a sample slice.
    new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: true });
    return 'utf-8';
  } catch {
    return guessLegacyEncoding(bytes);
  }
}

export function decodeIpktBytes(bytes, encoding = 'auto') {
  return decodeIpkt(bytes, encoding).text;
}

export function decodeIpkt(bytes, encoding = 'auto') {
  const label = encoding === 'auto' ? detectEncoding(bytes) : encoding;
  if (!ENCODINGS.includes(label) || label === 'auto') {
    throw new RangeError('Unsupported encoding: ' + encoding);
  }
  const text = new TextDecoder(label, { fatal: label === 'utf-8' }).decode(bytes);
  return { text: text.replace(/^﻿/, ''), encoding: label };
}

export function sanitizeDownloadName(value) {
  const cleaned = String(value ?? 'results.txt')
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_')
    .trim()
    .slice(0, 120);
  const fallback = cleaned || 'results.txt';
  return /\.txt$/i.test(fallback) ? fallback : fallback + '.txt';
}

export function isIpktFileName(fileName) {
  return /\.ipkt$/i.test(String(fileName ?? ''));
}
