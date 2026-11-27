import assert from 'node:assert/strict';
import test from 'node:test';
import {
  autoDetectMapping,
  decodeIpkt,
  decodeIpktBytes,
  detectEncoding,
  firstDataRow,
  formatTxt,
  isIpktFileName,
  normalizeCoordinate,
  normalizePointName,
  parseIpkt,
  sanitizeDownloadName,
  validateMapping
} from '../src/core.js';

const MAPPING = { point: 6, x: 8, y: 9, z: 10 };
const SAMPLE = [
  '# Header rows are ignored',
  '000001| | | | | | 2970CV 2069 |YXZ|3508253.31900|5709675.01100|209.22400|',
  '000002| | | | | | 2970CV 2073 |YXZ|3508249.62228|5709667.06853| |',
  '000003| | | | | | Broken point |YXZ|not-a-number|5709667.06853|209.00000|'
].join('\n');

test('validates complete, unique, non-negative mappings', () => {
  assert.equal(validateMapping(MAPPING).valid, true);
  assert.equal(validateMapping({ point: 0, x: 0, y: 1, z: 2 }).valid, false);
  assert.equal(validateMapping({ point: 0, x: -1, y: 1, z: 2 }).valid, false);
  assert.equal(validateMapping({ point: 0, x: 1.5, y: 2, z: 3 }).valid, false);
});

test('normalizes point names and strict decimal coordinates', () => {
  assert.equal(normalizePointName('  2970CV  2069  '), '2970CV-2069');
  assert.equal(normalizePointName('2970CV' + String.fromCharCode(9) + '2069'), '2970CV-2069');
  assert.equal(normalizePointName('A\u0000 B'), 'A-B');
  assert.equal(normalizeCoordinate(' 12,50 '), '12.50');
  assert.equal(normalizeCoordinate('12.5.6'), null);
  assert.equal(normalizeCoordinate('1e5'), null);
});

test('parses valid IPKT records, skips comments, and omits an empty Z field', () => {
  const result = parseIpkt(SAMPLE, MAPPING);

  assert.equal(result.records.length, 2);
  assert.equal(result.issues.length, 1);
  assert.deepEqual(result.records[0], {
    point: '2970CV-2069',
    x: '3508253.31900',
    y: '5709675.01100',
    z: '209.22400'
  });
  assert.equal(formatTxt(result.records), [
    '2970CV-2069 3508253.31900 5709675.01100 209.22400',
    '2970CV-2073 3508249.62228 5709667.06853'
  ].join('\n'));
});

test('rejects missing mapped columns and malformed Z values', () => {
  const text = [
    '1|2|3',
    '0| | | | | | Point |YXZ|1|2|invalid-z|'
  ].join('\n');
  const result = parseIpkt(text, MAPPING);

  assert.equal(result.records.length, 0);
  assert.equal(result.issues.length, 2);
});

test('auto-detects the conventional YXZ marker layout', () => {
  assert.deepEqual(autoDetectMapping(SAMPLE), MAPPING);
  assert.deepEqual(firstDataRow(SAMPLE).slice(6, 11), [
    '2970CV 2069',
    'YXZ',
    '3508253.31900',
    '5709675.01100',
    '209.22400'
  ]);
});

test('decodes UTF-8 input and sanitizes download file names', () => {
  const bytes = new TextEncoder().encode('Punkt 1');

  assert.equal(decodeIpktBytes(bytes, 'auto'), 'Punkt 1');
  assert.equal(sanitizeDownloadName('../unsafe:name'), '.._unsafe_name.txt');
  assert.equal(sanitizeDownloadName('already.txt'), 'already.txt');
  assert.equal(isIpktFileName('survey.IPKT'), true);
  assert.equal(isIpktFileName('survey.txt'), false);
});

test('auto-detects legacy encodings: Western (German) vs Cyrillic', () => {
  // "Höhe Straße" in Windows-1252
  const german = Uint8Array.from([0x48, 0xF6, 0x68, 0x65, 0x20, 0x53, 0x74, 0x72, 0x61, 0xDF, 0x65]);
  assert.equal(detectEncoding(german), 'windows-1252');
  assert.equal(decodeIpktBytes(german), 'Höhe Straße');

  // "Точка" in Windows-1251
  const cyrillic = Uint8Array.from([0xD2, 0xEE, 0xF7, 0xEA, 0xE0]);
  assert.equal(detectEncoding(cyrillic), 'windows-1251');
  assert.equal(decodeIpktBytes(cyrillic), 'Точка');

  assert.equal(detectEncoding(new TextEncoder().encode('Höhe')), 'utf-8');
  // A UTF-8 character cut at a sample boundary is still UTF-8.
  assert.equal(detectEncoding(new TextEncoder().encode('ab ö').slice(0, 4)), 'utf-8');
  assert.equal(decodeIpkt(new TextEncoder().encode('\uFEFFP1'), 'utf-8').text, 'P1');
  assert.throws(() => decodeIpkt(german, 'utf-8'));
});

test('converts a Leica-style IPKT export with padded columns and CRLF', () => {
  const text = [
    '# @Kommentar=',
    '#<LfNr>+BC+<-OS->+GC+<GDim>+<GExz>+<---Punktnummer---->+<K>+<-RechtsWert->+<--HochWert-->+<----H\u00f6he---->',
    ' 000001|  |      |  |      |      |                1001|YXZ|  500123.45678| 5400456.78901|     101.23456|2026-01-15T09:01:00|      |',
    ' 000002|  |      |  |      |      |      MQ1.8-BODEN.15|YXZ|  500200.10000| 5400300.20000|      99.90000|2026-01-15T09:02:00|      |',
    ''
  ].join('\r\n');

  assert.deepEqual(autoDetectMapping(text), MAPPING);
  const result = parseIpkt(text, MAPPING);
  assert.equal(result.issues.length, 0);
  assert.equal(formatTxt(result.records), [
    '1001 500123.45678 5400456.78901 101.23456',
    'MQ1.8-BODEN.15 500200.10000 5400300.20000 99.90000'
  ].join('\n'));
});
