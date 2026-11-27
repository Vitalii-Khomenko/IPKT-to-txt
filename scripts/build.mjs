import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDirectory = resolve(repositoryRoot, 'src');
const outputFile = resolve(repositoryRoot, 'ipkt_to_txt.html');

const [template, styles, core, app] = await Promise.all([
  readFile(resolve(sourceDirectory, 'template.html'), 'utf8'),
  readFile(resolve(sourceDirectory, 'styles.css'), 'utf8'),
  readFile(resolve(sourceDirectory, 'core.js'), 'utf8'),
  readFile(resolve(sourceDirectory, 'app.js'), 'utf8')
]);

const bundledCore = core.replace(/^export /gm, '').trim();
const bundledApp = app.replace(/^import\s*\{[\s\S]*?\}\s*from\s*['"]\.\/core\.js['"];\s*/m, '').trim();
const script = bundledCore + '\n\n' + bundledApp + '\n';

function sha256(value) {
  return createHash('sha256').update(value, 'utf8').digest('base64');
}

const csp = [
  "default-src 'none'",
  "base-uri 'none'",
  "connect-src 'none'",
  "form-action 'none'",
  "img-src 'self' data:",
  "object-src 'none'",
  "script-src 'sha256-" + sha256(script) + "'",
  "style-src 'sha256-" + sha256(styles) + "'",
  "worker-src 'none'"
].join('; ');

const output = template
  .replace('__CSP__', () => csp)
  .replace('__STYLES__', () => styles)
  .replace('__SCRIPT__', () => script);

if (output.includes('__CSP__') || output.includes('__STYLES__') || output.includes('__SCRIPT__')) {
  throw new Error('Build failed: a template placeholder was not replaced.');
}

if (process.argv.includes('--check')) {
  // Verify the committed artifact matches the sources (stale CSP hashes block the whole app).
  const current = await readFile(outputFile, 'utf8').catch(() => '');
  if (current !== output) {
    console.error('ipkt_to_txt.html is out of date. Run: npm run build');
    process.exit(1);
  }
  console.log('ipkt_to_txt.html is up to date.');
} else {
  await writeFile(outputFile, output, 'utf8');
  console.log('Built ' + outputFile);
}
