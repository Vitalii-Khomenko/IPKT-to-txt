import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { promisify } from 'node:util';

const executeFile = promisify(execFile);
const repositoryRoot = new URL('../', import.meta.url);

function sha256(value) {
  return createHash('sha256').update(value, 'utf8').digest('base64');
}

test('build creates a standalone, syntax-valid, CSP-hashed HTML artifact', async () => {
  await executeFile(process.execPath, ['scripts/build.mjs'], { cwd: repositoryRoot });
  const html = await readFile(new URL('../ipkt_to_txt.html', import.meta.url), 'utf8');
  const style = html.match(/<style>([\s\S]*?)<\/style>/)?.[1];
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)?.[1];

  assert.ok(style);
  assert.ok(script);
  assert.ok(csp);
  assert.equal(html.includes('__STYLES__'), false);
  assert.equal(html.includes('__SCRIPT__'), false);
  assert.equal(html.includes('innerHTML'), false);
  assert.equal(html.includes('onchange='), false);
  assert.ok(csp.includes("script-src 'sha256-" + sha256(script) + "'"));
  assert.ok(csp.includes("style-src 'sha256-" + sha256(style) + "'"));
  assert.doesNotThrow(() => new Function(script));
});
