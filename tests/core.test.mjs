import assert from 'node:assert/strict';
import test from 'node:test';
import {
  autoDetectMapping,
  decodeIpktBytes,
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
