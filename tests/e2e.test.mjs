// End-to-end tests in real browsers, with no dependencies:
//   Chromium / Chrome via the Chrome DevTools Protocol
//   Firefox via WebDriver BiDi
// A browser that is not installed is skipped. Override paths with CHROME_BIN / FIREFOX_BIN.
import assert from 'node:assert/strict';
import { spawn, execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

const pageUrl = new URL('../ipkt_to_txt.html', import.meta.url).href;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findBinary(envName, names) {
  if (process.env[envName] && existsSync(process.env[envName])) {
    return process.env[envName];
  }
  for (const directory of (process.env.PATH ?? '').split(delimiter)) {
    for (const name of names) {
      const candidate = join(directory, name);
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

const CHROME = findBinary('CHROME_BIN', ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable', 'chrome']);
const FIREFOX = findBinary('FIREFOX_BIN', ['firefox', 'firefox-esr']);

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

function ipktLine(index, name, x, y, z) {
  return ' ' + String(index).padStart(6, '0') + '|  |      |  |      |      |' + name.padStart(20) +
    '|YXZ|' + x.padStart(14) + '|' + y.padStart(14) + '|' + z.padStart(14) + '|2026-01-15T09:00:00|      |';
}

async function writeFixtures(directory) {
  const header = '# @Kommentar=e2e\r\n#<LfNr>+BC+<-OS->+GC+<GDim>+<GExz>+<---Punktnummer---->\r\n';
  const siteA = Array.from({ length: 25 }, (_, i) =>
    ipktLine(i + 1, i === 24 ? 'P1' : 'P' + (i + 1), String(3438000 + i) + '.12345', String(5446000 + i) + '.54321', '101.00000'));
  const siteB = Array.from({ length: 5 }, (_, i) =>
    ipktLine(i + 1, 'B' + (i + 1), String(500000 + i) + '.10000', String(5400000 + i) + '.20000', ''));
  const a = join(directory, 'SITE_A.ipkt');
  const b = join(directory, 'SITE_B.ipkt');
  await writeFile(a, header + siteA.join('\r\n') + '\r\n', 'latin1');
  await writeFile(b, header + siteB.join('\r\n') + '\r\n', 'latin1');
  return { a, b };
}

async function connect(url) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const socket = new WebSocket(url);
      await new Promise((resolve, reject) => {
        socket.onopen = resolve;
        socket.onerror = reject;
      });
      return socket;
    } catch {
      await sleep(150);
    }
  }
  throw new Error('Could not connect to ' + url);
}

function rpc(socket, onEvent = () => {}) {
  let id = 0;
  const pending = new Map();
  socket.onmessage = (message) => {
    const data = JSON.parse(message.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) {
        reject(new Error(typeof data.error === 'string' ? data.error + ': ' + data.message : JSON.stringify(data.error)));
      } else {
        resolve(data.result);
      }
    } else if (data.method) {
      onEvent(data);
    }
  };
  return (method, params = {}, extra = {}) => new Promise((resolve, reject) => {
    const messageId = ++id;
    pending.set(messageId, { resolve, reject });
    socket.send(JSON.stringify({ id: messageId, method, params, ...extra }));
  });
}

/* ---------- Chromium driver (CDP) ---------- */

async function launchChromium(profile, downloads) {
  const port = await freePort();
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile, '--window-size=1280,1000', 'about:blank'
  ], { stdio: 'ignore' });

  let targets = [];
  for (let attempt = 0; attempt < 100 && !targets.some((t) => t.type === 'page'); attempt += 1) {
    try {
      targets = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
    } catch {
      await sleep(150);
    }
  }
  const page = targets.find((target) => target.type === 'page');
  const socket = await connect(page.webSocketDebuggerUrl);
  const errors = [];
  const send = rpc(socket, (event) => {
    if (event.method === 'Runtime.exceptionThrown') errors.push(event.params.exceptionDetails.text);
    if (event.method === 'Log.entryAdded' && event.params.entry.level === 'error') errors.push(event.params.entry.text);
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('DOM.enable');
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: true }).catch(() =>
    send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads }));

  return {
    name: 'chromium',
    errors,
    supportsDownloads: true,
    async open(url) {
      await send('Page.navigate', { url });
      await sleep(500);
    },
    async eval(expression) {
      const result = await send('Runtime.evaluate', { expression: 'JSON.stringify((() => ' + expression + ')())', returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value === undefined ? undefined : JSON.parse(result.result.value);
    },
    async setFiles(selector, files) {
      const { root: documentNode } = await send('DOM.getDocument');
      const { nodeId } = await send('DOM.querySelector', { nodeId: documentNode.nodeId, selector });
      await send('DOM.setFileInputFiles', { nodeId, files });
    },
    async dropFiles(selector, files) {
      const box = await this.eval('(() => { const target = document.querySelector(' + JSON.stringify(selector) + '); target.scrollIntoView({ block: "center" }); const r = target.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
      const data = { items: [], files, dragOperationsMask: 1 };
      for (const type of ['dragEnter', 'dragOver', 'drop']) {
        await send('Input.dispatchDragEvent', { type, x: box.x, y: box.y, data });
      }
    },
    async close() {
      socket.close();
      proc.kill('SIGKILL');
    }
  };
}

/* ---------- Firefox driver (WebDriver BiDi) ---------- */

async function launchFirefox(profile) {
  const port = await freePort();
  await writeFile(join(profile, 'user.js'), [
    'user_pref("browser.shell.checkDefaultBrowser", false);',
    'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
    'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);'
  ].join('\n'));
  const proc = spawn(FIREFOX, ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port=' + port, 'about:blank'], { stdio: 'ignore' });
  const socket = await connect('ws://127.0.0.1:' + port + '/session');
  const errors = [];
  const send = rpc(socket, (event) => {
    if (event.method === 'log.entryAdded' && event.params.level === 'error') errors.push(event.params.text);
  });
  await send('session.new', { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  await send('session.subscribe', { events: ['log.entryAdded'] });
  const { contexts } = await send('browsingContext.getTree', {});
  const context = contexts[0].context;

  const evaluate = async (expression) => {
    const result = await send('script.evaluate', {
      expression: 'JSON.stringify((() => ' + expression + ')())',
      target: { context },
      awaitPromise: true,
      resultOwnership: 'none'
    });
    if (result.type === 'exception') throw new Error(result.exceptionDetails.text);
    return result.result.type === 'string' ? JSON.parse(result.result.value) : undefined;
  };

  return {
    name: 'firefox',
    errors,
    supportsDownloads: false,
    async open(url) {
      await send('browsingContext.navigate', { context, url, wait: 'complete' });
      await sleep(300);
    },
    eval: evaluate,
    async setFiles(selector, files) {
      const { nodes } = await send('browsingContext.locateNodes', { context, locator: { type: 'css', value: selector } });
      await send('input.setFiles', { context, element: { sharedId: nodes[0].sharedId }, files });
    },
    dropFiles: null,
    async close() {
      await send('browser.close', {}).catch(() => {});
      socket.close();
      proc.kill('SIGKILL');
    }
  };
}

/* ---------- shared scenario ---------- */

async function waitFor(browser, expression, label, timeout = 8000) {
  const started = Date.now();
  let last;
  while (Date.now() - started < timeout) {
    last = await browser.eval(expression).catch((error) => String(error));
    if (last === true) return;
    await sleep(100);
  }
  assert.fail('Timed out waiting for: ' + label + ' (last value: ' + JSON.stringify(last) + ')');
}

const text = (id) => 'document.getElementById(' + JSON.stringify(id) + ').textContent.trim()';
const setValue = (id, value, eventName = 'input') =>
  '(() => { const e = document.getElementById(' + JSON.stringify(id) + '); e.value = ' + JSON.stringify(value) +
  '; e.dispatchEvent(new Event(' + JSON.stringify(eventName) + ', { bubbles: true })); return true; })()';

async function runScenario(t, browser, fixtures, downloads) {
  await browser.open(pageUrl);

  await t.test('app script runs (CSP hashes valid)', async () => {
    await waitFor(browser, 'document.getElementById("dropZone").getAttribute("aria-busy") === "false"', 'app initialized');
    assert.equal(await browser.eval('state.files.length'), 0);
  });

  await t.test('file picker: auto-detects columns and converts', async () => {
    await browser.setFiles('#fileInput', [fixtures.a]);
    await waitFor(browser, text('statPoints') + ' === "25"', '25 points');
    assert.equal(await browser.eval('["colPoint","colX","colY","colZ"].map((id) => document.getElementById(id).value).join(",")'), '6,8,9,10');
    assert.equal(await browser.eval(text('statWarnings')), '1', 'duplicate P1 is flagged');
    assert.match(await browser.eval('state.outputText.split("\\n")[0]'), /^P1 3438000\.12345 5446000\.54321 101\.00000$/);
  });

  await t.test('range selection exports only chosen points', async () => {
    await browser.eval(setValue('rangeInput', '1-3, 10'));
    await waitFor(browser, text('statSelected') + ' === "4"', '4 selected');
    assert.deepEqual(await browser.eval('state.selected.map((r) => r.position)'), [1, 2, 3, 10]);
    await browser.eval(setValue('rangeInput', '5-2'));
    await waitFor(browser, 'document.getElementById("rangeInput").getAttribute("aria-invalid") === "true"', 'invalid range flagged');
    await browser.eval('(document.querySelector("[data-range=\\"21-30\\"]").click(), true)');
    await waitFor(browser, text('statSelected') + ' === "5"', '21-30 selects the last 5');
    await browser.eval('(document.querySelector("[data-range=\\"\\"]").click(), true)');
    await waitFor(browser, text('statSelected') + ' === "25"', 'all selected again');
  });

  await t.test('output options change the TXT', async () => {
    await browser.eval(setValue('optSeparator', 'semicolon', 'change'));
    await browser.eval(setValue('optOrder', 'pyxz', 'change'));
    await browser.eval(setValue('optLineEnding', 'crlf', 'change'));
    await waitFor(browser, 'state.outputText.startsWith("P1;5446000.54321;3438000.12345;101.00000\\r\\n")', 'P;Y;X;Z with CRLF');
    assert.equal(await browser.eval(text('previewColA')), 'Y');
    for (const [id, value] of [['optSeparator', 'space'], ['optOrder', 'pxyz'], ['optLineEnding', 'lf']]) {
      await browser.eval(setValue(id, value, 'change'));
    }
  });

  await t.test('coordinate check flags points outside the zone', async () => {
    await browser.eval(setValue('optZone', 'utm', 'change'));
    await waitFor(browser, text('statWarnings') + ' === "26"', '25 out-of-zone + 1 duplicate');
    await browser.eval(setValue('optZone', 'gk', 'change'));
    await waitFor(browser, text('statWarnings') + ' === "1"', 'only the duplicate remains');
    await browser.eval(setValue('optZone', 'off', 'change'));
  });

  await t.test('sample row click assigns a column', async () => {
    await browser.eval(setValue('sampleTarget', 'z', 'change'));
    await browser.eval('(document.querySelector(".sample-cell[data-index=\\"11\\"]").click(), true)');
    assert.equal(await browser.eval('document.getElementById("colZ").value'), '11');
    await waitFor(browser, text('statPoints') + ' === "0"', 'invalid Z column skips all rows');
    await browser.eval(setValue('colZ', '10'));
    await waitFor(browser, text('statPoints') + ' === "25"', 'restored');
  });

  await t.test('batch: two files merged, then downloaded as ZIP', async () => {
    await browser.setFiles('#fileInput', [fixtures.a, fixtures.b]);
    await waitFor(browser, text('statPoints') + ' === "30"', '25 + 5 points');
    assert.equal(await browser.eval('document.getElementById("batchModeField").hidden'), false);
    assert.equal(await browser.eval(text('statNoZ')), '5');
    assert.equal(await browser.eval('document.querySelectorAll("#fileList li").length'), 2);

    if (browser.supportsDownloads) {
      await browser.eval('(document.getElementById("downloadBtn").click(), true)');
      await waitForFile(downloads, 'ipkt-merged.txt');
      const merged = await readFile(join(downloads, 'ipkt-merged.txt'), 'utf8');
      assert.equal(merged.trim().split('\n').length, 30);

      await browser.eval(setValue('optBatch', 'zip', 'change'));
      await browser.eval(setValue('rangeInput', '24-27'));
      await waitFor(browser, text('statSelected') + ' === "4"', '4 selected across files');
      await browser.eval('(document.getElementById("downloadBtn").click(), true)');
      const zipName = 'ipkt-merged_24-27.zip';
      await waitForFile(downloads, zipName);
      const listing = await promisify(execFile)('python3', ['-I', '-c',
        'import sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); print(z.testzip()); [print(n, len(z.read(n).splitlines())) for n in z.namelist()]',
        join(downloads, zipName)]).then((r) => r.stdout.trim()).catch(() => null);
      if (listing !== null) {
        assert.equal(listing, 'None\nSITE_A_24-27.txt 2\nSITE_B_24-27.txt 2');
      }
      await browser.eval(setValue('optBatch', 'merge', 'change'));
    } else {
      assert.equal((await browser.eval('state.outputText')).trim().split('\n').length, 30);
    }
  });

  if (browser.dropFiles) {
    await t.test('drag and drop loads a file', async () => {
      await browser.eval('(document.getElementById("clearBtn").click(), true)');
      await waitFor(browser, 'state.files.length === 0', 'cleared');
      await browser.dropFiles('#dropZone', [fixtures.b]);
      await waitFor(browser, text('statPoints') + ' === "5"', '5 points from dropped file');
    });
  }

  await t.test('no script errors or CSP violations', () => {
    assert.deepEqual(browser.errors, []);
  });
}

async function waitForFile(directory, name, timeout = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if ((await readdir(directory)).includes(name)) return;
    await sleep(100);
  }
  assert.fail('Download did not appear: ' + name + ' (found: ' + (await readdir(directory)).join(', ') + ')');
}

for (const [name, binary, launch] of [['chromium', CHROME, launchChromium], ['firefox', FIREFOX, launchFirefox]]) {
  test('e2e ' + name, { skip: binary ? false : name + ' not installed', timeout: 120000 }, async (t) => {
    const work = await mkdtemp(join(tmpdir(), 'ipkt-e2e-'));
    const profile = join(work, 'profile');
    const downloads = join(work, 'downloads');
    await Promise.all([mkdir(profile), mkdir(downloads)]);
    const fixtures = await writeFixtures(work);
    const browser = await launch(profile, downloads);
    try {
      await runScenario(t, browser, fixtures, downloads);
    } finally {
      await browser.close();
      await rm(work, { recursive: true, force: true }).catch(() => {});
    }
  });
}

